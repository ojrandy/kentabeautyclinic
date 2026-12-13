import { prepareImage, type PreparedImage } from "@/lib/images/prepare";
import { MAX_PROOF_BYTES } from "./proof";

export type { PreparedImage };

/** Phone screenshots stay readable at 2000 px on the longest side. */
export function prepareProofImage(file: File) {
  return prepareImage(file, {
    maxSide: 2000,
    targetBytes: 1.5 * 1024 * 1024,
    maxBytes: MAX_PROOF_BYTES,
  });
}
