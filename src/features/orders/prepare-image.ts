import { MAX_PROOF_BYTES, PROOF_TYPES, type ProofType } from "./proof";

/** Longest side after shrinking: phone screenshots stay readable. */
const MAX_SIDE = 2000;
/** Files above this are shrunk even when small enough in pixels. */
const TARGET_BYTES = 1.5 * 1024 * 1024;

export type PreparedImage = { blob: Blob; type: ProofType };

const isProofType = (type: string): type is ProofType =>
  (PROOF_TYPES as readonly string[]).includes(type);

function toBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
}

/**
 * Checks in the browser that the file is an image, and shrinks a large one
 * to a JPEG, so a screenshot uploads quickly on mobile data. The server
 * checks the uploaded file again.
 */
export async function prepareProofImage(
  file: File,
): Promise<PreparedImage | { error: "notImage" | "tooLarge" }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { error: "notImage" };
  }

  const longest = Math.max(bitmap.width, bitmap.height);
  if (
    isProofType(file.type) &&
    file.size <= TARGET_BYTES &&
    longest <= MAX_SIDE
  ) {
    bitmap.close();
    return { blob: file, type: file.type };
  }

  const scale = Math.min(1, MAX_SIDE / longest);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return { error: "notImage" };
  }
  // JPEG has no transparency; a transparent PNG would turn black.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await toBlob(canvas, quality);
    if (!blob) return { error: "notImage" };
    if (blob.size <= MAX_PROOF_BYTES) return { blob, type: "image/jpeg" };
  }
  return { error: "tooLarge" };
}
