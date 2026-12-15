"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPhone } from "@/lib/utils/phone";
import {
  ANNOUNCEMENT_MAX,
  clinicSchema,
  fieldErrors,
  MAX_WHATSAPP,
} from "../schemas";
import { saveClinicDetails } from "../server/actions";
import type { ClinicRow } from "../server/queries";
import { FormFailure } from "./form-failure";
import { useFieldError, useSettingsAction } from "./use-settings-action";

type NumberRow = { key: number; value: string };

export function ClinicForm({ clinic }: { clinic: ClinicRow }) {
  const t = useTranslations("admin.settings.clinic");
  const [numbers, setNumbers] = useState<NumberRow[]>(() =>
    (clinic.whatsapp.length ? clinic.whatsapp : [""]).map((value, key) => ({
      key,
      value: value ? formatPhone(value) : "",
    })),
  );
  const [nextKey, setNextKey] = useState(numbers.length);
  const [announcementEn, setAnnouncementEn] = useState(clinic.announcementEn);
  const [announcementFr, setAnnouncementFr] = useState(clinic.announcementFr);
  const [fields, setFields] = useState<Record<string, string>>({});
  const save = useSettingsAction(saveClinicDetails);
  const errorOf = useFieldError(fields);
  const whatsappId = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      orderEmail: String(form.get("orderEmail") ?? ""),
      whatsapp: numbers.map((row) => row.value),
      announcementEn,
      announcementFr,
    };
    const checked = clinicSchema.safeParse(values);
    if (!checked.success) {
      setFields(fieldErrors(checked.error));
      return;
    }
    setFields({});
    save.run(
      { updatedAt: clinic.updatedAt, values },
      { success: t("saved"), onFields: setFields },
    );
  }

  const counter = (text: string) =>
    t("count", { count: text.trim().length, max: ANNOUNCEMENT_MAX });

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid max-w-3xl gap-8"
      data-clinic-form
    >
      <FormFailure message={save.message} />
      <Input
        name="orderEmail"
        type="email"
        label={t("orderEmail")}
        hint={t("orderEmailHint")}
        autoComplete="off"
        optional
        defaultValue={clinic.orderEmail}
        error={errorOf("orderEmail")}
      />

      <fieldset className="grid gap-3" aria-describedby={`${whatsappId}-hint`}>
        <legend className="mb-1 font-semibold">{t("whatsapp")}</legend>
        <p id={`${whatsappId}-hint`} className="-mt-1 text-sm text-muted">
          {t("whatsappHint")}
        </p>
        <ol className="grid gap-3">
          {numbers.map((row, index) => (
            <li key={row.key} className="flex items-start gap-2">
              <Input
                label={
                  <span className="flex flex-wrap items-center gap-2">
                    {t("numberLabel", { n: index + 1 })}
                    {index === 0 && <Badge tone="brand">{t("main")}</Badge>}
                  </span>
                }
                inputMode="tel"
                autoComplete="off"
                className="min-w-0 flex-1 sm:max-w-sm"
                value={row.value}
                error={errorOf(`whatsapp.${index}`)}
                onChange={(event) => {
                  const value = event.target.value;
                  setNumbers((rows) =>
                    rows.map((each) =>
                      each.key === row.key ? { ...each, value } : each,
                    ),
                  );
                }}
              />
              {numbers.length > 1 && (
                <IconButton
                  label={t("removeNumber", { n: index + 1 })}
                  icon={<Trash2 aria-hidden className="size-5" />}
                  className="mt-7"
                  onClick={() =>
                    setNumbers((rows) =>
                      rows.filter((each) => each.key !== row.key),
                    )
                  }
                />
              )}
            </li>
          ))}
        </ol>
        {numbers.length < MAX_WHATSAPP && (
          <Button
            variant="secondary"
            size="sm"
            className="w-fit"
            onClick={() => {
              setNumbers((rows) => [...rows, { key: nextKey, value: "" }]);
              setNextKey((key) => key + 1);
            }}
          >
            <Plus aria-hidden className="size-4" />
            {t("addNumber")}
          </Button>
        )}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-1 font-semibold">{t("announcement")}</legend>
        <p className="-mt-1 text-sm text-muted">{t("announcementHint")}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Textarea
            name="announcementEn"
            label={t("announcementEn")}
            rows={2}
            optional
            value={announcementEn}
            onChange={(event) => setAnnouncementEn(event.target.value)}
            hint={counter(announcementEn)}
            error={errorOf("announcementEn")}
          />
          <Textarea
            name="announcementFr"
            label={t("announcementFr")}
            lang="fr"
            rows={2}
            optional
            value={announcementFr}
            onChange={(event) => setAnnouncementFr(event.target.value)}
            hint={counter(announcementFr)}
            error={errorOf("announcementFr")}
          />
        </div>
      </fieldset>

      <Button type="submit" className="w-fit" loading={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}
