"use client";

import {
  ChevronLeft,
  ChevronRight,
  Hand,
  Scan,
  X,
  ZoomIn,
  ZoomOut,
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
import type { HallKey } from "../halls";
import { useShelfFocus, type CameraAction } from "../shelf-store";
import type { AddToCart, LocalisedProduct } from "../types";
import { ProductDialog } from "./product-dialog";

// Three.js and the shelf load only when a visitor opens it.
export const loadShelfCanvas = () => import("../scene/shelf-canvas");
const ShelfCanvas = dynamic(loadShelfCanvas, { ssr: false });

type Props = {
  /** The hall whose shelf is open, or null when closed. */
  hall: HallKey | null;
  /** That hall's showcased products that can be sold, in its order. */
  products: LocalisedProduct[];
  coarsePointer: boolean;
  onClose: () => void;
  onAddToCart: AddToCart;
};

const REDUCED = "(prefers-reduced-motion: reduce)";

function onResize(change: () => void) {
  window.addEventListener("resize", change);
  return () => window.removeEventListener("resize", change);
}

function onMotionChange(change: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

const turnShelfProduct = (spin: number, tilt?: number) =>
  useShelfFocus.getState().turn(spin, tilt);

/**
 * A hall's display shelf in live 3D, over the page: drag to slide along it,
 * pinch or scroll to come closer, and tap a product or its card to lift it
 * off and open its panel. A native modal dialog, so focus stays inside.
 */
export function ShelfView({
  hall,
  products,
  coarsePointer,
  onClose,
  onAddToCart,
}: Props) {
  const t = useTranslations("shelf");
  const halls = useTranslations("halls");
  const ref = useRef<HTMLDialogElement>(null);
  const [ready, setReady] = useState(false);
  const [readyFor, setReadyFor] = useState(hall);
  if (hall !== readyFor) {
    setReadyFor(hall);
    setReady(false);
  }
  const compact = useSyncExternalStore(
    onResize,
    () => window.innerWidth < 640,
    () => false,
  );
  const reducedMotion = useSyncExternalStore(
    onMotionChange,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const open = hall !== null;

  const openKey = useShelfFocus((state) =>
    state.target === 1 ? state.key : null,
  );
  const send = useShelfFocus((state) => state.send);
  // While a product is out its panel has the controls, and the room is dimmed.
  const productOut = useShelfFocus((state) => state.key !== null);
  // The hint goes once the visitor has moved the shelf, or after a while.
  const moved = useShelfFocus((state) => state.moved);
  const [timedOut, setTimedOut] = useState(false);
  const [timerFor, setTimerFor] = useState(hall);
  if (hall !== timerFor) {
    setTimerFor(hall);
    setTimedOut(false);
  }
  useEffect(() => {
    if (!hall || !ready) return;
    const timer = window.setTimeout(() => setTimedOut(true), 7000);
    return () => window.clearTimeout(timer);
  }, [hall, ready]);
  const hintDone = moved || timedOut;

  // A card off screen that takes focus makes the browser scroll the page
  // behind, which would move the tour on. The page stays where it was.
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
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const byKey = useMemo(
    () => new Map(products.map((product) => [product.key, product])),
    [products],
  );
  const keys = useMemo(
    () => products.map((product) => product.key),
    [products],
  );
  const openProduct = openKey ? (byKey.get(openKey) ?? null) : null;
  const index = openKey ? keys.indexOf(openKey) : -1;

  const camera: { action: CameraAction; label: string; icon: typeof Hand }[] = [
    { action: "left", label: t("turnLeft"), icon: ChevronLeft },
    { action: "right", label: t("turnRight"), icon: ChevronRight },
    { action: "closer", label: t("closer"), icon: ZoomIn },
    { action: "further", label: t("further"), icon: ZoomOut },
    { action: "reset", label: t("reset"), icon: Scan },
  ];

  return (
    <dialog
      ref={ref}
      aria-labelledby="shelf-title"
      data-ready={open && ready ? "true" : undefined}
      data-surface="dark"
      data-lenis-prevent
      // React passes the product panel's own cancel and close up to here.
      onCancel={(event) => {
        if (event.target !== event.currentTarget || !event.cancelable) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget && open) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-[radial-gradient(120%_90%_at_50%_35%,var(--color-mint)_0%,var(--color-fog)_55%,var(--color-forest)_120%)] p-0 text-paper backdrop:bg-forest/70"
    >
      {open && hall && (
        <>
          <div className="absolute inset-0">
            <ShelfCanvas
              key={hall}
              hall={hall}
              productKeys={keys}
              products={byKey}
              compact={compact}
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
            <div className="grid flex-1 gap-1">
              <p className="text-sm font-semibold text-lime">
                {halls(`${hall}.name`)}
              </p>
              <h2
                id="shelf-title"
                className="font-display text-2xl leading-tight font-semibold md:text-3xl"
              >
                {t("title")}
              </h2>
            </div>
            <IconButton
              label={t("close")}
              icon={<X aria-hidden className="size-6" />}
              onClick={onClose}
              className="pointer-events-auto bg-paper/85 text-ink shadow-raised hover:bg-paper"
            />
          </header>

          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-forest/80 via-forest/40 to-transparent px-4 pt-12 pb-4 transition-opacity duration-fast",
              productOut && "invisible opacity-0",
            )}
          >
            <p
              className={cn(
                "flex items-center gap-2 rounded-full bg-ink/55 px-4 py-2 text-center text-sm text-paper transition-opacity duration-slow",
                hintDone && "opacity-0",
              )}
            >
              <Hand aria-hidden className="size-4 shrink-0" />
              {coarsePointer ? t("hintTouch") : t("hintPointer")}
            </p>
            <div
              role="toolbar"
              aria-label={t("cameraLabel")}
              className="pointer-events-auto flex gap-1 rounded-full bg-paper/90 p-1 text-ink shadow-raised backdrop-blur-md"
            >
              {camera.map(({ action, label, icon: Icon }) => (
                <IconButton
                  key={action}
                  label={label}
                  icon={<Icon aria-hidden className="size-5" />}
                  onClick={() => send(action)}
                />
              ))}
            </div>
          </div>

          <ProductDialog
            product={openProduct}
            still={false}
            position={index < 0 ? null : { index, count: keys.length }}
            onStep={(direction) => {
              const next =
                keys[(index + direction + keys.length) % keys.length];
              useShelfFocus.getState().open(next);
            }}
            onClose={() => useShelfFocus.getState().close()}
            onShownChange={() => {}}
            onAddToCart={onAddToCart}
            onTurn={turnShelfProduct}
            similar={products.filter(
              (product) =>
                product.inStock &&
                product.key !== openKey &&
                product.slug !== openProduct?.slug,
            )}
            onPick={(key) => useShelfFocus.getState().open(key)}
          />
        </>
      )}
    </dialog>
  );
}
