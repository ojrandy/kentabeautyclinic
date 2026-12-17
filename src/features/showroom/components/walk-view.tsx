"use client";

import {
  ArrowDown,
  ArrowUp,
  Hand,
  LayoutGrid,
  RotateCcw,
  RotateCw,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { IconButton } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/cn";
import { HALL_KEYS, type HallKey } from "../halls";
import { useShelfFocus } from "../shelf-store";
import type { AddToCart, LocalisedProduct } from "../types";
import { useWalk } from "../walk-store";
import { ProductDialog } from "./product-dialog";

// Three.js and the showroom load only when a visitor opens the walk.
export const loadWalkCanvas = () => import("../scene/walk-canvas");
const WalkCanvas = dynamic(loadWalkCanvas, { ssr: false });

type Props = {
  open: boolean;
  /** The hall to start in, or null for the whole showroom from above. */
  startHall: HallKey | null;
  /** Every product the showroom can sell, in the visitor's language. */
  products: LocalisedProduct[];
  coarsePointer: boolean;
  onClose: () => void;
  onAddToCart: AddToCart;
};

const REDUCED = "(prefers-reduced-motion: reduce)";

function onMotionChange(change: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

const turnProduct = (spin: number, tilt?: number) =>
  useShelfFocus.getState().turn(spin, tilt);

/**
 * The whole showroom in live 3D, over the page. From above the visitor turns
 * and zooms the showroom and picks a hall; inside, they look around, walk,
 * and pick up any product on any shelf or table. A native modal dialog.
 */
export function WalkView({
  open,
  startHall,
  products,
  coarsePointer,
  onClose,
  onAddToCart,
}: Props) {
  const t = useTranslations("walk");
  const halls = useTranslations("halls");
  const ref = useRef<HTMLDialogElement>(null);
  const [ready, setReady] = useState(false);
  const [readyFor, setReadyFor] = useState(open);
  if (open !== readyFor) {
    setReadyFor(open);
    setReady(false);
  }
  const reducedMotion = useSyncExternalStore(
    onMotionChange,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );

  const mode = useWalk((state) => state.mode);
  const hall = useWalk((state) => state.hall);
  const moved = useWalk((state) => state.moved);
  const send = useWalk((state) => state.send);
  const openKey = useShelfFocus((state) =>
    state.target === 1 ? state.key : null,
  );
  const productOut = useShelfFocus((state) => state.key !== null);

  // The hint stays until the visitor moves, then comes back once inside.
  const [hintMode, setHintMode] = useState(mode);
  const [timedOut, setTimedOut] = useState(false);
  if (hintMode !== mode) {
    setHintMode(mode);
    setTimedOut(false);
  }
  useEffect(() => {
    if (!open || !ready) return;
    const timer = window.setTimeout(() => setTimedOut(true), 9000);
    return () => window.clearTimeout(timer);
  }, [open, ready, mode]);
  const hintShown = !timedOut && !(moved && mode === "overview");

  // The page behind keeps its scroll, so the tour does not move on.
  useEffect(() => {
    if (!open) return;
    const y = window.scrollY;
    const keep = () => {
      if (window.scrollY !== y)
        window.scrollTo({ top: y, behavior: "instant" });
    };
    window.addEventListener("scroll", keep);
    return () => window.removeEventListener("scroll", keep);
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      useShelfFocus.getState().reset();
      useWalk.getState().reset();
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const byKey = useMemo(
    () => new Map(products.map((product) => [product.key, product])),
    [products],
  );
  const openProduct = openKey ? (byKey.get(openKey) ?? null) : null;
  const stocked = useWalk((state) => state.stocked);
  const here =
    mode === "walk" && hall
      ? (stocked[hall] ?? []).flatMap((key) => byKey.get(key) ?? [])
      : [];

  const moves = [
    {
      label: t("turnLeft"),
      icon: RotateCcw,
      run: () => send({ kind: "turn", by: 0.5 }),
    },
    {
      label: t("forward"),
      icon: ArrowUp,
      run: () => send({ kind: "step", by: 1.2 }),
    },
    {
      label: t("back"),
      icon: ArrowDown,
      run: () => send({ kind: "step", by: -1.2 }),
    },
    {
      label: t("turnRight"),
      icon: RotateCw,
      run: () => send({ kind: "turn", by: -0.5 }),
    },
  ];

  const hint =
    mode === "overview"
      ? coarsePointer
        ? t("hintOverviewTouch")
        : t("hintOverviewPointer")
      : coarsePointer
        ? t("hintWalkTouch")
        : t("hintWalkPointer");

  return (
    <dialog
      ref={ref}
      aria-labelledby="walk-title"
      data-ready={open && ready ? "true" : undefined}
      data-walk-mode={mode}
      data-surface="dark"
      data-lenis-prevent
      onCancel={(event) => {
        if (event.target !== event.currentTarget || !event.cancelable) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget && open) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-[radial-gradient(120%_90%_at_50%_30%,var(--color-paper)_0%,var(--color-mint)_45%,var(--color-fog)_80%,var(--color-forest)_140%)] p-0 text-paper backdrop:bg-forest/70"
    >
      {open && (
        <>
          <div className="absolute inset-0">
            <WalkCanvas
              products={byKey}
              startHall={startHall}
              coarsePointer={coarsePointer}
              reducedMotion={reducedMotion}
              onReady={() => setReady(true)}
            />
          </div>

          {!ready && (
            <p
              role="status"
              className="absolute top-1/2 left-1/2 flex -translate-1/2 items-center gap-2 rounded-full bg-paper/90 px-4 py-2 text-sm text-ink shadow-soft"
            >
              <Spinner className="size-4 text-leaf" />
              {t("loading")}
            </p>
          )}

          <header
            className={cn(
              "pointer-events-none absolute inset-x-0 top-0 flex items-start gap-3 bg-gradient-to-b from-forest/80 via-forest/40 to-transparent px-4 pt-4 pb-12 transition-opacity duration-fast sm:px-6 lg:px-8",
              productOut && "opacity-0",
            )}
          >
            <div className="grid flex-1 gap-1" aria-live="polite">
              <p className="text-sm font-semibold text-lime">
                {mode === "walk" && hall
                  ? halls(`${hall}.name`)
                  : t("overview")}
              </p>
              <h2
                id="walk-title"
                className="font-display text-2xl leading-tight font-semibold md:text-3xl"
              >
                {t("title")}
              </h2>
            </div>
            {mode === "walk" && (
              <button
                type="button"
                data-walk-overview
                onClick={() => send({ kind: "overview" })}
                className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-paper/85 px-4 text-sm font-semibold text-ink shadow-raised backdrop-blur-md hover:bg-paper"
              >
                <LayoutGrid aria-hidden className="size-4" />
                <span className="max-sm:sr-only">{t("overview")}</span>
              </button>
            )}
            <IconButton
              label={t("close")}
              icon={<X aria-hidden className="size-6" />}
              onClick={onClose}
              className="pointer-events-auto bg-paper/85 text-ink shadow-raised hover:bg-paper"
            />
          </header>

          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-forest/80 via-forest/40 to-transparent pt-12 pb-4 transition-opacity duration-fast",
              (productOut || !ready) && "invisible opacity-0",
            )}
          >
            <p
              className={cn(
                "mx-4 flex max-w-2xl items-center gap-2 rounded-full bg-ink/60 px-4 py-2 text-center text-sm text-paper backdrop-blur-md transition-opacity duration-slow",
                !hintShown && "opacity-0",
              )}
            >
              <Hand aria-hidden className="size-4 shrink-0" />
              {hint}
            </p>
            {mode === "walk" && (
              <div
                role="toolbar"
                aria-label={t("controls")}
                className="pointer-events-auto flex gap-1 rounded-full bg-paper/90 p-1 text-ink shadow-raised backdrop-blur-md"
              >
                {moves.map(({ label, icon: Icon, run }) => (
                  <IconButton
                    key={label}
                    label={label}
                    icon={<Icon aria-hidden className="size-5" />}
                    onClick={run}
                  />
                ))}
              </div>
            )}
            {here.length > 0 && (
              <nav
                aria-label={t("productsHere")}
                className="sr-only focus-within:pointer-events-auto focus-within:not-sr-only focus-within:mx-4 focus-within:max-h-[45dvh] focus-within:overflow-y-auto focus-within:rounded-panel focus-within:bg-paper focus-within:p-3 focus-within:text-ink focus-within:shadow-overlay"
              >
                <ul data-walk-products className="grid gap-1 text-sm">
                  {here.map((product) => (
                    <li key={product.key}>
                      <button
                        type="button"
                        onClick={() => send({ kind: "pick", key: product.key })}
                        className="min-h-9 w-full rounded-control px-2 text-left hover:bg-mint"
                      >
                        {product.name}, {product.size}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <nav
              aria-label={t("hallsLabel")}
              className="pointer-events-auto w-full [scrollbar-width:none] overflow-x-auto"
            >
              <ul className="mx-auto flex w-max gap-2 px-4">
                {HALL_KEYS.map((key) => {
                  const here = mode === "walk" && hall === key;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        aria-current={here ? "location" : undefined}
                        onClick={() => send({ kind: "hall", hall: key })}
                        className={cn(
                          "min-h-11 rounded-full px-4 text-sm font-semibold whitespace-nowrap shadow-raised backdrop-blur-md transition-colors duration-fast",
                          here
                            ? "bg-lime text-forest"
                            : "bg-paper/85 text-forest hover:bg-paper",
                        )}
                      >
                        {halls(`${key}.name`)}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          <ProductDialog
            product={openProduct}
            still={false}
            position={null}
            onStep={() => {}}
            onClose={() => useShelfFocus.getState().close()}
            onShownChange={() => {}}
            onAddToCart={onAddToCart}
            onTurn={turnProduct}
            similar={products.filter(
              (product) =>
                product.inStock &&
                product.key !== openKey &&
                product.category === openProduct?.category &&
                product.slug !== openProduct?.slug,
            )}
            onPick={(key) => useShelfFocus.getState().open(key)}
          />
        </>
      )}
    </dialog>
  );
}
