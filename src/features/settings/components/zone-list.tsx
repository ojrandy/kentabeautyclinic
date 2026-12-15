"use client";

import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RadioCard, RadioCardGroup } from "@/components/ui/radio-card";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import { fieldErrors, zoneSchema } from "../schemas";
import { orderDeliveryZones, saveDeliveryZone } from "../server/actions";
import type { ZoneRow } from "../server/queries";
import { FormFailure } from "./form-failure";
import { useFieldError, useSettingsAction } from "./use-settings-action";

export function ZoneList({ zones }: { zones: ZoneRow[] }) {
  const t = useTranslations("admin.settings.delivery");
  const locale = useLocale() as Locale;
  // The zone being edited, "new" for one being added, or nothing.
  const [editing, setEditing] = useState<string | null>(null);
  const move = useSettingsAction(orderDeliveryZones);

  function swap(index: number, offset: -1 | 1) {
    const ids = zones.map((zone) => zone.id);
    const other = index + offset;
    [ids[index], ids[other]] = [ids[other]!, ids[index]!];
    move.run({ ids }, { success: t("moved") });
  }

  return (
    <div className="grid gap-4">
      <FormFailure message={move.message} />
      {zones.length === 0 && editing !== "new" && <p>{t("empty")}</p>}
      <ol aria-label={t("listLabel")} className="grid gap-3">
        {zones.map((zone, index) => {
          const name = zone[locale === "fr" ? "nameFr" : "nameEn"];
          return (
            <li
              // By id only: a refresh, such as a move's, must not reset a
              // form that is open. A save still sends the newest version.
              key={zone.id}
              data-zone={zone.nameEn}
              className="rounded-panel border border-line bg-white p-4 sm:p-5"
            >
              {editing === zone.id ? (
                <ZoneForm zone={zone} onClose={() => setEditing(null)} />
              ) : (
                <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                  <div className="grid min-w-0 flex-1 basis-60 gap-2">
                    <p className="font-display text-lg font-semibold text-forest">
                      {zone.nameEn}
                      <span className="font-sans text-base font-normal text-muted">
                        {" · "}
                        {zone.nameFr}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={zone.active ? "success" : "warning"}>
                        {zone.active ? t("on") : t("off")}
                      </Badge>
                      <Badge>
                        {zone.feeXaf === null
                          ? t("quoted")
                          : formatXaf(zone.feeXaf, locale)}
                      </Badge>
                      <Badge>{zone.codAllowed ? t("codYes") : t("codNo")}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <IconButton
                      label={t("moveUp", { zone: name })}
                      icon={<ArrowUp aria-hidden className="size-5" />}
                      disabled={index === 0}
                      loading={move.pending}
                      onClick={() => swap(index, -1)}
                    />
                    <IconButton
                      label={t("moveDown", { zone: name })}
                      icon={<ArrowDown aria-hidden className="size-5" />}
                      disabled={index === zones.length - 1}
                      loading={move.pending}
                      onClick={() => swap(index, 1)}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={t("editLabel", { zone: name })}
                      onClick={() => setEditing(zone.id)}
                    >
                      {t("edit")}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {editing === "new" ? (
        <div className="rounded-panel border border-leaf bg-white p-4 sm:p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-forest">
            {t("newZone")}
          </h2>
          <ZoneForm zone={null} onClose={() => setEditing(null)} />
        </div>
      ) : (
        <Button
          variant="secondary"
          className="w-fit"
          onClick={() => setEditing("new")}
        >
          <Plus aria-hidden className="size-5" />
          {t("add")}
        </Button>
      )}
    </div>
  );
}

function ZoneForm({
  zone,
  onClose,
}: {
  zone: ZoneRow | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin.settings.delivery");
  const [mode, setMode] = useState(zone?.mode ?? "fixed");
  const [fields, setFields] = useState<Record<string, string>>({});
  const save = useSettingsAction(saveDeliveryZone);
  const errorOf = useFieldError(fields);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      nameEn: String(form.get("nameEn") ?? ""),
      nameFr: String(form.get("nameFr") ?? ""),
      mode,
      fee: String(form.get("fee") ?? ""),
      codAllowed: form.get("codAllowed") === "on",
      active: form.get("active") === "on",
    };
    const checked = zoneSchema.safeParse(values);
    if (!checked.success) {
      setFields(fieldErrors(checked.error));
      return;
    }
    setFields({});
    save.run(
      { id: zone?.id, updatedAt: zone?.updatedAt, values },
      {
        success: t("saved", { zone: checked.data.nameEn }),
        onFields: setFields,
        onDone: onClose,
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5" data-zone-form>
      <FormFailure message={save.message} />
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-semibold">{t("names")}</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            name="nameEn"
            label={t("nameEn")}
            defaultValue={zone?.nameEn ?? ""}
            error={errorOf("nameEn")}
          />
          <Input
            name="nameFr"
            label={t("nameFr")}
            lang="fr"
            defaultValue={zone?.nameFr ?? ""}
            error={errorOf("nameFr")}
          />
        </div>
      </fieldset>
      <RadioCardGroup legend={t("mode")} className="md:grid-cols-2">
        <RadioCard
          name="mode"
          value="fixed"
          label={t("fixed")}
          description={t("fixedText")}
          checked={mode === "fixed"}
          onChange={() => setMode("fixed")}
        />
        <RadioCard
          name="mode"
          value="quote"
          label={t("quote")}
          description={t("quoteText")}
          checked={mode === "quote"}
          onChange={() => setMode("quote")}
        />
      </RadioCardGroup>
      {mode === "fixed" && (
        <div className="grid gap-1">
          <Input
            name="fee"
            label={t("fee")}
            hint={t("feeHint")}
            inputMode="numeric"
            autoComplete="off"
            className="max-w-md"
            defaultValue={zone?.feeXaf === null || !zone ? "" : String(zone.feeXaf)}
            error={errorOf("fee")}
          />
          <Checkbox
            name="codAllowed"
            label={t("cod")}
            hint={t("codHint")}
            defaultChecked={zone?.codAllowed ?? false}
          />
        </div>
      )}
      <Checkbox
        name="active"
        label={t("active")}
        defaultChecked={zone?.active ?? true}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={save.pending}>
          {t("save")}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
