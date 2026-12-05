import { useGLTF } from "@react-three/drei";
import type { ProductSlug } from "../types";

export const SHELF_URL = "/models/showroom/shelf.glb";
export const productUrl = (slug: ProductSlug) => `/models/products/${slug}.glb`;

export const SLUGS: ProductSlug[] = [
  "whitening-black-soap",
  "rejuvenating-and-repair-black-soap",
  "radiant-glow-oil",
];

export function preloadModels() {
  useGLTF.preload(SHELF_URL, false, true);
  for (const slug of SLUGS) useGLTF.preload(productUrl(slug), false, true);
}

export const useModel = (url: string) => useGLTF(url, false, true);
