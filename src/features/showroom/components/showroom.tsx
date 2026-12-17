"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Box,
  Footprints,
  ShoppingBag,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Spinner } from "@/components/ui/spinner";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import {
  hallOf,
  historyState,
  pushPlace,
  readPlace,
  replacePlace,
} from "../address";
import { ClipPlayer } from "../clip-player";
import { settledView, useDirector } from "../director";
import {
  coverFrame,
  overlaps,
  shapeFor,
  type Frame,
  type Rect,
  type Size,
} from "../geometry";
import {
  HALL_KEYS,
  HALL_LINKS,
  isHall,
  type HallKey,
  type View,
} from "../halls";
import { productTapsFor, renderUrls, type Shape } from "../renders";
import { phaseOf, useFocus } from "../store";
import { likelyNext, route, tourStep, tourView, TOUR } from "../tour";
import type { AddToCart, LocalisedProduct, LocalisedSet } from "../types";
import { useTourScroll } from "../use-tour-scroll";
import {
  HallContentSheet,
  isContentHall,
  useContentLabel,
  type ContentHall,
  type LocalisedZone,
} from "./hall-content";
import { FloorPlan, HallButtons } from "./hall-nav";
import { HallOverview, type HallSummary } from "./hall-overview";
import { ProductDialog } from "./product-dialog";
import { ProductPins } from "./product-pins";
import { loadShelfCanvas, ShelfView } from "./shelf-view";
import { loadWalkCanvas, WalkView } from "./walk-view";

// Three.js loads only when a product is about to be focused.
const loadCanvas = () => import("../scene/focus-canvas");
const FocusCanvas = dynamic(loadCanvas, { ssr: false });

type Tier = "pending" | "full" | "still";

const FADE = 300;
const LIFT_DELAY = 700;
const DRIFT = 18_000;

let detected: Tier | undefined;
const noSubscription = () => () => {};

function chooseTier(): Tier {
  detected ??= detectTier();
  return detected;
}

let webgl2: boolean | undefined;

/**
 * The 3D shelf needs only WebGL 2. Reduced motion and data saver still allow
 * it: the visitor asks for it and drives every movement in it.
 */
function canShowShelf() {
  if (webgl2 === undefined) {
    try {
      webgl2 = Boolean(document.createElement("canvas").getContext("webgl2"));
    } catch {
      webgl2 = false;
    }
  }
  return webgl2;
}

function detectTier(): Tier {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  if (reduced || connection?.saveData) return "still";
  try {
    const canvas = document.createElement("canvas");
    return canvas.getContext("webgl2") ? "full" : "still";
  } catch {
    return "still";
  }
}

const isShowroom = (view: View) =>
  view === "showroom-closed" || view === "showroom-open";

/** A rendered still, AVIF where supported. Reports when it has loaded. */
function Still({
  view,
  shape,
  className,
  onLoad,
  priority = false,
}: {
  view: View;
  shape: Shape;
  className?: string;
  onLoad?: () => void;
  priority?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth) onLoad?.();
  }, [onLoad]);
  return (
    <picture>
      <source
        srcSet={renderUrls.still(view, shape, "avif")}
        type="image/avif"
      />
      <img
        ref={ref}
        src={renderUrls.still(view, shape, "webp")}
        alt=""
        draggable={false}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
        onLoad={onLoad}
        onError={onLoad}
        className={cn("absolute inset-0 size-full select-none", className)}
      />
    </picture>
  );
}

type Props = {
  products: LocalisedProduct[];
  sets: LocalisedSet[];
  zones: LocalisedZone[];
  /** The treatment list, from the treatments feature. */
  treatments: ReactNode;
  onAddToCart: AddToCart;
  /** Product count per hall for its "See all" card, the same as the shop's. */
  hallCounts?: Partial<Record<HallKey, number>>;
};

export function Showroom({
  products,
  sets,
  zones,
  treatments,
  onAddToCart,
  hallCounts,
}: Props) {
  const t = useTranslations("showroom");
  const walkText = useTranslations("walk");
  const halls = useTranslations("halls");
  const contentLabel = useContentLabel();
  const locale = useLocale();
  const [contentHall, setContentHall] = useState<ContentHall | null>(null);
  const detectedTier = useSyncExternalStore(
    noSubscription,
    chooseTier,
    () => "pending" as Tier,
  );
  const [tooSlow, setTooSlow] = useState(false);
  const tier: Tier =
    tooSlow && detectedTier === "full" ? "still" : detectedTier;
  const coarse = useSyncExternalStore(
    noSubscription,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );

  const section = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const clipHost = useRef<HTMLDivElement>(null);
  const drifter = useRef<HTMLDivElement>(null);
  const player = useRef<ClipPlayer | null>(null);

  const [stage, setStage] = useState<Size | null>(null);
  const shape = stage ? shapeFor(stage) : null;
  const frame: Frame | null = useMemo(
    () => (stage && shape ? coverFrame(stage, shape) : null),
    [stage, shape],
  );

  const view = useDirector((state) => state.view);
  const move = useDirector((state) => state.move);
  const mode = useDirector((state) => state.mode);
  const settled = settledView({ view, move });

  // The still under everything, and the one fading out above it after a cut.
  const [base, setBase] = useState<View>("showroom-closed");
  const [fading, setFading] = useState<View | null>(null);
  const [clipShowing, setClipShowing] = useState(false);
  const loaded = useRef(new Set<string>());
  const waiting = useRef(new Map<string, () => void>());
  const [started, setStarted] = useState(false);

  const [selectedHall, setSelectedHall] = useState<HallKey | null>(null);
  const [shelfHall, setShelfHall] = useState<HallKey | null>(null);
  /** The live 3D walk, and the hall it starts in (null: from above). */
  const [walk, setWalk] = useState<{ hall: HallKey | null } | null>(null);
  const shelfAvailable = useSyncExternalStore(
    noSubscription,
    canShowShelf,
    () => false,
  );
  const [canvasWanted, setCanvasWanted] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);

  const bySlugKey = useMemo(
    () => new Map(products.map((product) => [product.key, product])),
    [products],
  );

  const tapsFor = useCallback(
    (hall: HallKey, forShape: Shape) =>
      productTapsFor(hall, forShape).flatMap((tap) => {
        const product = bySlugKey.get(tap.slug);
        return product ? [{ tap, product }] : [];
      }),
    [bySlugKey],
  );

  const summaries = useMemo(() => {
    const result = {} as Record<HallKey, HallSummary>;
    for (const hall of HALL_KEYS) {
      const prices = tapsFor(hall, "landscape").map(
        ({ product }) => product.priceXaf,
      );
      result[hall] = {
        count: prices.length,
        fromXaf: prices.length ? Math.min(...prices) : null,
      };
    }
    return result;
  }, [tapsFor]);

  /** The first hall in tour order that shows a product. */
  const hallWith = useCallback(
    (key: string) =>
      HALL_KEYS.find((hall) =>
        productTapsFor(hall, "landscape").some((tap) => tap.slug === key),
      ) ?? null,
    [],
  );

  // ---- Stage size and shape -------------------------------------------------

  useLayoutEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      setStage((previous) =>
        previous &&
        Math.abs(previous.width - box.width) < 1 &&
        Math.abs(previous.height - box.height) < 1
          ? previous
          : { width: box.width, height: box.height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // ---- Stills ---------------------------------------------------------------

  const stillLoaded = useCallback((key: string) => {
    loaded.current.add(key);
    waiting.current.get(key)?.();
    waiting.current.delete(key);
  }, []);

  /** Resolves once a still is decoded on screen, or after a safety timeout. */
  const whenLoaded = useCallback((key: string) => {
    if (loaded.current.has(key)) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 2500);
      waiting.current.set(key, () => {
        window.clearTimeout(timer);
        resolve();
      });
    });
  }, []);

  // ---- Drift ----------------------------------------------------------------

  const drift = useRef<Animation | null>(null);
  const stopDrift = useCallback(() => {
    const element = drifter.current;
    const running = drift.current;
    drift.current = null;
    if (!element || !running) return;
    // Ease back from wherever it is, so nothing jumps.
    const current = getComputedStyle(element).transform;
    running.cancel();
    element.animate([{ transform: current }, { transform: "none" }], {
      duration: 250,
      easing: "ease-out",
    });
  }, []);

  const focusPhase = useFocus((state) => phaseOf(state));
  const focusOpen = focusPhase !== "exploring";
  // The hall comes back (pins, drift) only once the panel has really closed.
  const [panelShown, setPanelShown] = useState(false);
  const lifted = focusOpen || panelShown;
  const onPanelShown = useCallback((shown: boolean) => {
    setPanelShown(shown);
    // Chrome can keep the modal's inertness in the style it caches for the
    // animated hall layer, which leaves the pins unable to take focus.
    // Touching the layer's style once the modal has gone clears it.
    if (!shown)
      drifter.current?.style.setProperty("--panel-closed", `${Date.now()}`);
  }, []);

  useEffect(() => {
    const element = drifter.current;
    if (tier !== "full" || !element || !settled || !isHall(settled) || lifted)
      return;
    drift.current = element.animate(
      [
        { transform: "none" },
        { transform: "scale(1.018) translate(-0.35%, -0.25%)" },
      ],
      {
        duration: DRIFT,
        easing: "ease-in-out",
        iterations: Infinity,
        direction: "alternate",
      },
    );
    return stopDrift;
  }, [tier, settled, lifted, stopDrift]);

  // ---- Clips ----------------------------------------------------------------

  useEffect(() => {
    const host = clipHost.current;
    if (tier !== "full" || !host) return;
    const instance = new ClipPlayer(host);
    player.current = instance;
    return () => {
      instance.destroy();
      player.current = null;
    };
  }, [tier]);

  /** Loads the clip for a move the visitor is about to make, and no other. */
  const prepare = useCallback(
    (target: View | null) => {
      const from = settledView(useDirector.getState());
      if (!player.current || !shape || !from) return;
      const step = target ? route(from, target, true) : null;
      player.current.keep(
        step?.kind === "clip" ? [renderUrls.clip(from, step.to, shape)] : [],
      );
    },
    [shape],
  );

  // Load the next likely clip once the view is still.
  useEffect(() => {
    if (!settled || tier !== "full") return;
    prepare(likelyNext(settled));
  }, [settled, tier, prepare]);

  // Run each move: a clip, or a cut with a short fade.
  const attempted = useRef(new Set<number>());
  useEffect(() => {
    if (!move || !shape || tier === "pending" || !started) return;
    let cancelled = false;
    const arrive = () => {
      if (!cancelled) useDirector.getState().arrive(move.id);
    };
    const target = `${move.to}.${shape}`;

    const cut = async () => {
      setBase(move.to);
      setFading((current) => current ?? move.from);
      await whenLoaded(target);
      if (cancelled) return;
      player.current?.hide();
      setClipShowing(false);
      window.setTimeout(() => {
        if (cancelled) return;
        setFading(null);
        arrive();
      }, FADE);
    };

    // A move tried once already (the phone turned mid-clip) cuts instead.
    const retry = attempted.current.has(move.id);
    attempted.current.add(move.id);
    stopDrift();
    if (move.kind === "cut" || !player.current || retry) {
      // Started from a callback, as the clip's own handlers are.
      void Promise.resolve().then(cut);
    } else {
      player.current.play(renderUrls.clip(move.from, move.to, shape), {
        onStart: () => {
          if (!cancelled) setClipShowing(true);
        },
        onEnd: async () => {
          if (cancelled) return;
          // The last frame is the destination's still. Swap under it, then hide.
          setBase(move.to);
          await whenLoaded(target);
          if (cancelled) return;
          requestAnimationFrame(() => {
            player.current?.hide();
            setClipShowing(false);
            arrive();
          });
        },
        onFail: () => {
          if (!cancelled) void cut();
        },
      });
    }
    return () => {
      cancelled = true;
      player.current?.stop();
      setClipShowing(false);
    };
  }, [move, shape, tier, started, whenLoaded, stopDrift]);

  // ---- Tour scroll ----------------------------------------------------------

  const onStep = useCallback((step: number) => {
    if (useFocus.getState().key) return;
    const director = useDirector.getState();
    if (tourStep(director.target) === step) return;
    director.go(tourView(step), "tour");
  }, []);

  const tour = useTourScroll(section, {
    enabled: tier !== "pending",
    smooth: tier === "full",
    onStep,
  });

  // While a product, the shelf or a hall's panel is open the page must not scroll.
  const holdScroll =
    focusOpen || shelfHall !== null || contentHall !== null || walk !== null;
  useEffect(() => {
    if (holdScroll) tour.current?.pause();
    else tour.current?.resume();
  }, [holdScroll, tour]);

  /** The open shelf's products, each once, in the hall's order. */
  const shelfProducts = useMemo(() => {
    if (!shelfHall) return [];
    const seen = new Set<string>();
    return tapsFor(shelfHall, "landscape").flatMap(({ product }) => {
      if (seen.has(product.key)) return [];
      seen.add(product.key);
      return [product];
    });
  }, [shelfHall, tapsFor]);

  // The tour keeps the address in step with the hall, without new entries.
  useEffect(() => {
    if (!settled || mode !== "tour" || !started) return;
    if (useFocus.getState().key) return;
    replacePlace({ hall: hallOf(settled) });
  }, [settled, mode, started]);

  /** A move the visitor chose: a new history entry, and the tour follows. */
  function navigate(target: View) {
    const director = useDirector.getState();
    setSelectedHall(null);
    if (director.target === target) return;
    pushPlace({ hall: hallOf(target), product: null });
    director.go(target, "free");
    tour.current?.toStep(tourStep(target));
  }

  // ---- Product focus --------------------------------------------------------

  const openKey = useFocus((state) => (state.target === 1 ? state.key : null));
  const focusHall = useFocus((state) => state.hall);
  const openProduct = openKey ? (bySlugKey.get(openKey) ?? null) : null;
  const [lastHall, setLastHall] = useState<HallKey | null>(null);
  if (focusHall && focusHall !== lastHall) setLastHall(focusHall);

  const warmProduct = useCallback(
    (key: string) => {
      if (tier !== "full") return;
      void loadCanvas().then((module) => module.preloadProduct(key));
    },
    [tier],
  );

  const focusProduct = useCallback(
    (key: string, hall: HallKey, instant: boolean) => {
      if (tier === "full") setCanvasWanted(true);
      useFocus.getState().open(key, hall, instant || tier !== "full");
    },
    [tier],
  );

  const open = useCallback(
    (key: string) => {
      const hall = settledView(useDirector.getState());
      if (!isHall(hall)) return;
      if (new URL(window.location.href).searchParams.get("product") !== key)
        pushPlace({ hall, product: key });
      focusProduct(key, hall, false);
    },
    [focusProduct],
  );

  const settle = useCallback(() => {
    // Without the canvas nothing animates the return, so finish it here.
    if (tier !== "full" || !canvasReady) useFocus.getState().setProgress(0);
  }, [tier, canvasReady]);

  // Set while a Back we asked for is on its way, so a second close (two events
  // for one Escape, or a quick double tap) cannot go back twice.
  const leaving = useRef(false);

  const close = useCallback(() => {
    if (leaving.current) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("product")) {
      useFocus.getState().close();
      settle();
      return;
    }
    if (historyState().showroom?.pushed) {
      // We added this entry, so leave it the way the visitor came in.
      leaving.current = true;
      window.history.back();
      // A Back can be dropped when another history change lands at the same
      // moment. If none has arrived soon, close in place; a late one is
      // harmless, as it lands on this same hall.
      window.setTimeout(() => {
        if (!leaving.current) return;
        leaving.current = false;
        if (new URL(window.location.href).searchParams.has("product"))
          replacePlace({ product: null });
        useFocus.getState().close();
        settle();
      }, 500);
      return;
    }
    replacePlace({ product: null });
    useFocus.getState().close();
    settle();
  }, [settle]);

  const hallProducts = useMemo(
    () => (focusHall && shape ? tapsFor(focusHall, shape) : []),
    [focusHall, shape, tapsFor],
  );
  const position = useMemo(() => {
    const index = hallProducts.findIndex(({ tap }) => tap.slug === openKey);
    return index < 0 ? null : { index, count: hallProducts.length };
  }, [hallProducts, openKey]);

  /** In-stock products of the same hall, offered when the open one is sold out. */
  const similar = useMemo(() => {
    const seen = new Set<string>();
    return hallProducts.flatMap(({ product }) => {
      if (!product.inStock || product.key === openKey || seen.has(product.slug))
        return [];
      seen.add(product.slug);
      return [product];
    });
  }, [hallProducts, openKey]);

  const pick = useCallback(
    (key: string) => {
      if (!focusHall) return;
      replacePlace({ product: key });
      focusProduct(key, focusHall, false);
    },
    [focusHall, focusProduct],
  );

  const step = useCallback(
    (direction: 1 | -1) => {
      if (!position || !focusHall) return;
      const count = position.count;
      const next = hallProducts[(position.index + direction + count) % count];
      replacePlace({ product: next.tap.slug });
      focusProduct(next.tap.slug, focusHall, false);
    },
    [position, focusHall, hallProducts, focusProduct],
  );

  // A product asked for by the address opens once its hall is on screen.
  const pending = useRef<{ key: string; instant: boolean } | null>(null);
  useEffect(() => {
    const wanted = pending.current;
    if (!wanted || !settled || !isHall(settled)) return;
    pending.current = null;
    focusProduct(wanted.key, settled, wanted.instant);
  }, [settled, focusProduct]);

  /** Brings the showroom to what the address says. */
  const follow = useCallback(
    (instant: boolean) => {
      const place = readPlace(window.location.search);
      const product =
        place.product && bySlugKey.has(place.product) ? place.product : null;
      const hall = place.hall ?? (product ? hallWith(product) : null);
      const focus = useFocus.getState();
      if (!product && focus.target === 1) {
        focus.close();
        settle();
      }
      if (product && hall && (focus.target === 0 || focus.key !== product)) {
        const director = useDirector.getState();
        if (settledView(director) === hall)
          focusProduct(product, hall, instant);
        else pending.current = { key: product, instant };
      }
      return { hall, product };
    },
    [bySlugKey, hallWith, focusProduct, settle],
  );

  // ---- Start, and Back and Forward ------------------------------------------

  useEffect(() => {
    if (tier === "pending" || started) return;
    // On the next frame, once the scroll tour has measured the page.
    const frameId = requestAnimationFrame(() => {
      const { hall, product } = follow(true);
      const scrolled = tour.current?.step() ?? 0;
      let first: View = "showroom-closed";
      if (hall) first = hall;
      else if (scrolled > 0) first = tourView(scrolled);
      useDirector.getState().start(first, tier === "full");
      setBase(first);
      if (hall && !readPlace(window.location.search).hall)
        replacePlace({ hall, product });
      if (isHall(first)) tour.current?.toStep(tourStep(first));
      setStarted(true);
    });
    return () => cancelAnimationFrame(frameId);
  }, [tier, started, follow, tour]);

  // The roof lifts on its own a moment after the closed building appears.
  useEffect(() => {
    if (!started || !shape) return;
    const director = useDirector.getState();
    if (
      director.view !== "showroom-closed" ||
      director.target !== "showroom-closed"
    )
      return;
    let cancelled = false;
    void whenLoaded(`showroom-closed.${shape}`).then(() => {
      window.setTimeout(() => {
        const now = useDirector.getState();
        if (!cancelled && now.target === "showroom-closed")
          now.go("showroom-open", "tour");
      }, LIFT_DELAY);
    });
    return () => {
      cancelled = true;
    };
  }, [started, shape, whenLoaded]);

  // An effect event, so the listener is added once: re-adding it whenever
  // `follow` changes (the canvas becoming ready) could miss a Back.
  const restore = useEffectEvent(() => {
    leaving.current = false;
    const { hall } = follow(false);
    const director = useDirector.getState();
    const target: View =
      hall ??
      (director.view === "showroom-closed" && !director.move
        ? "showroom-closed"
        : "showroom-open");
    if (director.target !== target) director.go(target, "free");
    const scroll = historyState().showroom?.scroll;
    if (typeof scroll === "number") tour.current?.to(scroll);
    else tour.current?.toStep(tourStep(target));
  });
  useEffect(() => {
    if (!started) return;
    const onPop = () => restore();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [started]);

  // ---- Words over the hall --------------------------------------------------

  const textBox = useRef<HTMLDivElement>(null);
  const buttonsBox = useRef<HTMLDivElement>(null);
  const [buttonsHeight, setButtonsHeight] = useState(68);
  const topBox = useRef<HTMLDivElement>(null);
  const [topHeight, setTopHeight] = useState(56);
  // Where the words sit: above the hall buttons or at the top, and in full or
  // without the story when neither place is clear of the pins (small phones).
  const [placement, setPlacement] = useState({ top: false, compact: false });
  const textAtTop = placement.top;
  const storyHeight = useRef(44);
  // Each form's height as last measured in this hall. The compact form keeps
  // its buttons to one row, so it is not simply the full form less the story.
  const formHeights = useRef<{
    hall: HallKey | null;
    full?: number;
    compact?: number;
  }>({ hall: null });

  useEffect(() => {
    const buttons = buttonsBox.current;
    const top = topBox.current;
    if (!buttons || !top) return;
    const size = (entry: ResizeObserverEntry) =>
      Math.round(entry.borderBoxSize[0]?.blockSize ?? 0);
    // The top controls wrap onto two rows on narrow phones in French.
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === buttons) setButtonsHeight(size(entry) || 68);
        else setTopHeight(12 + (size(entry) || 44));
      }
    });
    observer.observe(buttons);
    observer.observe(top);
    return () => observer.disconnect();
  }, []);

  // Controls never cover a product: if the words above the hall buttons would
  // sit on a pin, they move to the top of the stage instead.
  useEffect(() => {
    if (!settled || !isHall(settled) || !stage) return;
    const id = requestAnimationFrame(() => {
      const block = textBox.current?.querySelector("[data-showroom-control]");
      const area = stageRef.current?.getBoundingClientRect();
      const buttons = buttonsBox.current?.getBoundingClientRect();
      if (!block || !area || !buttons) return;
      const { left, right, height } = block.getBoundingClientRect();
      if (formHeights.current.hall !== settled)
        formHeights.current = { hall: settled };
      formHeights.current[placement.compact ? "compact" : "full"] = height;
      // The story's height, remembered from the last time it was shown: in the
      // compact form it is only there for screen readers.
      if (!placement.compact)
        storyHeight.current =
          block.querySelector("[data-hall-story]")?.getBoundingClientRect()
            .height ?? 0;
      const story = storyHeight.current;
      // A margin for the drift, which moves pins by a few pixels.
      const margin = 10;
      const pins = [
        ...(stageRef.current?.querySelectorAll("[data-product-pin]") ?? []),
      ].map((pinNode) => {
        const rect = pinNode.getBoundingClientRect();
        return {
          left: rect.left - margin,
          right: rect.right + margin,
          top: rect.top - margin,
          bottom: rect.bottom + margin,
        };
      });
      const covers = (rect: Rect) =>
        pins.some((pinRect) => overlaps(rect, pinRect));
      // The full form leaves room for the story and wrapping buttons.
      const full = formHeights.current.full ?? height + story;
      const fits = (top: boolean, size: number) => {
        const rect = top
          ? {
              top: area.top + topHeight,
              bottom: area.top + topHeight + size + 40,
            }
          : { top: buttons.top - size - 40, bottom: buttons.top };
        return !covers({ left, right, ...rect });
      };
      const compactSize = formHeights.current.compact ?? full - story;
      const choice = [
        { top: false, compact: false, size: full },
        { top: true, compact: false, size: full },
        { top: false, compact: true, size: compactSize },
        { top: true, compact: true, size: compactSize },
      ].find((option) => fits(option.top, option.size)) ?? {
        top: true,
        compact: true,
      };
      const stays =
        placement.top === choice.top && placement.compact === choice.compact;
      // Tells tests the words have found their place for this hall.
      if (textBox.current) textBox.current.dataset.placed = String(stays);
      setPlacement((current) =>
        current.top === choice.top && current.compact === choice.compact
          ? current
          : { top: choice.top, compact: choice.compact },
      );
    });
    return () => cancelAnimationFrame(id);
  }, [
    settled,
    stage,
    frame,
    buttonsHeight,
    topHeight,
    placement.top,
    placement.compact,
  ]);

  // ---- Render ---------------------------------------------------------------

  const current: View = settled ?? move?.to ?? view;
  const showOverview =
    settled === "showroom-open" && !clipShowing && !fading && frame && shape;
  const hall = isHall(settled) && !clipShowing && !fading ? settled : null;
  const taps = hall && shape ? tapsFor(hall, shape) : [];
  const textHall = isHall(current) ? current : null;
  const link = textHall ? HALL_LINKS[textHall] : null;
  const count = textHall ? hallCounts?.[textHall] : undefined;
  const seeAll = textHall
    ? count === undefined
      ? halls(`${textHall}.seeAll`)
      : t("seeAllCount", { label: halls(`${textHall}.seeAll`), count })
    : "";
  const ready = started && frame && shape;
  const listed = useMemo(() => {
    if (!hall || !shape) return [];
    const seen = new Set<string>();
    return tapsFor(hall, shape).flatMap(({ product }) => {
      if (seen.has(product.key)) return [];
      seen.add(product.key);
      return [product];
    });
  }, [hall, shape, tapsFor]);

  return (
    <section
      ref={section}
      aria-labelledby="showroom-title"
      className="relative bg-forest"
      // One screen per tour stop, plus the stage itself.
      style={{ height: `calc(100svh + ${TOUR.length * 80}svh)` }}
    >
      <div
        ref={stageRef}
        data-surface="dark"
        data-showroom-stage
        data-view={settled ?? "moving"}
        className="sticky top-16 h-[calc(100svh-4rem)] overflow-clip bg-[#d8d2c8] select-none lg:top-20 lg:h-[calc(100svh-5rem)]"
      >
        {/* Before the stage is measured: the closed building, cropped by CSS. */}
        {!ready && (
          <picture>
            <source
              media="(orientation: portrait)"
              srcSet={renderUrls.still("showroom-closed", "portrait", "avif")}
              type="image/avif"
            />
            <source
              media="(orientation: portrait)"
              srcSet={renderUrls.still("showroom-closed", "portrait", "webp")}
            />
            <source
              srcSet={renderUrls.still("showroom-closed", "landscape", "avif")}
              type="image/avif"
            />
            <img
              src={renderUrls.still("showroom-closed", "landscape", "webp")}
              alt=""
              fetchPriority="high"
              className="absolute inset-0 size-full object-cover"
            />
          </picture>
        )}

        {ready && (
          <div
            aria-hidden={!hall && !showOverview ? true : undefined}
            className="absolute"
            style={{
              width: frame.width,
              height: frame.height,
              left: frame.left,
              top: frame.top,
            }}
          >
            <div ref={drifter} className="absolute inset-0 origin-center">
              <div
                aria-hidden
                className={cn(
                  "absolute inset-0 transition-[filter,opacity] duration-focus ease-move",
                  lifted && "opacity-90 blur-md brightness-50",
                )}
              >
                <Still
                  key={`${base}.${shape}`}
                  view={base}
                  shape={shape}
                  priority={base === "showroom-closed"}
                  onLoad={() => stillLoaded(`${base}.${shape}`)}
                />
                {fading && (
                  <Still
                    key={`fading.${fading}.${shape}`}
                    view={fading}
                    shape={shape}
                    className="animate-[showroom-fade-out_300ms_ease-out_forwards] motion-reduce:animate-[showroom-fade-out_150ms_linear_forwards]"
                  />
                )}
                <div ref={clipHost} className="absolute inset-0" />
              </div>

              {showOverview && stage && (
                <HallOverview
                  shape={shape}
                  frame={frame}
                  stage={stage}
                  selected={selectedHall}
                  summaries={summaries}
                  onSelect={(selected) => {
                    setSelectedHall(selected);
                    if (selected) prepare(selected);
                  }}
                  onEnter={(target) => navigate(target)}
                />
              )}
              {hall && stage && !lifted && (
                <ProductPins
                  taps={taps}
                  frame={frame}
                  stage={stage}
                  visibleDots={tier === "still" || coarse}
                  onOpen={open}
                  onPrepare={warmProduct}
                />
              )}
            </div>
          </div>
        )}

        {/* The live product over the render, once a product has been wanted. */}
        {tier === "full" &&
          canvasWanted &&
          lastHall &&
          frame &&
          shape &&
          stage && (
            <div
              className={cn(
                "pointer-events-none absolute inset-0 z-10",
                lastHall !== focusHall && !focusOpen && "hidden",
              )}
            >
              <FocusCanvas
                hall={lastHall}
                shape={shape}
                frame={frame}
                stage={stage}
                coarsePointer={coarse}
                onReady={() => setCanvasReady(true)}
                onTooSlow={() => setTooSlow(true)}
              />
            </div>
          )}
        {tier === "full" && focusOpen && !canvasReady && (
          <p
            role="status"
            className="absolute top-1/3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-paper/90 px-4 py-2 text-sm text-ink shadow-soft"
          >
            <Spinner className="size-4 text-leaf" />
            {t("loading")}
          </p>
        )}

        {/* Words and controls over the render. */}
        <div
          className={cn(
            "pointer-events-none absolute inset-0 z-20 transition-opacity duration-slow",
            lifted && "opacity-0",
          )}
        >
          {/* The showroom: the page's heading. */}
          <div
            className={cn(
              "absolute inset-x-0 top-0 bg-gradient-to-b from-forest/85 via-forest/55 to-transparent px-4 pt-16 pb-24 text-paper transition-opacity duration-slow sm:px-6 md:pt-6 lg:px-8",
              isShowroom(current) && !move && !selectedHall
                ? "opacity-100"
                : "opacity-0",
            )}
          >
            <div className="max-w-xl md:mr-52 md:ml-auto lg:mr-56">
              <h1
                id="showroom-title"
                className="font-display text-3xl leading-tight font-semibold text-balance md:text-4xl lg:text-5xl"
              >
                {t("title")}
              </h1>
              <p className="mt-2 max-w-md text-paper/90 md:text-lg">
                {t("intro")}
              </p>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-forest/80 px-4 py-2 text-sm font-semibold text-lime">
                <ArrowDown
                  aria-hidden
                  className="size-4 motion-safe:animate-bounce"
                />
                {t("scrollHint")}
              </p>
            </div>
          </div>

          {/* Top: back up, and the way out to the shop. */}
          {/* On phones it stops short of the map button, and wraps rather than overlap. */}
          <div
            ref={topBox}
            className="absolute top-3 right-[4.25rem] left-4 flex flex-wrap gap-2 sm:left-6 md:right-auto lg:left-8 [&>*]:whitespace-nowrap"
          >
            {isHall(current) && (
              <button
                type="button"
                data-showroom-control
                onClick={() => navigate("showroom-open")}
                onPointerEnter={() => prepare("showroom-open")}
                className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-paper/80 px-4 text-sm font-semibold text-ink shadow-raised backdrop-blur-md hover:bg-paper supports-[not(backdrop-filter:blur(1px))]:bg-paper"
              >
                <ArrowLeft aria-hidden className="size-4" />
                <span className="max-sm:sr-only">{t("backToShowroom")}</span>
                <span className="sm:hidden" aria-hidden>
                  {t("overview")}
                </span>
              </button>
            )}
            <Link
              href="/shop"
              data-showroom-control
              className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-forest/85 px-4 text-sm font-semibold text-paper shadow-raised hover:bg-forest"
            >
              <ShoppingBag aria-hidden className="size-4" />
              {t("skipToShop")}
            </Link>
            {shelfAvailable && (
              <button
                type="button"
                data-showroom-control
                data-walk-open
                onClick={() =>
                  setWalk({ hall: isHall(current) ? current : null })
                }
                onPointerEnter={() => void loadWalkCanvas()}
                onFocus={() => void loadWalkCanvas()}
                className="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-lime px-3 text-sm font-semibold text-forest shadow-raised hover:bg-paper sm:px-4"
              >
                <Footprints aria-hidden className="size-4" />
                <span className="max-sm:sr-only">{walkText("open")}</span>
              </button>
            )}
          </div>

          {/* Top right: the floor plan. */}
          {ready && (
            <div className="pointer-events-auto absolute top-3 right-4 sm:right-6 lg:right-8">
              <FloorPlan
                current={current}
                onGo={navigate}
                onPrepare={prepare}
              />
            </div>
          )}

          {/* The hall's name and story with its "See all" card: above the hall
              buttons, or at the top where the bottom would cover a product. */}
          <div
            ref={textBox}
            aria-live="polite"
            className={cn(
              "absolute inset-x-0 px-4 text-paper sm:px-6 lg:px-8",
              textAtTop
                ? "bg-gradient-to-b from-forest/75 via-forest/50 to-transparent pb-10"
                : "bg-gradient-to-t from-forest/75 via-forest/55 to-transparent pt-14",
            )}
            style={textAtTop ? { top: topHeight } : { bottom: buttonsHeight }}
          >
            {textHall && (
              <div
                key={textHall}
                data-showroom-control
                className={cn(
                  "grid max-w-md gap-1 pb-1 transition-opacity duration-slow [text-shadow:0_1px_10px_rgb(31_58_27/0.55)] motion-safe:animate-[showroom-rise_400ms_ease-out]",
                  move ? "opacity-60" : "opacity-100",
                )}
              >
                <h2
                  className={cn(
                    "font-display leading-tight font-semibold text-balance",
                    mode === "tour"
                      ? "text-2xl md:text-4xl"
                      : "text-xl md:text-3xl",
                  )}
                >
                  {halls(`${textHall}.name`)}
                </h2>
                <p
                  data-hall-story
                  className={cn(
                    "line-clamp-2 text-sm text-paper/90 md:text-base",
                    placement.compact && "sr-only",
                  )}
                >
                  {halls(`${textHall}.description`)}
                </p>
                {(link ||
                  isContentHall(textHall) ||
                  (shelfAvailable && summaries[textHall].count > 0)) && (
                  <p
                    data-hall-actions
                    className={cn(
                      "mt-1 flex gap-2",
                      // Where space is short the buttons keep to one row that
                      // scrolls sideways, so they never grow over a product.
                      placement.compact
                        ? "pointer-events-auto -mx-1 [scrollbar-width:none] flex-nowrap overflow-x-auto px-1 pb-1 [&>*]:shrink-0 [&>*]:whitespace-nowrap"
                        : "flex-wrap",
                    )}
                  >
                    {isContentHall(textHall) && (
                      <button
                        type="button"
                        data-hall-content-open={textHall}
                        onClick={() => setContentHall(textHall)}
                        className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-forest shadow-raised hover:bg-paper"
                      >
                        {contentLabel(textHall)}
                      </button>
                    )}
                    {shelfAvailable && summaries[textHall].count > 0 && (
                      <button
                        type="button"
                        data-shelf-open={textHall}
                        onClick={() => setShelfHall(textHall)}
                        onPointerEnter={() => void loadShelfCanvas()}
                        onFocus={() => void loadShelfCanvas()}
                        className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-forest shadow-raised hover:bg-paper"
                      >
                        <Box aria-hidden className="size-4" />
                        {t("openShelf")}
                      </button>
                    )}
                    {link && (
                      <Link
                        href={
                          link.kind === "category"
                            ? {
                                pathname: "/shop",
                                query: { category: link.category },
                              }
                            : link.href
                        }
                        className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-paper/85 px-4 text-sm font-semibold text-forest shadow-raised backdrop-blur-md hover:bg-paper"
                      >
                        {seeAll}
                        <ArrowRight aria-hidden className="size-4" />
                      </Link>
                    )}
                  </p>
                )}
                {listed.length > 0 && (
                  <nav
                    aria-label={t("listTitle")}
                    className="sr-only focus-within:pointer-events-auto focus-within:not-sr-only focus-within:mt-2 focus-within:rounded-panel focus-within:bg-paper focus-within:p-3 focus-within:text-ink focus-within:shadow-overlay focus-within:[text-shadow:none]"
                  >
                    <ul data-hall-list className="grid gap-1 text-sm">
                      {listed.map((product) => (
                        <li key={product.key}>
                          <button
                            type="button"
                            onClick={() => open(product.key)}
                            className="min-h-9 w-full rounded-control px-2 text-left hover:bg-mint"
                          >
                            {product.name}, {product.size},{" "}
                            {product.inStock
                              ? formatXaf(
                                  product.priceXaf,
                                  locale === "fr" ? "fr" : "en",
                                )
                              : t("soldOut")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
              </div>
            )}
          </div>
          {/* Bottom: the halls, over a soft gradient that also carries the words. */}
          <div
            ref={buttonsBox}
            className={cn(
              "pointer-events-auto absolute inset-x-0 bottom-0",
              // Continues the words' gradient when they sit just above.
              !textAtTop && textHall
                ? "bg-gradient-to-t from-forest/80 to-forest/75"
                : "bg-gradient-to-t from-forest/80 to-transparent",
            )}
          >
            <HallButtons
              current={current}
              onGo={navigate}
              onPrepare={prepare}
            />
          </div>
        </div>
      </div>

      <WalkView
        open={walk !== null}
        startHall={walk?.hall ?? null}
        products={products}
        coarsePointer={coarse}
        onClose={() => setWalk(null)}
        onAddToCart={onAddToCart}
      />

      <ShelfView
        hall={shelfHall}
        products={shelfProducts}
        coarsePointer={coarse}
        onClose={() => setShelfHall(null)}
        onAddToCart={onAddToCart}
      />

      <ProductDialog
        product={openProduct}
        still={tier !== "full"}
        position={position}
        onStep={step}
        onClose={close}
        onShownChange={onPanelShown}
        onAddToCart={onAddToCart}
        similar={similar}
        onPick={pick}
      />

      <HallContentSheet
        hall={contentHall}
        onClose={() => setContentHall(null)}
        sets={sets}
        zones={zones}
        treatments={treatments}
        onAddToCart={onAddToCart}
      />
    </section>
  );
}
