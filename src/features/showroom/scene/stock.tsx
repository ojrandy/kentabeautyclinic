"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place every frame by design. */

import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { STOCK, type StockItem } from "../stock";
import { useFocus } from "../store";
import type { ProductSlug } from "../types";
import { productUrl, useModel } from "./models";

/** Shelf copies use plain see-through plastic; only the focused product refracts. */
function cheapGlass(material: THREE.Material) {
  if (
    !(material instanceof THREE.MeshPhysicalMaterial) ||
    !material.transmission
  ) {
    return material;
  }
  const glass = new THREE.MeshStandardMaterial({
    color: material.color,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  glass.name = `${material.name}__shelf`;
  return glass;
}

const LIFT = 0.006;

function itemMatrix(item: StockItem, lifted: boolean, hidden: boolean) {
  const matrix = new THREE.Matrix4();
  if (hidden) return matrix.makeScale(0, 0, 0);
  return matrix.compose(
    new THREE.Vector3(
      item.position[0],
      item.position[1] + (lifted ? LIFT : 0),
      item.position[2],
    ),
    new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      item.turn,
    ),
    new THREE.Vector3(1, 1, 1),
  );
}

export function Stock({ slug }: { slug: ProductSlug }) {
  const { scene } = useModel(productUrl(slug));
  const invalidate = useThree((state) => state.invalidate);
  const items = useMemo(
    () => STOCK.filter((item) => item.slug === slug),
    [slug],
  );

  // One instanced mesh per part of the light version of the model.
  const parts = useMemo(() => {
    const root = scene.getObjectByName(`product__${slug}__shelf`);
    if (!root) throw new Error(`Missing shelf model for ${slug}`);
    root.updateWorldMatrix(true, true);
    const rootInverse = root.matrixWorld.clone().invert();
    const meshes: THREE.InstancedMesh[] = [];
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const local = rootInverse.clone().multiply(child.matrixWorld);
      const geometry = (child.geometry as THREE.BufferGeometry)
        .clone()
        .applyMatrix4(local);
      const material = cheapGlass(child.material as THREE.Material);
      const mesh = new THREE.InstancedMesh(geometry, material, items.length);
      mesh.name = `stock__${slug}__${child.name}`;
      mesh.renderOrder = material.transparent ? 1 : 0;
      meshes.push(mesh);
    });
    return meshes;
  }, [scene, slug, items.length]);

  const focusedId = useFocus((state) =>
    state.slug === slug ? state.itemId : null,
  );
  const hoverId = useFocus((state) => state.hoverId);

  useEffect(() => {
    for (const mesh of parts) {
      items.forEach((item, index) => {
        mesh.setMatrixAt(
          index,
          itemMatrix(item, item.id === hoverId, item.id === focusedId),
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    invalidate();
  }, [parts, items, focusedId, hoverId, invalidate]);

  useEffect(
    () => () => {
      for (const mesh of parts) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
    },
    [parts],
  );

  const itemOf = (event: ThreeEvent<PointerEvent | MouseEvent>) =>
    event.instanceId === undefined ? undefined : items[event.instanceId];

  return (
    <group
      onPointerMove={(event) => {
        event.stopPropagation();
        const item = itemOf(event);
        if (item && useFocus.getState().hoverId !== item.id)
          useFocus.getState().hover(item.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        useFocus.getState().hover(null);
        document.body.style.cursor = "";
      }}
      onClick={(event) => {
        event.stopPropagation();
        const item = itemOf(event);
        if (item) useFocus.getState().open(slug, item.id);
      }}
    >
      {parts.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  );
}
