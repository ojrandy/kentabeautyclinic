import { prepareImage } from "@/lib/images/prepare";
import { IMAGE_EXTENSION } from "@/lib/images/sniff";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

// The bucket takes 5 MB. A phone photo is shrunk below that before it leaves
// the device; the server then makes the shop's 1200 × 1500 WebP from it.
const LIMITS = {
  maxSide: 3000,
  targetBytes: 4 * 1024 * 1024,
  maxBytes: 5 * 1024 * 1024,
};

/**
 * Shrinks a chosen photo and puts it in the bucket's `staging/` folder, where
 * an action picks it up. Returns the staged path, or the error's message key.
 */
export async function stagePhoto(
  file: File,
): Promise<{ path: string } | { error: "notImage" | "tooLarge" | "upload" }> {
  const prepared = await prepareImage(file, LIMITS);
  if ("error" in prepared) return prepared;
  const path = `staging/${crypto.randomUUID()}.${IMAGE_EXTENSION[prepared.type]}`;
  const { error } = await createSupabaseBrowserClient()
    .storage.from("product-images")
    .upload(path, prepared.blob, { contentType: prepared.type });
  return error ? { error: "upload" } : { path };
}
