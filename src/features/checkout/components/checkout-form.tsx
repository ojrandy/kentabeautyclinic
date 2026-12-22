"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, MessageCircle, ShoppingBag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { RadioCard, RadioCardGroup } from "@/components/ui/radio-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useCartView } from "@/features/cart/use-cart-view";
import { Link, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { lineKey } from "@/lib/cart/lines";
import { useCart } from "@/lib/cart/store";
import { formatXaf } from "@/lib/utils/money";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";
import type { DeliveryZone } from "@/types/catalogue";
import {
  checkoutSchema,
  paymentMethodsFor,
  type CheckoutValues,
  type MobileMoney,
} from "../schemas";
import { createOrder, type CreateOrderCode } from "../server/actions";
import { clearDraft, readDraft, saveDraft } from "../draft";

type Failure = CreateOrderCode | "network";

const EMPTY: CheckoutValues = {
  name: "",
  phone: "",
  email: "",
  zoneId: "",
  address: "",
  note: "",
  paymentMethod: undefined as unknown as CheckoutValues["paymentMethod"],
};

const ERROR_KEYS = new Set([
  "required",
  "tooLong",
  "phone",
  "email",
  "zone",
  "paymentMethod",
]);

/**
 * Checkout on one page: contact, delivery, payment and the summary. It sends
 * the cart's IDs and quantities only; the database sets every price.
 */
export function CheckoutForm({
  zones,
  activeMobileMoney,
}: {
  zones: DeliveryZone[];
  activeMobileMoney: MobileMoney[];
}) {
  const t = useTranslations("checkout");
  const whatsappUrl = useWhatsappUrl();
  const cartText = useTranslations("cart");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const view = useCartView(true);
  const clearCart = useCart((state) => state.clear);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [placed, setPlaced] = useState(false);
  // One key per order until it succeeds, so a double tap or a retry after a
  // lost reply finds the same order instead of making a second one.
  const idempotencyKey = useRef("");
  const honeypot = useRef<HTMLInputElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: EMPTY,
    mode: "onTouched",
  });
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = form;

  // What was typed survives a reload or a failed attempt in this tab.
  useEffect(() => {
    const draft = readDraft();
    idempotencyKey.current = draft?.idempotencyKey ?? crypto.randomUUID();
    if (draft) reset({ ...EMPTY, ...draft.values });
  }, [reset]);

  const values = useWatch({ control: form.control });
  useEffect(() => {
    if (!idempotencyKey.current || placed) return;
    saveDraft({ values: getValues(), idempotencyKey: idempotencyKey.current });
  }, [values, getValues, placed]);

  const zone = zones.find((item) => item.id === values.zoneId);
  const methods = paymentMethodsFor(zone, activeMobileMoney);

  function chooseZone(id: string) {
    const next = paymentMethodsFor(
      zones.find((item) => item.id === id),
      activeMobileMoney,
    );
    const current = getValues("paymentMethod");
    if (next.length === 1) {
      setValue("paymentMethod", next[0]!, { shouldValidate: true });
    } else if (current && !next.includes(current)) {
      setValue("paymentMethod", EMPTY.paymentMethod);
    }
  }

  const errorText = (key: string | undefined) =>
    key
      ? t(
          `errors.${ERROR_KEYS.has(key) ? key : "required"}` as "errors.required",
        )
      : undefined;

  async function onSubmit(checked: CheckoutValues) {
    setFailure(null);
    let result;
    try {
      result = await createOrder({
        ...checked,
        items: view.lines.map(({ kind, id, quantity }) => ({
          kind,
          id,
          quantity,
        })),
        idempotencyKey: idempotencyKey.current,
        locale,
        website: honeypot.current?.value ?? "",
      });
    } catch {
      result = { ok: false as const, code: "network" as const };
    }

    if (!result.ok) {
      for (const [field, key] of Object.entries(result.fieldErrors ?? {})) {
        if (field in EMPTY) {
          setError(field as keyof CheckoutValues, { message: key });
        }
      }
      if (result.code === "cod_not_allowed") {
        setValue("paymentMethod", EMPTY.paymentMethod);
      }
      setFailure(result.code);
      requestAnimationFrame(() => failureRef.current?.focus());
      return;
    }

    setPlaced(true);
    clearDraft();
    clearCart();
    router.replace(`/order/${result.data.token}`);
  }

  if (!view.loaded || placed) {
    return (
      // The form's own shape and about its height, so the footer starts below
      // the screen and does not jump when the form arrives.
      <div
        aria-busy
        className="grid items-start gap-8 lg:grid-cols-[1fr_24rem]"
      >
        <span className="sr-only">{t("loading")}</span>
        <div className="grid gap-8">
          <Skeleton className="h-80" />
          <Skeleton className="h-[30rem]" />
          <Skeleton className="h-40" />
        </div>
        <Skeleton className="hidden h-72 lg:block" />
      </div>
    );
  }

  if (view.lines.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag />}
        title={cartText("emptyTitle")}
        description={cartText("emptyText")}
        action={
          <Link href="/shop" className={buttonVariants()}>
            {cartText("browseShop")}
          </Link>
        }
      />
    );
  }

  const { summary, info, status } = view;
  const blocked = summary.unavailable > 0;
  const fee = zone?.mode === "fixed" ? zone.feeXaf : null;

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
      className="grid items-start gap-8 lg:grid-cols-[1fr_24rem]"
    >
      <div className="grid gap-8">
        <Section title={t("contact")}>
          <Input
            label={t("name")}
            autoComplete="name"
            error={errorText(errors.name?.message)}
            {...register("name")}
          />
          <Input
            label={t("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            hint={t("phoneHint")}
            error={errorText(errors.phone?.message)}
            {...register("phone")}
          />
          <Input
            label={t("email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            optional
            hint={t("emailHint")}
            error={errorText(errors.email?.message)}
            {...register("email")}
          />
        </Section>

        <Section title={t("delivery")}>
          <RadioCardGroup
            legend={t("zone")}
            error={errorText(errors.zoneId?.message)}
          >
            {zones.map((item) => (
              <RadioCard
                key={item.id}
                value={item.id}
                label={item.name[locale]}
                aside={
                  item.mode === "fixed" && item.feeXaf !== null
                    ? formatXaf(item.feeXaf, locale)
                    : undefined
                }
                description={item.mode === "quote" ? t("zoneQuote") : undefined}
                {...register("zoneId", {
                  onChange: (event) => chooseZone(event.target.value),
                })}
              />
            ))}
          </RadioCardGroup>
          <Textarea
            label={t("address")}
            autoComplete="street-address"
            rows={3}
            hint={t("addressHint")}
            error={errorText(errors.address?.message)}
            {...register("address")}
          />
          <Textarea
            label={t("note")}
            optional
            rows={2}
            error={errorText(errors.note?.message)}
            {...register("note")}
          />
        </Section>

        <Section title={t("payment")}>
          {!zone ? (
            <p className="text-muted">{t("chooseZoneFirst")}</p>
          ) : methods.length === 0 ? (
            <div className="grid gap-3 rounded-control bg-mint p-4">
              <p className="font-semibold text-forest">{t("noMethodsTitle")}</p>
              <p>{t("noMethodsText")}</p>
              <a
                href={whatsappUrl(
                  t("whatsappMessage", { zone: zone.name[locale] }),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "secondary",
                  className: "w-fit",
                })}
              >
                <MessageCircle aria-hidden className="size-5" />
                {t("whatsappOrder")}
              </a>
            </div>
          ) : (
            <RadioCardGroup
              legend={t("paymentLegend")}
              error={errorText(errors.paymentMethod?.message)}
            >
              {methods.map((method) => (
                <RadioCard
                  key={method}
                  value={method}
                  label={t(`methods.${method}`)}
                  description={t(`methodHints.${method}`)}
                  {...register("paymentMethod")}
                />
              ))}
            </RadioCardGroup>
          )}
        </Section>

        {/* People never see this field; bots fill it in. */}
        <div
          aria-hidden
          className="absolute -left-[9999px] h-px w-px overflow-hidden"
        >
          <label>
            {t("honeypot")}
            <input
              ref={honeypot}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </label>
        </div>
      </div>

      <aside className="grid gap-4 rounded-panel bg-white p-5 shadow-soft lg:sticky lg:top-28">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-forest">
            {t("summary")}
          </h2>
          <Link
            href="/cart"
            className="text-sm font-semibold text-leaf underline-offset-2 hover:underline"
          >
            {t("editCart")}
          </Link>
        </div>

        <ul
          className="grid gap-2"
          aria-busy={status === "loading" || undefined}
        >
          {view.lines.map((line) => {
            const item = info.get(lineKey(line));
            if (!item) {
              return (
                <li key={lineKey(line)}>
                  <Skeleton className="h-5 w-full" />
                </li>
              );
            }
            const known = item.status !== "gone";
            const buyable =
              known && item.status === "available" && item.priceXaf !== null;
            return (
              <li
                key={lineKey(line)}
                data-checkout-line
                className="flex justify-between gap-3 text-sm"
              >
                <span
                  className={buyable ? undefined : "text-muted line-through"}
                >
                  {line.quantity} ×{" "}
                  {known ? item.name[locale] : cartText("gone")}
                  {known && (
                    <span className="block text-muted">
                      {item.size ? item.size[locale] : cartText("set")}
                    </span>
                  )}
                </span>
                {buyable && (
                  <span className="font-semibold whitespace-nowrap tabular-nums">
                    {formatXaf(item.priceXaf! * line.quantity, locale)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {blocked && (
          <div
            role="status"
            className="grid gap-2 rounded-control bg-warning-soft p-4 text-warning"
          >
            <p className="font-semibold">{t("unavailable")}</p>
            <Link
              href="/cart"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "w-fit",
              })}
            >
              {t("reviewCart")}
            </Link>
          </div>
        )}

        <dl className="grid gap-2 border-t border-line pt-4 tabular-nums">
          <Row label={t("subtotal")}>
            {status === "ready" ? (
              formatXaf(summary.subtotalXaf, locale)
            ) : (
              <Skeleton className="h-5 w-24" />
            )}
          </Row>
          <Row label={t("deliveryFee")}>
            {!zone
              ? t("chooseZone")
              : fee !== null
                ? formatXaf(fee, locale)
                : t("toConfirm")}
          </Row>
          <Row label={t("total")} strong>
            {status === "ready" && fee !== null ? (
              <span data-checkout-total={summary.subtotalXaf + fee}>
                {formatXaf(summary.subtotalXaf + fee, locale)}
              </span>
            ) : (
              "—"
            )}
          </Row>
        </dl>
        {zone?.mode === "quote" && (
          <p className="text-sm text-muted">{t("quoteNote")}</p>
        )}

        {failure && (
          <div
            ref={failureRef}
            tabIndex={-1}
            role="alert"
            data-checkout-failure={failure}
            className="grid gap-1 rounded-control bg-danger-soft p-4 text-danger outline-none"
          >
            <p className="flex items-center gap-2 font-semibold">
              <CircleAlert aria-hidden className="size-5 shrink-0" />
              {t("failureTitle")}
            </p>
            <p>{t(`failures.${failure}`)}</p>
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          disabled={
            blocked ||
            status !== "ready" ||
            (zone !== undefined && methods.length === 0)
          }
        >
          {t("place")}
        </Button>
        <p className="text-sm text-muted">{t("privacy")}</p>
      </aside>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-5">
      <h2 className="font-display text-2xl font-semibold text-forest">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({
  label,
  strong = false,
  children,
}: {
  label: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        strong
          ? "flex justify-between gap-4 text-lg font-semibold text-forest"
          : "flex justify-between gap-4"
      }
    >
      <dt>{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
