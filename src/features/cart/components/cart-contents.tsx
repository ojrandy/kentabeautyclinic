"use client";

import { CircleAlert, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { leaveCart } from "@/lib/cart/arrival";
import { lineKey, MAX_QUANTITY } from "@/lib/cart/lines";
import { useCart } from "@/lib/cart/store";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import type { CartArrival, CartLine, CartLineInfo } from "@/types/cart";
import { currentPrices, type CartView } from "../use-cart-view";

type Props = {
  view: CartView;
  /** Called when a link leaves for another page, to close the drawer. */
  onNavigate?: () => void;
};

const lineName = (info: CartLineInfo | undefined, locale: Locale) =>
  info && info.status !== "gone" ? info.name[locale] : undefined;

/** Notices, the lines and undo. Shared by the drawer and the cart page. */
export function CartLines({
  view,
  onNavigate,
  arrival,
}: Props & {
  /** The item just added, which the drawer shows arriving. */
  arrival?: CartArrival | null;
}) {
  const t = useTranslations("cart");
  const locale = useLocale() as Locale;
  const lastRemoved = useCart((state) => state.lastRemoved);
  const undo = useCart((state) => state.undo);
  const notePrices = useCart((state) => state.notePrices);
  const { lines, loaded, info, status, summary, retry } = view;
  const emptied = useJustEmptied(lines.length);

  if (!loaded) {
    return (
      <div aria-busy className="grid gap-4">
        <span className="sr-only">{t("loading")}</span>
        <LineSkeleton />
        <LineSkeleton />
      </div>
    );
  }

  const removedName = lastRemoved
    ? (lineName(info.get(lineKey(lastRemoved.line)), locale) ?? t("gone"))
    : null;
  const undoRow = lastRemoved && (
    <li
      key="undo"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-control bg-mint px-4 py-3"
    >
      <p>{t("removed", { name: removedName ?? "" })}</p>
      <Button variant="secondary" size="sm" onClick={undo}>
        {t("undo")}
      </Button>
    </li>
  );

  if (lines.length === 0) {
    return (
      <div
        data-cart-emptied={emptied || undefined}
        className={cn("grid gap-4", emptied && "cart-emptied")}
      >
        {undoRow && <ul>{undoRow}</ul>}
        <EmptyState
          icon={<ShoppingBag />}
          title={t("emptyTitle")}
          description={t("emptyText")}
          action={
            <Link
              href="/shop"
              onClick={onNavigate}
              className={buttonVariants()}
            >
              {t("browseShop")}
            </Link>
          }
        />
      </div>
    );
  }

  const rows: ReactNode[] = lines.map((line) => (
    <CartLineRow
      key={lineKey(line)}
      line={line}
      info={info.get(lineKey(line))}
      locale={locale}
      onNavigate={onNavigate}
      arrival={arrival?.key === lineKey(line) ? arrival : undefined}
    />
  ));
  if (lastRemoved) {
    rows.splice(Math.min(lastRemoved.index, rows.length), 0, undoRow);
  }

  return (
    <div className="grid gap-4">
      {status === "error" && (
        <div
          role="alert"
          className="grid gap-2 rounded-control bg-danger-soft p-4 text-danger"
        >
          <p className="font-semibold">{t("errorTitle")}</p>
          <p>{t("errorText")}</p>
          <Button
            variant="secondary"
            size="sm"
            className="w-fit"
            onClick={retry}
          >
            {t("retry")}
          </Button>
        </div>
      )}
      {summary.priceChanged > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-warning-soft p-4 text-warning"
        >
          <p className="flex-1 basis-56 font-semibold">
            {t("priceChanged", { count: summary.priceChanged })}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => notePrices(currentPrices(info))}
          >
            {t("priceChangedOk")}
          </Button>
        </div>
      )}
      {summary.unavailable > 0 && (
        <p
          role="status"
          className="flex gap-2 rounded-control bg-warning-soft p-4 font-semibold text-warning"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          {t("unavailable", { count: summary.unavailable })}
        </p>
      )}
      <ul className="grid gap-3" aria-busy={status === "loading" || undefined}>
        {rows}
      </ul>
    </div>
  );
}

/**
 * True once the cart goes from items to none while it is on screen, until
 * something is added again. A cart that opens empty stays still.
 */
function useJustEmptied(count: number) {
  const [previous, setPrevious] = useState(count);
  const [emptied, setEmptied] = useState(false);
  if (count !== previous) {
    setPrevious(count);
    setEmptied(previous > 0 && count === 0);
  }
  return emptied;
}

function LineSkeleton() {
  return (
    <div className="flex gap-3">
      <Skeleton className="h-20 w-16 shrink-0 rounded-control" />
      <LineSkeletonText />
    </div>
  );
}

function LineSkeletonText() {
  return (
    <div className="grid flex-1 content-start gap-2 py-1">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-9 w-28" />
    </div>
  );
}

/**
 * The photo that a shop add travels into. `arriveInCart` names it for the
 * view transition. It keeps the page's copy of the photo while the drawer is
 * open, so nothing swaps in once the line's details arrive.
 */
function ArrivalPhoto({
  arrival,
  dimmed = false,
}: {
  arrival: CartArrival & { photo: string };
  dimmed?: boolean;
}) {
  return (
    <div
      data-arrival-thumb
      data-line-photo
      className={cn(
        "relative h-20 w-16 shrink-0 overflow-hidden rounded-control bg-mint",
        dimmed && "opacity-60",
      )}
    >
      <Image
        src={arrival.photo}
        alt=""
        fill
        unoptimized
        loading="eager"
        className="object-cover"
      />
    </div>
  );
}

/** A soft wash over the line just added, fading once the photo lands. */
function ArrivalWash({ arrival }: { arrival: CartArrival }) {
  return (
    <span
      key={arrival.id}
      aria-hidden
      className="pointer-events-none absolute -inset-x-2 -top-2 bottom-1 animate-[cart-arrival-wash_1200ms_var(--ease-exit)_500ms_both] rounded-control bg-leaf/10"
    />
  );
}

const withPhoto = (
  arrival: CartArrival | undefined,
): (CartArrival & { photo: string }) | undefined =>
  arrival?.photo ? { ...arrival, photo: arrival.photo } : undefined;

function CartLineRow({
  line,
  info,
  locale,
  onNavigate,
  arrival,
}: {
  line: CartLine;
  info: CartLineInfo | undefined;
  locale: Locale;
  onNavigate?: () => void;
  arrival?: CartArrival;
}) {
  const t = useTranslations("cart");
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);
  const key = lineKey(line);
  const arriving = withPhoto(arrival);

  if (!info && arriving) {
    // The same shape as a loaded line below, so React keeps the photo's
    // element when the details arrive mid-flight. A view transition whose
    // landing element is replaced stops at once.
    return (
      <li className="relative flex gap-3 border-b border-line pb-3 last:border-b-0">
        <ArrivalWash arrival={arriving} />
        <ArrivalPhoto arrival={arriving} />
        <LineSkeletonText />
      </li>
    );
  }

  if (!info) {
    return (
      <li>
        <LineSkeleton />
      </li>
    );
  }

  const known = info.status !== "gone";
  const name = known ? info.name[locale] : t("gone");
  const buyable =
    known && info.status === "available" && info.priceXaf !== null;
  const price = known ? info.priceXaf : null;
  const changed =
    buyable &&
    line.seenPriceXaf !== undefined &&
    line.seenPriceXaf !== info.priceXaf;

  const removeButton = (
    <IconButton
      label={t("remove", { name })}
      icon={<Trash2 aria-hidden className="size-5" />}
      onClick={(event) =>
        leaveCart(
          known ? { kind: info.kind, slug: info.slug } : null,
          event.currentTarget,
          () => remove(key),
        )
      }
      className="-mr-2"
    />
  );

  return (
    <li
      data-cart-line={key}
      data-status={info.status}
      className="relative flex gap-3 border-b border-line pb-3 last:border-b-0"
    >
      {arrival && <ArrivalWash arrival={arrival} />}
      {arriving ? (
        <ArrivalPhoto arrival={arriving} dimmed={!buyable} />
      ) : (
        <div
          // A real photo only: the placeholder never travels.
          data-line-photo={known && info.image ? "" : undefined}
          className={cn(
            "relative h-20 w-16 shrink-0 overflow-hidden rounded-control bg-mint",
            !buyable && "opacity-60",
          )}
        >
          {known && info.image ? (
            <Image
              src={info.image.url}
              alt=""
              fill
              sizes="64px"
              className="object-cover"
            />
          ) : (
            <Image
              src="/images/logo/symbol.svg"
              alt=""
              width={28}
              height={29}
              className="absolute inset-0 m-auto opacity-60"
            />
          )}
        </div>
      )}

      <div className="relative grid min-w-0 flex-1 gap-1">
        <div className="flex items-start gap-2">
          <div className="grid min-w-0 flex-1 gap-0.5">
            {known ? (
              <Link
                href={
                  info.kind === "set"
                    ? `/shop/sets/${info.slug}`
                    : `/shop/${info.slug}`
                }
                onClick={onNavigate}
                className="font-semibold text-balance underline-offset-2 hover:underline"
              >
                {name}
              </Link>
            ) : (
              <p className="font-semibold">{name}</p>
            )}
            {known && (
              <p className="text-sm text-muted">
                {info.size ? info.size[locale] : t("set")}
              </p>
            )}
          </div>
          {removeButton}
        </div>

        {buyable ? (
          <>
            <p className="text-sm tabular-nums">
              {line.quantity > 1 &&
                t("each", { price: formatXaf(price!, locale) })}
              {changed && (
                <span className="ml-2 font-semibold text-warning">
                  {t("was", { price: formatXaf(line.seenPriceXaf!, locale) })}
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <QuantityStepper
                name={name}
                value={line.quantity}
                onChange={(value) => setQuantity(key, value)}
              />
              <p className="font-semibold text-forest tabular-nums">
                {formatXaf(price! * line.quantity, locale)}
              </p>
            </div>
          </>
        ) : (
          <div className="grid gap-1">
            <Badge tone={known ? "warning" : "danger"}>
              {info.status === "sold_out"
                ? t("soldOut")
                : info.status === "unpriced"
                  ? t("unpriced")
                  : t("goneBadge")}
            </Badge>
            <p className="text-sm text-muted">
              {info.status === "sold_out"
                ? t("soldOutText")
                : info.status === "unpriced"
                  ? t("unpricedText")
                  : t("goneText")}
            </p>
          </div>
        )}
      </div>
    </li>
  );
}

function QuantityStepper({
  name,
  value,
  onChange,
}: {
  name: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const t = useTranslations("cart");
  return (
    <div className="grid gap-1">
      <div
        role="group"
        aria-label={t("quantityOf", { name })}
        className="flex w-fit items-center rounded-control border border-edge bg-white"
      >
        <IconButton
          label={t("decrease", { name })}
          icon={<Minus aria-hidden className="size-5" />}
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
        />
        <output
          aria-live="polite"
          className="w-8 text-center font-semibold tabular-nums"
        >
          {value}
        </output>
        <IconButton
          label={t("increase", { name })}
          icon={<Plus aria-hidden className="size-5" />}
          disabled={value >= MAX_QUANTITY}
          onClick={() => onChange(value + 1)}
        />
      </div>
      {value >= MAX_QUANTITY && (
        <p className="text-sm text-muted">
          {t("maxQuantity", { max: MAX_QUANTITY })}
        </p>
      )}
    </div>
  );
}

/** Subtotal and the way on. Checkout waits until every line can be bought. */
export function CartTotals({
  view,
  onNavigate,
  showCartLink = false,
}: Props & { showCartLink?: boolean }) {
  const t = useTranslations("cart");
  const locale = useLocale() as Locale;
  const { lines, status, summary } = view;
  if (lines.length === 0) return null;
  const ready =
    status === "ready" && summary.unavailable === 0 && summary.count > 0;

  return (
    <div className="grid w-full gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-lg font-semibold">{t("subtotal")}</p>
        <p
          data-cart-subtotal={
            status === "ready" ? summary.subtotalXaf : undefined
          }
          className="text-xl font-semibold text-forest tabular-nums"
        >
          {status === "ready" ? (
            formatXaf(summary.subtotalXaf, locale)
          ) : (
            <Skeleton className="h-7 w-32" />
          )}
        </p>
      </div>
      <p className="text-sm text-muted">{t("deliveryNote")}</p>
      {ready ? (
        <Link
          href="/checkout"
          onClick={onNavigate}
          className={buttonVariants({ size: "lg" })}
        >
          {t("checkout")}
        </Link>
      ) : (
        <Button size="lg" disabled>
          {t("checkout")}
        </Button>
      )}
      {showCartLink && (
        <Link
          href="/cart"
          onClick={onNavigate}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          {t("fullCart")}
        </Link>
      )}
    </div>
  );
}
