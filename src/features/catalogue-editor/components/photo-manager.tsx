"use client";

import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { showToast } from "@/components/ui/toast";
import { prepareImage } from "@/lib/images/prepare";
import { IMAGE_EXTENSION } from "@/lib/images/sniff";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  addProductImage,
  deleteImage,
  reorderImages,
  updateImageAlt,
} from "../server/actions";
import type { AdminImage } from "../types";
import { CatalogueFailure } from "./catalogue-failure";
import { useCatalogueAction } from "./use-catalogue-action";

// The bucket takes 5 MB. A phone photo is shrunk below that before it leaves
// the device; the server then makes the shop's 1200 × 1500 WebP from it.
const LIMITS = {
  maxSide: 3000,
  targetBytes: 4 * 1024 * 1024,
  maxBytes: 5 * 1024 * 1024,
};

function PhotoRow({
  image,
  index,
  count,
  onMove,
  busy,
}: {
  image: AdminImage;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  busy: boolean;
}) {
  const t = useTranslations("admin.catalogue.editor");
  const [altEn, setAltEn] = useState(image.alt.en);
  const [altFr, setAltFr] = useState(image.alt.fr);
  const save = useCatalogueAction(updateImageAlt);
  const remove = useCatalogueAction(deleteImage);
  const number = index + 1;
  const changed = altEn !== image.alt.en || altFr !== image.alt.fr;

  return (
    <li
      className="grid gap-4 rounded-control border border-line p-4 sm:grid-cols-[8rem_minmax(0,1fr)]"
      data-photo={number}
    >
      <div className="grid content-start gap-2">
        <Image
          src={image.url}
          alt={image.alt.en}
          width={240}
          height={300}
          sizes="8rem"
          className="aspect-[4/5] w-32 rounded-control bg-mint object-cover"
        />
        <div className="flex gap-1">
          <IconButton
            label={t("moveUp", { number })}
            icon={<ArrowUp aria-hidden className="size-5" />}
            disabled={index === 0 || busy}
            onClick={() => onMove(index, index - 1)}
          />
          <IconButton
            label={t("moveDown", { number })}
            icon={<ArrowDown aria-hidden className="size-5" />}
            disabled={index === count - 1 || busy}
            onClick={() => onMove(index, index + 1)}
          />
          <IconButton
            label={t("removePhoto", { number })}
            icon={<Trash2 aria-hidden className="size-5" />}
            loading={remove.pending}
            className="text-danger"
            onClick={() =>
              remove.run({ id: image.id }, { success: t("photoRemoved") })
            }
          />
        </div>
      </div>
      <div className="grid content-start gap-3">
        <p className="font-semibold">{t("photoNumber", { number })}</p>
        <Input
          label={t("altEn")}
          hint={index === 0 ? t("altHint") : undefined}
          value={altEn}
          maxLength={200}
          onChange={(event) => setAltEn(event.target.value)}
        />
        <Input
          label={t("altFr")}
          lang="fr"
          value={altFr}
          maxLength={200}
          onChange={(event) => setAltFr(event.target.value)}
        />
        <CatalogueFailure message={save.message ?? remove.message} />
        {changed && (
          <Button
            variant="secondary"
            size="sm"
            className="w-fit"
            loading={save.pending}
            onClick={() =>
              save.run(
                { id: image.id, altEn, altFr },
                { success: t("altSaved") },
              )
            }
          >
            {t("saveAlt")}
          </Button>
        )}
      </div>
    </li>
  );
}

export function PhotoManager({
  productId,
  productName,
  images,
}: {
  productId: string;
  productName: { en: string; fr: string };
  images: AdminImage[];
}) {
  const t = useTranslations("admin.catalogue");
  const input = useRef<HTMLInputElement>(null);
  const [uploading, startUpload] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const reorder = useCatalogueAction(reorderImages);

  function move(from: number, to: number) {
    const ids = images.map((image) => image.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved!);
    reorder.run({ productId, ids });
  }

  function upload(file: File) {
    setProblem(null);
    startUpload(async () => {
      const prepared = await prepareImage(file, LIMITS);
      if ("error" in prepared) {
        setProblem(t(`errors.${prepared.error}`));
        return;
      }
      const path = `staging/${crypto.randomUUID()}.${IMAGE_EXTENSION[prepared.type]}`;
      const { error } = await createSupabaseBrowserClient()
        .storage.from("product-images")
        .upload(path, prepared.blob, { contentType: prepared.type });
      if (error) {
        setProblem(t("errors.upload"));
        return;
      }
      // Each photo starts described by the product's name; staff can say more.
      let result: Awaited<ReturnType<typeof addProductImage>>;
      try {
        result = await addProductImage({
          productId,
          stagingPath: path,
          altEn: productName.en,
          altFr: productName.fr,
        });
      } catch {
        setProblem(t("errors.server_error"));
        return;
      }
      if (result.ok)
        showToast({ tone: "success", title: t("editor.uploaded") });
      else setProblem(t(`errors.${result.code}`));
    });
  }

  const busy = uploading || reorder.pending;

  return (
    <section
      className="grid gap-4 rounded-panel border border-line bg-white p-5 sm:p-6"
      data-photos
    >
      <div className="grid gap-1">
        <h2 className="font-display text-xl font-semibold text-forest">
          {t("editor.photos")}
        </h2>
        <p className="text-sm text-muted">{t("editor.photosHint")}</p>
      </div>
      {images.length > 0 && (
        <ol className="grid gap-3">
          {images.map((image, index) => (
            <PhotoRow
              key={image.id}
              image={image}
              index={index}
              count={images.length}
              onMove={move}
              busy={busy}
            />
          ))}
        </ol>
      )}
      <CatalogueFailure message={problem ?? reorder.message} />
      <div className="flex flex-wrap items-center gap-3">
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
        <Button
          variant="secondary"
          aria-disabled={busy || undefined}
          onClick={() => !busy && input.current?.click()}
        >
          {busy ? <Spinner /> : <ImagePlus aria-hidden className="size-5" />}
          {busy ? t("editor.uploading") : t("editor.addPhoto")}
        </Button>
        <p className="text-sm text-muted">{t("editor.photoTypes")}</p>
      </div>
    </section>
  );
}
