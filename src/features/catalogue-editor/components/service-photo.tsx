"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { showToast } from "@/components/ui/toast";
import {
  removeServicePhoto,
  setServicePhoto,
  updateServicePhotoAlt,
} from "../server/actions";
import type { AdminImage } from "../types";
import { CatalogueFailure } from "./catalogue-failure";
import { stagePhoto } from "./stage-photo";
import { useCatalogueAction } from "./use-catalogue-action";

/**
 * A service's one photo: add or replace it, describe it, or remove it. Each
 * change saves the service's row, which reloads the editor, so it waits until
 * the form's own changes are saved, as status changes do.
 */
export function ServicePhoto({
  serviceId,
  photo,
  dirty,
}: {
  serviceId: string;
  photo: AdminImage | null;
  dirty: boolean;
}) {
  const t = useTranslations("admin.services.editor");
  const catalogue = useTranslations("admin.catalogue");
  const input = useRef<HTMLInputElement>(null);
  const [uploading, startUpload] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const [altEn, setAltEn] = useState(photo?.alt.en ?? "");
  const [altFr, setAltFr] = useState(photo?.alt.fr ?? "");
  const saveAlt = useCatalogueAction(updateServicePhotoAlt);
  const remove = useCatalogueAction(removeServicePhoto);
  const changed = photo
    ? altEn !== photo.alt.en || altFr !== photo.alt.fr
    : false;
  const busy = uploading || remove.pending || saveAlt.pending || dirty;

  function upload(file: File) {
    setProblem(null);
    startUpload(async () => {
      const staged = await stagePhoto(file);
      if ("error" in staged) {
        setProblem(catalogue(`errors.${staged.error}`));
        return;
      }
      let result: Awaited<ReturnType<typeof setServicePhoto>>;
      try {
        result = await setServicePhoto({
          serviceId,
          stagingPath: staged.path,
        });
      } catch {
        setProblem(catalogue("errors.server_error"));
        return;
      }
      if (result.ok) showToast({ tone: "success", title: t("uploaded") });
      else setProblem(catalogue(`errors.${result.code}`));
    });
  }

  return (
    <section
      className="grid gap-4 rounded-panel border border-line bg-white p-5"
      data-service-photo={photo ? "set" : "none"}
    >
      <div className="grid gap-1">
        <h2 className="font-display text-lg font-semibold text-forest">
          {t("photo")}
        </h2>
        <p className="text-sm text-muted">{t("photoHint")}</p>
      </div>
      {photo && (
        <>
          <Image
            src={photo.url}
            alt={photo.alt.en}
            width={480}
            height={600}
            sizes="18rem"
            className="aspect-[4/5] w-full rounded-control bg-mint object-cover"
          />
          <Input
            label={catalogue("editor.altEn")}
            value={altEn}
            maxLength={200}
            onChange={(event) => setAltEn(event.target.value)}
          />
          <Input
            label={catalogue("editor.altFr")}
            lang="fr"
            value={altFr}
            maxLength={200}
            onChange={(event) => setAltFr(event.target.value)}
          />
          {changed && !dirty && (
            <Button
              variant="secondary"
              size="sm"
              className="w-fit"
              loading={saveAlt.pending}
              onClick={() =>
                saveAlt.run(
                  { id: serviceId, altEn, altFr },
                  { success: catalogue("editor.altSaved") },
                )
              }
            >
              {catalogue("editor.saveAlt")}
            </Button>
          )}
        </>
      )}
      <CatalogueFailure
        message={problem ?? saveAlt.message ?? remove.message}
      />
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-photo-input
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) upload(file);
        }}
      />
      {dirty && (
        <p className="text-sm text-muted">{catalogue("status.saveFirst")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          aria-disabled={busy || undefined}
          onClick={() => !busy && input.current?.click()}
        >
          {uploading ? (
            <Spinner />
          ) : (
            <ImagePlus aria-hidden className="size-5" />
          )}
          {uploading
            ? catalogue("editor.uploading")
            : photo
              ? t("replacePhoto")
              : t("addPhoto")}
        </Button>
        {photo && (
          <Button
            variant="ghost"
            className="text-danger"
            loading={remove.pending}
            aria-disabled={busy || undefined}
            onClick={() =>
              !busy &&
              remove.run({ id: serviceId }, { success: t("photoRemoved") })
            }
          >
            <Trash2 aria-hidden className="size-5" />
            {t("removePhoto")}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted">{catalogue("editor.photoTypes")}</p>
    </section>
  );
}
