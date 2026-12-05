"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place every frame by design. */

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { anchorListeners, scrollState, type Anchor } from "../scroll";
import { PRODUCT_HEIGHT, STOCK } from "../stock";
import { cameraAt } from "../view";

/** Follows scroll, and reports where each product sits on screen. */
export function CameraRig() {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const size = useThree((state) => state.size);
  const point = useMemo(() => new THREE.Vector3(), []);
  const anchors = useMemo(() => new Map<number, Anchor>(), []);
  const shown = useMemo(() => ({ progress: scrollState.progress }), []);

  useFrame((_, delta) => {
    // Soften scroll steps from a mouse wheel.
    shown.progress +=
      (scrollState.progress - shown.progress) * Math.min(1, delta * 8);
    const pose = cameraAt(shown.progress, size.width / size.height);
    camera.position.set(...pose.position);
    camera.fov = pose.fov;
    camera.lookAt(...pose.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    if (!anchorListeners.size) return;
    for (const item of STOCK) {
      point.set(
        item.position[0],
        item.position[1] + PRODUCT_HEIGHT[item.slug] / 2,
        item.position[2],
      );
      point.project(camera);
      anchors.set(item.id, {
        x: (point.x + 1) / 2,
        y: (1 - point.y) / 2,
        visible: point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1,
      });
    }
    for (const listener of anchorListeners) listener(anchors);
  });
  return null;
}
