"use client";

import { CircleAlert, ImageUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { prepareProofImage, type PreparedImage } from "../prepare-image";
import { transactionIdSchema } from "../proof";
import { createProofUpload, submitPaymentProof } from "../server/proof-actions";
import { uploadWithProgress } from "../upload";

type Phase = "idle" | "preparing" | "uploading" | "checking";
type TransactionError = "required" | "tooLong" | "transactionId";
type FileError = "noFile" | "notImage" | "tooLarge";
type Failure =
  | "uploadStopped"
  | "invalid_file"
  | "invalid_input"
  | "rate_limited"
  | "invalid_transition"
  | "not_found"
  | "server_error"
  | "network";

/**
 * The screenshot and transaction ID. The file goes straight to private
 * storage through a signed address, then the server checks it. Once a file
 * is uploaded, a retry only resends the details, not the file.
 */
export function ProofForm({ token }: { token: string }) {
  const t = useTranslations("order.pay");
  const fileId = useId();
  const input = useRef<HTMLInputElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<
    (PreparedImage & { preview: string }) | null
  >(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [transactionId, setTransactionId] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [fieldError, setFieldError] = useState<TransactionError | null>(null);
  const [fileError, setFileError] = useState<FileError | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [sent, setSent] = useState(false);

  // Free the preview's memory when it is replaced or the form goes away.
  useEffect(() => {
    if (!image) return;
    return () => URL.revokeObjectURL(image.preview);
  }, [image]);

  const busy = phase !== "idle";

  async function choose(file: File | undefined) {
    setFailure(null);
    setFileError(null);
    setUploadedPath(null);
    if (!file) return;
    setPhase("preparing");
    const prepared = await prepareProofImage(file);
    setPhase("idle");
    if ("error" in prepared) {
      setImage(null);
      setFileError(prepared.error);
      if (input.current) input.current.value = "";
      return;
    }
    setImage({ ...prepared, preview: URL.createObjectURL(prepared.blob) });
  }

  function fail(code: Failure) {
    setFailure(code);
    setPhase("idle");
    requestAnimationFrame(() => failureRef.current?.focus());
  }

  async function send() {
    if (busy) return;
    setFailure(null);
    const checked = transactionIdSchema.safeParse(transactionId);
    setFieldError(
      checked.success
        ? null
        : (checked.error.issues[0]?.message as TransactionError),
    );
    if (!image) setFileError("noFile");
    if (!checked.success || !image) return;

    try {
      let path = uploadedPath;
      if (!path) {
        setPhase("uploading");
        setProgress(0);
        const signed = await createProofUpload({
          token,
          fileType: image.type,
          fileSize: image.blob.size,
        });
        if (!signed.ok) return fail(signed.code);
        try {
          await uploadWithProgress(
            signed.data.url,
            image.blob,
            image.type,
            setProgress,
          );
        } catch {
          return fail("uploadStopped");
        }
        path = signed.data.path;
        setUploadedPath(path);
      }

      setPhase("checking");
      const result = await submitPaymentProof({
        token,
        transactionId: checked.data,
        path,
      });
      if (!result.ok) {
        if (result.code === "invalid_file") {
          // The file itself was refused and deleted: choose it again.
          setImage(null);
          setUploadedPath(null);
          if (input.current) input.current.value = "";
        }
        if (result.fieldErrors?.transactionId) {
          setFieldError("transactionId");
        }
        return fail(result.code);
      }
      setPhase("idle");
      setSent(true);
    } catch {
      fail("network");
    }
  }

  if (sent) {
    return (
      <p role="status" className="font-semibold text-leaf-deep">
        {t("sent")}
      </p>
    );
  }

  return (
    <form
      noValidate
      data-proof-form
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      className="grid gap-5"
    >
      <div className="grid gap-2">
        <label htmlFor={fileId} className="font-semibold">
          {t("screenshot")}
        </label>
        <input
          ref={input}
          id={fileId}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          disabled={busy}
          aria-invalid={fileError ? true : undefined}
          aria-describedby={`${fileId}-hint${fileError ? ` ${fileId}-error` : ""}`}
          onChange={(event) => void choose(event.target.files?.[0])}
          className="sr-only"
        />
        <div className="flex flex-wrap items-center gap-4">
          {image && (
            // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not a served image
            <img
              src={image.preview}
              alt={t("preview")}
              className="h-28 w-auto rounded-control border border-line object-contain"
            />
          )}
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <ImageUp aria-hidden className="size-5" />
            {image ? t("change") : t("choose")}
          </Button>
        </div>
        {fileError && (
          <FieldError id={fileId}>{t(`errors.${fileError}`)}</FieldError>
        )}
        <FieldHint id={fileId}>{t("screenshotHint")}</FieldHint>
      </div>

      <Input
        label={t("transactionId")}
        hint={t("transactionIdHint")}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        value={transactionId}
        readOnly={busy}
        onChange={(event) => {
          setTransactionId(event.target.value);
          if (fieldError) setFieldError(null);
        }}
        error={fieldError ? t(`errors.${fieldError}`) : undefined}
      />

      {phase !== "idle" && (
        <div role="status" className="grid gap-2">
          <p className="font-semibold">
            {phase === "uploading"
              ? t("uploading", { percent: progress })
              : t(phase)}
          </p>
          {phase === "uploading" && (
            <progress
              max={100}
              value={progress}
              aria-label={t("uploading", { percent: progress })}
              className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-leaf [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-leaf"
            />
          )}
        </div>
      )}

      {failure && (
        <div
          ref={failureRef}
          tabIndex={-1}
          role="alert"
          data-proof-failure={failure}
          className="flex gap-2 rounded-control bg-danger-soft p-4 font-semibold text-danger outline-none"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          {t(`failures.${failure}`)}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        loading={busy}
        className="w-full sm:w-fit"
      >
        {failure ? t("retry") : t("send")}
      </Button>
    </form>
  );
}
