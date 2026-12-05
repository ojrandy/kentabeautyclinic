"use client";

import { ContactShadows } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import layout from "../layout.json";
import { SHELF_URL, useModel } from "./models";

export function Shelf() {
  const { scene } = useModel(SHELF_URL);
  const room = useMemo(() => {
    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.MeshStandardMaterial;
      // The baked light is already in the emissive texture.
      material.envMapIntensity = child.name.includes("floor") ? 0.35 : 0.7;
    });
    return scene;
  }, [scene]);

  const { boards, width, depth } = layout.shelf;
  return (
    <>
      <primitive object={room} />
      {boards.map((top) => (
        <ContactShadows
          key={top}
          position={[0, top + 0.0008, -depth / 2]}
          scale={[width - 0.04, depth - 0.02]}
          far={0.12}
          blur={2.2}
          opacity={0.55}
          resolution={384}
          frames={1}
          color="#2a2118"
        />
      ))}
    </>
  );
}
