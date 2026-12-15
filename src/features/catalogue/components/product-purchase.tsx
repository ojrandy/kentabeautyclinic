"use client";

import { MessageCircle, Minus, Plus, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { AddedNote } from "@/components/catalogue/added-note";
import { RadioCard, RadioCardGroup } from "@/components/ui/radio-card";
import type { Locale } from "@/i18n/routing";
import { arriveInCart, pagePhoto } from "@/lib/cart/arrival";
import { itemLine, lineKey, MAX_QUANTITY } from "@/lib/cart/lines";
import { useCart } from "@/lib/cart/store";
import { formatXaf } from "@/lib/utils/money";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";
import type { AddOutcome, CartItem } from "@/types/cart";
import type { CatalogueVariant } from "@/types/catalogue";

function Quantity({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const t = useTranslations("product");
  return (
    <fieldset className="grid">
      <legend className="mb-1.5 text-sm font-semibold">{t("quantity")}</legend>
      <div className="flex items-center rounded-control border border-edge bg-white">
        <IconButton
          label={t("decrease")}
          icon={<Minus aria-hidden className="size-5" />}
          disabled={value <= 1}
          onClick={() => onChange(Math.max(1, value - 1))}
        />
        <output
          aria-live="polite"
          className="w-8 text-center font-semibold tabular-nums"
        >
          {value}
        </output>
        <IconButton
          label={t("increase")}
          icon={<Plus aria-hidden className="size-5" />}
          disabled={value >= MAX_QUANTITY}
          onClick={() => onChange(Math.min(MAX_QUANTITY, value + 1))}
        />
      </div>
    </fieldset>
  );
}

/** Quantity and the add button, or why it cannot be bought today. */
export function BuyRow({
  item,
  unavailable,
  addLabel,
}: {
  /** Null when there is nothing to add. */
  item: CartItem | null;
  /** Shown in place of the button, with a WhatsApp link. */
  unavailable?: { title: string; text: string; whatsapp: string };
  addLabel?: string;
}) {
  const t = useTranslations("product");
  const addToCart = useCart((state) => state.add);
  const whatsappUrl = useWhatsappUrl();
  const [quantity, setQuantity] = useState(1);
  const [outcome, setOutcome] = useState<AddOutcome | null>(null);

  if (!item || unavailable) {
    return (
      <div
        data-unavailable
        role="status"
        className="grid gap-3 rounded-control bg-mint p-4"
      >
        {unavailable && (
          <>
            <p className="font-semibold text-forest">{unavailable.title}</p>
            <p>{unavailable.text}</p>
            <a
              href={whatsappUrl(unavailable.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: "secondary",
                className: "w-fit",
              })}
            >
              <MessageCircle aria-hidden className="size-5" />
              {t("askWhatsapp")}
            </a>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <Quantity value={quantity} onChange={setQuantity} />
        <Button
          className="min-w-48 flex-1"
          onClick={(event) => {
            const result = addToCart(item, quantity);
            setOutcome(result);
            if (result.status === "added") {
              arriveInCart(
                { key: lineKey(itemLine(item)), quantity: result.quantity },
                event.currentTarget,
                pagePhoto(),
              );
            }
          }}
        >
          <ShoppingBag aria-hidden className="size-5" />
          {addLabel ?? t("addToCart")}
        </Button>
      </div>
      <AddedNote outcome={outcome} />
    </div>
  );
}

/**
 * Sizes, price and the add button on the product page. Every size is listed,
 * with the ones that cannot be bought today marked and disabled.
 */
export function ProductPurchase({
  slug,
  name,
  variants,
  locale,
}: {
  slug: string;
  name: string;
  variants: CatalogueVariant[];
  locale: Locale;
}) {
  const t = useTranslations("product");
  const [selectedId, setSelectedId] = useState(
    () =>
      (variants.find((v) => v.priceXaf !== null && v.inStock) ?? variants[0])
        ?.id,
  );
  const selected = variants.find((v) => v.id === selectedId);
  if (!selected) return null;

  const size = selected.size[locale];
  const whatsapp = t("whatsappMessage", { name, size });
  const unavailable =
    selected.priceXaf === null
      ? { title: t("unpriced"), text: t("unpricedText"), whatsapp }
      : !selected.inStock
        ? { title: t("backSoon"), text: t("backSoonText"), whatsapp }
        : undefined;

  return (
    <div className="grid gap-5">
      <p className="text-3xl font-semibold text-forest tabular-nums">
        <span className="sr-only">{t("price")}: </span>
        {selected.priceXaf === null
          ? t("unpriced")
          : formatXaf(selected.priceXaf, locale)}
      </p>

      {variants.length > 1 ? (
        <RadioCardGroup legend={t("chooseSize")} className="sm:grid-cols-2">
          {variants.map((variant) => (
            <RadioCard
              key={variant.id}
              name={`size-${slug}`}
              value={variant.id}
              checked={variant.id === selectedId}
              onChange={() => setSelectedId(variant.id)}
              label={variant.size[locale]}
              aside={
                variant.priceXaf === null
                  ? undefined
                  : formatXaf(variant.priceXaf, locale)
              }
              description={
                variant.priceXaf === null ? (
                  t("unpriced")
                ) : !variant.inStock ? (
                  <Badge tone="warning">{t("backSoon")}</Badge>
                ) : undefined
              }
            />
          ))}
        </RadioCardGroup>
      ) : (
        <p>
          <span className="font-semibold">{t("sizeLead")} </span>
          {size}
        </p>
      )}

      <BuyRow
        key={selected.id}
        unavailable={unavailable}
        item={
          selected.priceXaf === null
            ? null
            : {
                kind: "variant",
                variantId: selected.id,
                slug,
                name,
                size,
                priceXaf: selected.priceXaf,
              }
        }
      />
    </div>
  );
}
