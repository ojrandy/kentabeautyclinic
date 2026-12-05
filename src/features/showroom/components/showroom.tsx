"use client";

import { ArrowDown } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/cn";
import { anchorListeners, scrollState, type Anchor } from "../scroll";
import { frontItem, PRODUCT_HEIGHT, STOCK } from "../stock";
import { useFocus } from "../store";
import type { AddToCart, LocalisedProduct, ProductSlug } from "../types";
import { cameraAt, project } from "../view";
import { Poster, POSTERS } from "./poster";
import { ProductDialog } from "./product-dialog";

const ShowroomCanvas = dynamic(() => import("../scene/showroom-canvas"), {
  ssr: false,
});

type Tier = "pending" | "3d" | "static";

const PARAM = "product";

let detected: Tier | undefined;
const noSubscription = () => () => {};

function chooseTier(): Tier {
  if (detected) return detected;
  detected = detectTier();
  return detected;
}

function detectTier(): Tier {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  if (reduced || connection?.saveData) return "static";
  try {
    const canvas = document.createElement("canvas");
    return canvas.getContext("webgl2") ? "3d" : "static";
  } catch {
    return "static";
  }
}

/** Where shelf items appear on the still image, after it is cropped to cover. */
function staticAnchors(width: number, height: number) {
  const poster = width >= height ? POSTERS.landscape : POSTERS.portrait;
  const aspect = poster.width / poster.height;
  const pose = cameraAt(1, aspect);
  const scale = Math.max(width / poster.width, height / poster.height);
  const offsetX = (width - poster.width * scale) / 2;
  const offsetY = (height - poster.height * scale) / 2;
  const anchors = new Map<number, Anchor>();
  for (const item of STOCK) {
    const point = project(pose, aspect, [
      item.position[0],
      item.position[1] + PRODUCT_HEIGHT[item.slug] / 2,
      item.position[2],
    ]);
    const x = (point.x * poster.width * scale + offsetX) / width;
    const y = (point.y * poster.height * scale + offsetY) / height;
    anchors.set(item.id, { x, y, visible: x > 0 && x < 1 && y > 0 && y < 1 });
  }
  return anchors;
}

type Props = {
  products: LocalisedProduct[];
  onAddToCart: AddToCart;
};

export function Showroom({ products, onAddToCart }: Props) {
  const t = useTranslations("showroom");
  const detectedTier = useSyncExternalStore(
    noSubscription,
    chooseTier,
    () => "pending" as Tier,
  );
  const [tooSlow, setTooSlow] = useState(false);
  const tier: Tier = tooSlow ? "static" : detectedTier;
  const [ready, setReady] = useState(false);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<ProductSlug, HTMLButtonElement>());
  const label = useRef<HTMLParagraphElement>(null);
  const coarse = useSyncExternalStore(
    noSubscription,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );

  const bySlug = useMemo(
    () => new Map(products.map((p) => [p.slug, p])),
    [products],
  );
  const fronts = useMemo(
    () =>
      products.map((product) => ({ product, item: frontItem(product.slug) })),
    [products],
  );

  const openSlug = useFocus((state) =>
    state.target === 1 ? state.slug : null,
  );
  const openProduct = openSlug ? (bySlug.get(openSlug) ?? null) : null;

  // Scroll drives the camera. The static view has nothing to scroll through.
  useEffect(() => {
    if (tier !== "3d") return;
    const update = () => {
      const box = section.current?.getBoundingClientRect();
      const view = stage.current?.getBoundingClientRect();
      if (!box || !view) return;
      const travel = box.height - view.height;
      const progress = Math.max(0, Math.min(1, -box.top / Math.max(1, travel)));
      scrollState.progress = progress;
      stage.current?.style.setProperty("--progress", String(progress));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [tier]);

  // Keep the keyboard buttons and the name label over their products.
  useEffect(() => {
    if (tier === "pending") return;
    const place = (anchors: Map<number, Anchor>) => {
      for (const { product, item } of fronts) {
        const button = buttons.current.get(product.slug);
        const anchor = anchors.get(item.id);
        if (!button || !anchor) continue;
        button.style.left = `${anchor.x * 100}%`;
        button.style.top = `${anchor.y * 100}%`;
        button.style.visibility = anchor.visible ? "" : "hidden";
      }
      const hovered = useFocus.getState().hoverId;
      const tag = label.current;
      if (!tag) return;
      const item = hovered === null ? undefined : STOCK[hovered];
      const anchor = item && anchors.get(item.id);
      const isFront = fronts.some((front) => front.item.id === hovered);
      if (!item || !anchor || isFront || useFocus.getState().target === 1) {
        tag.hidden = true;
        return;
      }
      tag.hidden = false;
      tag.textContent = bySlug.get(item.slug)?.name ?? "";
      tag.style.left = `${anchor.x * 100}%`;
      tag.style.top = `${anchor.y * 100}%`;
    };
    if (tier === "3d") {
      anchorListeners.add(place);
      return () => {
        anchorListeners.delete(place);
      };
    }
    const update = () => {
      const view = stage.current?.getBoundingClientRect();
      if (view) place(staticAnchors(view.width, view.height));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [tier, fronts, bySlug]);

  // The address carries ?product=, so Back closes and a shared link opens it.
  const open = useCallback(
    (slug: ProductSlug, itemId: number) => {
      const url = new URL(window.location.href);
      if (url.searchParams.get(PARAM) !== slug) {
        url.searchParams.set(PARAM, slug);
        window.history.pushState(
          { ...window.history.state, showroom: slug },
          "",
          url,
        );
      }
      useFocus.getState().open(slug, itemId, tier === "static");
    },
    [tier],
  );

  const settle = useCallback(() => {
    // Without the 3D scene nothing animates the return, so finish it here.
    if (tier !== "3d") useFocus.getState().setProgress(0);
  }, [tier]);

  const close = useCallback(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(PARAM)) {
      useFocus.getState().close();
      settle();
      return;
    }
    if (window.history.state?.showroom) {
      // We added this entry, so leave it the way the visitor came in.
      window.history.back();
      return;
    }
    url.searchParams.delete(PARAM);
    window.history.replaceState(window.history.state, "", url);
    useFocus.getState().close();
    settle();
  }, [settle]);

  useEffect(() => {
    if (tier === "pending") return;
    const sync = () => {
      const slug = new URL(window.location.href).searchParams.get(PARAM);
      const state = useFocus.getState();
      const product = slug ? bySlug.get(slug as ProductSlug) : undefined;
      if (!product && state.target === 1) {
        state.close();
        settle();
      } else if (
        product &&
        (state.target === 0 || state.slug !== product.slug)
      ) {
        state.open(product.slug, frontItem(product.slug).id, tier === "static");
      }
    };
    // A shared link starts with the product already in front.
    const initial = new URL(window.location.href).searchParams.get(PARAM);
    const product = initial ? bySlug.get(initial as ProductSlug) : undefined;
    if (product)
      useFocus.getState().open(product.slug, frontItem(product.slug).id, true);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [tier, bySlug, settle]);

  const isStatic = tier === "static";

  return (
    <section
      ref={section}
      aria-labelledby="showroom-title"
      className={cn(
        "relative",
        tier === "3d"
          ? "h-[260dvh]"
          : "h-[calc(100dvh-4rem)] lg:h-[calc(100dvh-5rem)]",
      )}
    >
      <div
        ref={stage}
        data-surface="dark"
        style={{ "--progress": isStatic ? 1 : 0 } as React.CSSProperties}
        className="sticky top-16 h-[calc(100dvh-4rem)] overflow-hidden bg-[#d8d2c8] lg:top-20 lg:h-[calc(100dvh-5rem)]"
      >
        <Poster
          view={isStatic ? "bay" : "wide"}
          hidden={ready && tier === "3d"}
        />

        {tier === "3d" && (
          <div
            className={cn(
              "absolute inset-0 transition-opacity duration-slow",
              ready ? "opacity-100" : "opacity-0",
            )}
          >
            <ShowroomCanvas
              coarsePointer={coarse}
              onReady={() => setReady(true)}
              onTooSlow={() => setTooSlow(true)}
            />
          </div>
        )}

        {/* Words over the room. The heading stays in the page for everyone. */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-forest/90 via-forest/70 to-transparent px-4 pt-8 pb-32 text-paper sm:px-8 lg:px-12"
          style={{ opacity: "calc(1 - var(--progress) * 2.2)" }}
        >
          <h1
            id="showroom-title"
            className="max-w-xl font-display text-4xl leading-tight font-semibold text-balance md:text-5xl"
          >
            {t("title")}
          </h1>
          <p className="mt-3 max-w-md text-lg text-paper/90">{t("intro")}</p>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest/80 px-4 py-2 text-sm font-semibold text-lime">
            <ArrowDown
              aria-hidden
              className="size-4 motion-safe:animate-bounce"
            />
            {t("scrollHint")}
          </p>
        </div>
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest/75 to-transparent px-4 pt-20 pb-6 text-paper sm:px-8 lg:px-12"
          style={{ opacity: "calc(var(--progress) * 3 - 2)" }}
        >
          <h2 className="font-display text-2xl font-semibold md:text-3xl">
            {t("shelfTitle")}
          </h2>
          <p className="mt-1 text-paper/90">
            {isStatic ? t("staticText") : t("shelfText")}
          </p>
        </div>

        {tier === "3d" && !ready && (
          <p
            className="absolute right-4 bottom-4 flex items-center gap-2 rounded-full bg-paper/90 px-4 py-2 text-sm text-ink shadow-soft"
            role="status"
          >
            <Spinner className="size-4 text-leaf" />
            {t("loading")}
          </p>
        )}

        {/* One button per product for keyboards, screen readers and taps on the still. */}
        {tier !== "pending" && (
          <ul
            aria-label={t("productsLabel")}
            className="pointer-events-none absolute inset-0"
          >
            {fronts.map(({ product, item }) => (
              <li key={product.slug}>
                <button
                  ref={(node) => {
                    if (node) buttons.current.set(product.slug, node);
                    else buttons.current.delete(product.slug);
                  }}
                  type="button"
                  aria-label={t("view", { name: product.name })}
                  onClick={() => open(product.slug, item.id)}
                  onFocus={() => useFocus.getState().hover(item.id)}
                  onBlur={() => useFocus.getState().hover(null)}
                  onPointerEnter={() => useFocus.getState().hover(item.id)}
                  onPointerLeave={() => useFocus.getState().hover(null)}
                  className={cn(
                    "group pointer-events-auto absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full",
                    isStatic ? "" : "opacity-0 focus-visible:opacity-100",
                  )}
                >
                  <span
                    aria-hidden
                    className="size-4 rounded-full border-2 border-paper bg-leaf shadow-raised"
                  />
                  <span
                    aria-hidden
                    className="absolute top-full mt-1 rounded-full bg-paper px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-ink opacity-0 shadow-raised group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    {product.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p
          ref={label}
          hidden
          aria-hidden
          className="pointer-events-none absolute -translate-x-1/2 translate-y-6 rounded-full bg-paper px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-ink shadow-raised"
        />
      </div>

      <ProductDialog
        product={openProduct}
        still={isStatic}
        onClose={close}
        onAddToCart={onAddToCart}
      />
    </section>
  );
}
