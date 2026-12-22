import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

/** A showcased product's model, named after its showroom key. */
export const productUrl = (key: string) => `/models/products/${key}.glb`;

export function preloadProduct(key: string) {
  useGLTF.preload(productUrl(key), false, true);
}

// Models and environment maps stay cached for the whole visit, so reopening
// the shelf or the walk downloads nothing. Every renderer that draws one of
// them adds a "dispose" listener to its materials, geometries and textures,
// and nothing removes it when the canvas closes, so the cached objects kept
// every closed renderer alive: its shaders, its canvas and the page around
// it, about 0.5 MB more each time. Disposing them fires that event, which
// frees each renderer's copy and removes its listener; the objects stay
// usable and a later canvas uploads them again.
const cachedModels = new Set<THREE.Object3D>();
const cachedTextures = new Set<THREE.Texture>();

export function useModel(url: string) {
  const gltf = useGLTF(url, false, true);
  useEffect(() => {
    cachedModels.add(gltf.scene);
  }, [gltf]);
  return gltf;
}

/** For textures a scene loads itself, such as the walk's environment maps. */
export function useCachedTextures(textures: Iterable<THREE.Texture>) {
  useEffect(() => {
    for (const texture of textures) cachedTextures.add(texture);
  }, [textures]);
}

function releaseCached(extra: Iterable<THREE.Texture>) {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  const textures = new Set<THREE.Texture>([...cachedTextures, ...extra]);
  for (const root of cachedModels) {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      const list = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of list) materials.add(material);
    });
  }
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) textures.add(value);
    }
    material.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) texture.dispose();
}

/**
 * Put once inside each canvas. When the canvas closes, lets go of what its
 * renderer held of the cached models and environment maps. Another canvas
 * still open re-uploads what it draws on its next frame.
 */
export function ReleaseCached() {
  const scene = useThree((state) => state.scene);
  // drei's <Environment> sets these from its own cache and leaves them there.
  const environments = useRef(new Set<THREE.Texture>());
  useFrame(() => {
    if (scene.environment) environments.current.add(scene.environment);
    if (scene.background instanceof THREE.Texture)
      environments.current.add(scene.background);
  });
  useEffect(() => {
    const seen = environments.current;
    return () => releaseCached(seen);
  }, []);
  return null;
}
