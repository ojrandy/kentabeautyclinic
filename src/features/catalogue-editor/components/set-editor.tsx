"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useFieldArray, useForm, useWatch, type Path } from "react-hook-form";
import { Button, IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import { formatXaf } from "@/lib/utils/money";
import {
  MAX_SET_ITEMS,
  setFormSchema,
  setProblems,
  type SetFormInput,
  type SetFormValues,
} from "../schemas";
import { saveSet } from "../server/actions";
import { itemsTotal } from "../stock";
import type { EditableSet, VariantOption } from "../types";
import { CatalogueFailure } from "./catalogue-failure";
import { PairField } from "./pair-field";
import { StatusPanel } from "./status-panel";
import { useCatalogueAction } from "./use-catalogue-action";
import { useErrorText } from "./use-error-text";
import { useHydrated } from "./use-hydrated";
import { useUnsavedGuard } from "./use-unsaved-guard";

function toForm(set: EditableSet | null): SetFormInput {
  return {
    nameEn: set?.nameEn ?? "",
    nameFr: set?.nameFr ?? "",
    descriptionEn: set?.descriptionEn ?? "",
    descriptionFr: set?.descriptionFr ?? "",
    price: set?.priceXaf == null ? "" : String(set.priceXaf),
    items: set?.items.length
      ? set.items.map((item) => ({
          variantId: item.variantId,
          quantity: String(item.quantity),
        }))
      : [{ variantId: "", quantity: "1" }],
  };
}

export function SetEditor({
  set,
  options,
}: {
  set: EditableSet | null;
  options: VariantOption[];
}) {
  const t = useTranslations("admin.catalogue");
  const locale = useLocale();
  const router = useRouter();
  const errorText = useErrorText();
  const form = useForm<SetFormInput, unknown, SetFormValues>({
    resolver: zodResolver(setFormSchema),
    defaultValues: toForm(set),
  });
  const { register, control, formState, setError, handleSubmit, getValues } =
    form;
  const items = useFieldArray({ control, name: "items", keyName: "key" });
  const watchedItems = useWatch({ control, name: "items" });
  const watchedPrice = useWatch({ control, name: "price" });
  const dirty = formState.isDirty;
  const hydrated = useHydrated();
  // Fields carry their saved values in the HTML, so they are never empty on
  // arrival, and the form stays disabled until React takes it over: typing
  // before then was merged with the values React filled in.
  const bind = (name: Path<SetFormInput>) => ({
    ...register(name),
    defaultValue: String(getValues(name) ?? ""),
  });
  useUnsavedGuard(dirty);
  const save = useCatalogueAction(saveSet);
  const byId = new Map(options.map((option) => [option.id, option]));
  const money = (amount: number) => formatXaf(amount, locale);

  const errorOf = (path: string) => {
    let node: unknown = formState.errors;
    for (const part of path.split(".")) {
      node = (node as Record<string, unknown> | undefined)?.[part];
    }
    return errorText((node as { message?: string } | undefined)?.message);
  };

  // The sum of the items at today's prices, shown beside the set's price.
  const chosen = (watchedItems ?? []).filter((item) => item.variantId);
  const sum = itemsTotal(
    chosen.map((item) => ({
      quantity: Number(item.quantity) || 0,
      priceXaf: byId.get(item.variantId)?.priceXaf ?? null,
    })),
  );
  const price = /^\d{1,8}$/.test(watchedPrice?.trim() ?? "")
    ? Number(watchedPrice)
    : null;
  const comparison =
    sum === null || price === null
      ? null
      : price === sum
        ? t("editor.matches")
        : price < sum
          ? t("editor.difference", { amount: money(sum - price) })
          : t("editor.differenceAbove", { amount: money(price - sum) });

  const submit = handleSubmit(() => {
    save.run(
      { id: set?.id, updatedAt: set?.updatedAt, values: getValues() },
      {
        success: t("editor.saved"),
        onFields: (fields) => {
          for (const [path, key] of Object.entries(fields)) {
            setError(path as Path<SetFormInput>, { message: key });
          }
        },
        onDone: ({ id }) => {
          form.reset(getValues());
          if (!set) router.replace(`/admin/products/sets/${id}`);
        },
      },
    );
  });

  const label = (option: VariantOption) => {
    const parts = [
      option.product[locale],
      option.size[locale],
      option.priceXaf === null
        ? t("editor.noPriceShort")
        : money(option.priceXaf),
    ];
    if (option.productStatus === "archived") parts.push(t("editor.archived"));
    return parts.join(" · ");
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-6 pb-24"
      data-set-editor
    >
      <fieldset disabled={!hydrated} className="contents">
        <div className="grid gap-2">
          <Link
            href="/admin/products?view=sets"
            className="flex w-fit items-center gap-2 rounded-control py-2 font-semibold text-leaf hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {t("editor.backSets")}
          </Link>
          <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
            {set ? set.nameEn : t("editor.newSetTitle")}
          </h1>
        </div>
        <CatalogueFailure message={save.message} />

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <aside className="grid gap-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
            {set && (
              <StatusPanel
                kind="set"
                id={set.id}
                name={set.nameEn}
                status={set.status}
                ordered={set.ordered}
                dirty={dirty}
                problems={setProblems({
                  nameFr: set.nameFr,
                  price: set.priceXaf,
                  itemCount: set.items.length,
                })}
              />
            )}
            <section
              className="grid gap-3 rounded-panel border border-line bg-white p-5"
              data-set-price
            >
              <Input
                label={t("editor.setPrice")}
                inputMode="numeric"
                autoComplete="off"
                optional
                error={errorOf("price")}
                {...bind("price")}
              />
              <p
                className="font-semibold tabular-nums"
                aria-live="polite"
                data-items-sum
              >
                {sum === null
                  ? t("editor.sumUnknown")
                  : t("editor.sum", { total: money(sum) })}
              </p>
              {comparison && <p className="text-sm text-muted">{comparison}</p>}
            </section>
          </aside>
          <div className="grid gap-6 lg:col-start-1 lg:row-start-1">
            <section className="grid gap-6 rounded-panel border border-line bg-white p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold text-forest">
                {t("editor.text")}
              </h2>
              <PairField legend={t("editor.names")}>
                <Input
                  label={t("editor.nameEn")}
                  error={errorOf("nameEn")}
                  {...bind("nameEn")}
                />
                <Input
                  label={t("editor.nameFr")}
                  lang="fr"
                  error={errorOf("nameFr")}
                  {...bind("nameFr")}
                />
              </PairField>
              <PairField legend={t("editor.description")}>
                <Textarea
                  label={t("editor.descriptionEn")}
                  rows={4}
                  error={errorOf("descriptionEn")}
                  {...bind("descriptionEn")}
                />
                <Textarea
                  label={t("editor.descriptionFr")}
                  lang="fr"
                  rows={4}
                  error={errorOf("descriptionFr")}
                  {...bind("descriptionFr")}
                />
              </PairField>
            </section>

            <section
              className="grid gap-4 rounded-panel border border-line bg-white p-5 sm:p-6"
              data-set-items
            >
              <div className="grid gap-1">
                <h2 className="font-display text-xl font-semibold text-forest">
                  {t("editor.items")}
                </h2>
                <p className="text-sm text-muted">{t("editor.itemsHint")}</p>
              </div>
              <ol className="grid gap-3">
                {items.fields.map((field, index) => (
                  <li
                    key={field.key}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-control border border-line p-4 sm:grid-cols-[minmax(0,1fr)_7rem_auto]"
                  >
                    <Select
                      className="col-span-2 sm:col-span-1"
                      label={t("editor.item", { number: index + 1 })}
                      error={errorOf(`items.${index}.variantId`)}
                      {...bind(`items.${index}.variantId`)}
                    >
                      <option value="">{t("editor.chooseSize")}</option>
                      {options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {label(option)}
                        </option>
                      ))}
                    </Select>
                    <Input
                      label={t("editor.quantity")}
                      inputMode="numeric"
                      autoComplete="off"
                      error={errorOf(`items.${index}.quantity`)}
                      {...bind(`items.${index}.quantity`)}
                    />
                    <IconButton
                      label={t("editor.removeItem", { number: index + 1 })}
                      icon={<Trash2 aria-hidden className="size-5" />}
                      onClick={() => items.remove(index)}
                    />
                  </li>
                ))}
              </ol>
              {items.fields.length < MAX_SET_ITEMS && (
                <Button
                  variant="secondary"
                  className="w-fit"
                  onClick={() => items.append({ variantId: "", quantity: "1" })}
                >
                  <Plus aria-hidden className="size-5" />
                  {t("editor.addItem")}
                </Button>
              )}
            </section>
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur lg:left-64">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p
              className="text-sm font-semibold"
              role="status"
              data-dirty={dirty || undefined}
            >
              {dirty ? t("editor.unsaved") : t("editor.allSaved")}
            </p>
            <Button type="submit" loading={save.pending}>
              {t("editor.save")}
            </Button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
