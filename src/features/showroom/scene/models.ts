import { useGLTF } from "@react-three/drei";

/** A showcased product's model, named after its showroom key. */
export const productUrl = (key: string) => `/models/products/${key}.glb`;

export function preloadProduct(key: string) {
  useGLTF.preload(productUrl(key), false, true);
}

export const useModel = (url: string) => useGLTF(url, false, true);
