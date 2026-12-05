"use client";

import { Minus, Plus, RotateCcw, RotateCw, ShoppingBag, X } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { formatXaf } from "@/lib/utils/money";
import { useFocus } from "../store";
import type { AddToCart, LocalisedProduct } from "../types";

type Props = {
  product: LocalisedProduct | null;
  /** In the static view there is no 3D product, so show its photo instead. */
  still: boolean;
  onClose: () => void;
  onAddToCart: AddToCart;
};

const DRAG = 0.012;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <h3 className="mb-2 font-semibold text-forest">{title}</h3>
      {children}
    </section>
  );
}

/**
 * The product panel. A native modal dialog, so focus stays inside it and returns
 * on close. Its empty part lets drags through to turn the 3D product.
 */
export function ProductDialog({ product, still, onClose, onAddToCart }: Props) {
  const t = useTranslations("showroom");
  const locale = useLocale();
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  // The second click of a double click lands here. It must not close the panel.
  const openedAt = useRef(0);
  const [quantity, setQuantity] = useState(1);
  const open = product !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setQuantity(1);
      openedAt.current = performance.now();
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-name`}
      data-surface="light"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-transparent open:flex max-md:flex-col"
    >
      {/* The stage: drag to turn, a plain click closes. */}
      <div
        className="relative min-h-0 flex-1 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const early = performance.now() - openedAt.current < 300;
          drag.current = { x: event.clientX, y: event.clientY, moved: early };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) start.moved = true;
          useFocus.getState().turn(dx * DRAG, dy * DRAG * 0.4);
          drag.current = { ...start, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={() => {
          const moved = drag.current?.moved;
          drag.current = null;
          if (!moved) onClose();
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {still && product && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink/60 p-8">
            <Image
              src={`/images/products/${product.slug}.webp`}
              alt=""
              width={600}
              height={900}
              className="h-full max-h-[70vh] w-auto object-contain"
            />
          </div>
        )}
        {!still && (
          <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-ink/55 px-4 py-2 text-sm whitespace-nowrap text-paper max-md:hidden">
            {t("dragHint")}
          </p>
        )}
      </div>

      {product && (
        <aside className="flex max-h-full w-full flex-col overflow-hidden bg-paper shadow-overlay max-md:max-h-[62dvh] max-md:rounded-t-panel md:my-4 md:mr-4 md:w-[min(440px,42vw)] md:rounded-panel">
          <header className="flex items-start gap-3 px-5 pt-5 pb-3">
            <div className="grid flex-1 gap-1">
              <h2
                id={`${id}-name`}
                className="font-display text-2xl leading-tight font-semibold text-forest"
              >
                {product.name}
              </h2>
              <p className="text-muted">{product.size}</p>
            </div>
            <IconButton
              label={t("close")}
              icon={<X aria-hidden className="size-6" />}
              onClick={onClose}
              className="-mt-1 -mr-2"
            />
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-2xl font-semibold tabular-nums">
                <span className="sr-only">{t("price")}: </span>
                {formatXaf(product.priceXaf, locale === "fr" ? "fr" : "en")}
              </p>
              {!still && (
                <div className="flex gap-1">
                  <IconButton
                    variant="secondary"
                    label={t("turnLeft")}
                    icon={<RotateCcw aria-hidden className="size-5" />}
                    onClick={() => useFocus.getState().turn(-Math.PI / 4)}
                  />
                  <IconButton
                    variant="secondary"
                    label={t("turnRight")}
                    icon={<RotateCw aria-hidden className="size-5" />}
                    onClick={() => useFocus.getState().turn(Math.PI / 4)}
                  />
                </div>
              )}
            </div>

            {product.description && (
              <p className="mt-3">{product.description}</p>
            )}

            <div className="mt-5 flex flex-wrap items-end gap-3">
              <fieldset className="grid gap-1.5">
                <legend className="mb-1.5 text-sm font-semibold">
                  {t("quantity")}
                </legend>
                <div className="flex items-center rounded-control border border-edge bg-white">
                  <IconButton
                    label={t("decrease")}
                    icon={<Minus aria-hidden className="size-5" />}
                    disabled={quantity <= 1}
                    onClick={() =>
                      setQuantity((value) => Math.max(1, value - 1))
                    }
                  />
                  <output
                    aria-live="polite"
                    className="w-8 text-center font-semibold tabular-nums"
                  >
                    {quantity}
                  </output>
                  <IconButton
                    label={t("increase")}
                    icon={<Plus aria-hidden className="size-5" />}
                    disabled={quantity >= 20}
                    onClick={() =>
                      setQuantity((value) => Math.min(20, value + 1))
                    }
                  />
                </div>
              </fieldset>
              <Button
                className="flex-1"
                onClick={() => onAddToCart(product, quantity)}
              >
                <ShoppingBag aria-hidden className="size-5" />
                {t("addToCart")}
              </Button>
            </div>

            <div className="mt-6 grid gap-4">
              {product.benefits && product.benefits.length > 0 && (
                <Section title={t("benefits")}>
                  <ul className="grid list-disc gap-1 pl-5">
                    {product.benefits.map((benefit) => (
                      <li key={benefit}>{benefit}</li>
                    ))}
                  </ul>
                </Section>
              )}
              {product.usage && (
                <Section title={t("usage")}>
                  <p>{product.usage}</p>
                </Section>
              )}
              {product.precautions && (
                <Section title={t("precautions")}>
                  <p>{product.precautions}</p>
                </Section>
              )}
              {product.ingredients && (
                <Section title={t("ingredients")}>
                  <p className="text-sm text-muted">{product.ingredients}</p>
                </Section>
              )}
            </div>
          </div>
        </aside>
      )}
    </dialog>
  );
}
