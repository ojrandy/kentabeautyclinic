import { z } from "zod";

import { IMAGE_TYPES } from "@/lib/images/sniff";

export {
  IMAGE_EXTENSION as PROOF_EXTENSION,
  IMAGE_TYPES as PROOF_TYPES,
  sniffImage,
  type ImageType as ProofType,
} from "@/lib/images/sniff";

/** The bucket refuses anything larger, and so does the server. */
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const proofUploadSchema = z.object({
  token,
  fileType: z.enum(IMAGE_TYPES),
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
