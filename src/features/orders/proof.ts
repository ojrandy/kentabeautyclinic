import { z } from "zod";

export const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ProofType = (typeof PROOF_TYPES)[number];
/** The bucket refuses anything larger, and so does the server. */
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export const PROOF_EXTENSION: Record<ProofType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * The real type of a file from its first bytes, whatever its name or the type
 * the browser claimed. Null for anything that is not JPEG, PNG or WebP.
 */
export function sniffImage(bytes: Uint8Array): ProofType | null {
  const at = (offset: number, ...values: number[]) =>
    values.every((value, index) => bytes[offset + index] === value);
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  // "RIFF", four bytes of length, then "WEBP".
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) {
    return "image/webp";
  }
  return null;
}

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const proofUploadSchema = z.object({
  token,
  fileType: z.enum(PROOF_TYPES),
  fileSize: z.number().int().min(1).max(MAX_PROOF_BYTES),
});

/** Same rule as the database: at least four letters or digits once cleaned. */
export const transactionIdSchema = z
  .string()
  .trim()
  .min(1, "required")
  .max(100, "tooLong")
  .refine(
    (value) => value.replace(/[^a-zA-Z0-9]/g, "").length >= 4,
    "transactionId",
  );

export const submitProofSchema = z.object({
  token,
  transactionId: transactionIdSchema,
  path: z
    .string()
    .regex(
      /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/,
      "path must be <order id>/<random id>.<ext>",
    ),
});
