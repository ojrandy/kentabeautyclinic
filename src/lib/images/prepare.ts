import { isImageType, type ImageType } from "./sniff";

export type PreparedImage = { blob: Blob; type: ImageType };

type Limits = {
  /** Longest side after shrinking. */
  maxSide: number;
  /** Files above this are shrunk even when small enough in pixels. */
  targetBytes: number;
  /** The most the bucket accepts. */
  maxBytes: number;
};

function toBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
}

/**
 * Checks in the browser that the file is an image, and shrinks a large one
 * to a JPEG, so it uploads quickly on mobile data. The server checks the
 * uploaded file again.
 */
export async function prepareImage(
  file: File,
  { maxSide, targetBytes, maxBytes }: Limits,
): Promise<PreparedImage | { error: "notImage" | "tooLarge" }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { error: "notImage" };
  }

  const longest = Math.max(bitmap.width, bitmap.height);
  if (
    isImageType(file.type) &&
    file.size <= targetBytes &&
    longest <= maxSide
  ) {
    bitmap.close();
    return { blob: file, type: file.type };
  }

  const scale = Math.min(1, maxSide / longest);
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
    if (blob.size <= maxBytes) return { blob, type: "image/jpeg" };
  }
  return { error: "tooLarge" };
}
