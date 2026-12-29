"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm, type Path } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SERVICE_CATEGORIES } from "@/config/services";
import { Link, useRouter } from "@/i18n/navigation";
import {
  serviceFormSchema,
  serviceProblems,
  type ServiceFormInput,
  type ServiceFormValues,
} from "../schemas";
import { saveService } from "../server/actions";
import type { EditableService } from "../types";
import { CatalogueFailure } from "./catalogue-failure";
import { PairField } from "./pair-field";
import { ServicePhoto } from "./service-photo";
import { StatusPanel } from "./status-panel";
import { useCatalogueAction } from "./use-catalogue-action";
import { useErrorText } from "./use-error-text";
import { useHydrated } from "./use-hydrated";
import { useUnsavedGuard } from "./use-unsaved-guard";

function toForm(service: EditableService | null): ServiceFormInput {
  return {
    category: service?.category ?? "",
    nameEn: service?.nameEn ?? "",
    nameFr: service?.nameFr ?? "",
    descriptionEn: service?.descriptionEn ?? "",
    descriptionFr: service?.descriptionFr ?? "",
    price: service?.priceXaf == null ? "" : String(service.priceXaf),
    priceFrom: service?.priceFrom ?? false,
    duration:
      service?.durationMinutes == null ? "" : String(service.durationMinutes),
  };
}

export function ServiceEditor({
  service,
}: {
  service: EditableService | null;
}) {
  const t = useTranslations("admin.services");
  const words = useTranslations("admin.catalogue.editor");
  const categories = useTranslations("services.categories");
  const router = useRouter();
  const errorText = useErrorText();
  const form = useForm<ServiceFormInput, unknown, ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: toForm(service),
  });
  const { register, formState, setError, handleSubmit, getValues } = form;
  const dirty = formState.isDirty;
  const hydrated = useHydrated();
  // Fields carry their saved values in the HTML and stay disabled until React
  // takes the form over, as in the product editor.
  const bind = (name: Path<ServiceFormInput>) => ({
    ...register(name),
    defaultValue: String(getValues(name) ?? ""),
  });
  const check = (name: Path<ServiceFormInput>) => ({
    ...register(name),
    defaultChecked: Boolean(getValues(name)),
  });
  useUnsavedGuard(dirty);
  const save = useCatalogueAction(saveService);
  const errorOf = (name: keyof ServiceFormInput) =>
    errorText(formState.errors[name]?.message);

  const submit = handleSubmit(() => {
    save.run(
      { id: service?.id, updatedAt: service?.updatedAt, values: getValues() },
      {
        success: words("saved"),
        onFields: (fields) => {
          for (const [path, key] of Object.entries(fields)) {
            setError(path as Path<ServiceFormInput>, { message: key });
          }
        },
        onDone: ({ id }) => {
          form.reset(getValues());
          if (!service) router.replace(`/admin/services/${id}`);
        },
      },
    );
  });

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-6 pb-24"
      data-service-editor
    >
      <fieldset disabled={!hydrated} className="contents">
        <div className="grid gap-2">
          <Link
            href="/admin/services"
            className="flex w-fit items-center gap-2 rounded-control py-2 font-semibold text-leaf hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {t("editor.back")}
          </Link>
          <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
            {service ? service.nameEn : t("editor.newTitle")}
          </h1>
        </div>
        <CatalogueFailure message={save.message} />

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <aside className="grid gap-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
            {service ? (
              <>
                <StatusPanel
                  kind="service"
                  id={service.id}
                  name={service.nameEn}
                  status={service.status}
                  ordered={false}
                  dirty={dirty}
                  problems={serviceProblems({ nameFr: service.nameFr })}
                />
                <ServicePhoto
                  serviceId={service.id}
                  photo={service.photo}
                  dirty={dirty}
                />
              </>
            ) : (
              <p className="rounded-panel border border-line bg-white p-5 text-sm text-muted">
                {t("editor.photoAfterSave")}
              </p>
            )}
          </aside>
          <div className="grid gap-6 lg:col-start-1 lg:row-start-1">
            <section className="grid gap-6 rounded-panel border border-line bg-white p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold text-forest">
                {words("text")}
              </h2>
              <Select
                label={t("editor.category")}
                error={errorOf("category")}
                {...bind("category")}
              >
                <option value="">{t("editor.chooseCategory")}</option>
                {SERVICE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {categories(category)}
                  </option>
                ))}
              </Select>
              <PairField legend={words("names")}>
                <Input
                  label={words("nameEn")}
                  error={errorOf("nameEn")}
                  {...bind("nameEn")}
                />
                <Input
                  label={words("nameFr")}
                  lang="fr"
                  optional
                  error={errorOf("nameFr")}
                  {...bind("nameFr")}
                />
              </PairField>
              <PairField
                legend={words("description")}
                hint={t("editor.claims")}
              >
                <Textarea
                  label={words("descriptionEn")}
                  rows={4}
                  optional
                  error={errorOf("descriptionEn")}
                  {...bind("descriptionEn")}
                />
                <Textarea
                  label={words("descriptionFr")}
                  lang="fr"
                  rows={4}
                  optional
                  error={errorOf("descriptionFr")}
                  {...bind("descriptionFr")}
                />
              </PairField>
            </section>

            <section className="grid gap-4 rounded-panel border border-line bg-white p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold text-forest">
                {t("editor.details")}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  label={t("editor.price")}
                  hint={t("editor.priceHint")}
                  inputMode="numeric"
                  autoComplete="off"
                  optional
                  error={errorOf("price")}
                  {...bind("price")}
                />
                <Input
                  label={t("editor.duration")}
                  hint={t("editor.durationHint")}
                  inputMode="numeric"
                  autoComplete="off"
                  optional
                  error={errorOf("duration")}
                  {...bind("duration")}
                />
              </div>
              <Checkbox
                label={t("editor.priceFrom")}
                hint={t("editor.priceFromHint")}
                error={errorOf("priceFrom")}
                {...check("priceFrom")}
              />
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
              {dirty ? words("unsaved") : words("allSaved")}
            </p>
            <Button type="submit" loading={save.pending}>
              {words("save")}
            </Button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
