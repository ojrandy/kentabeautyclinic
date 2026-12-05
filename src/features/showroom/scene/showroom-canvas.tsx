"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useRef, useState } from "react";
import * as THREE from "three";
import { CameraRig } from "./camera-rig";
import { FocusedProduct } from "./focused-product";
import { Lighting } from "./lighting";
import { preloadModels, SLUGS } from "./models";
import { Shelf } from "./shelf";
import { Stock } from "./stock";

preloadModels();

type Props = {
  /** Called once the first frame with everything loaded has been drawn. */
  onReady: () => void;
  /** Called when the frame rate stays too low for the 3D view. */
  onTooSlow: () => void;
  coarsePointer: boolean;
};

function Ready({ onReady }: { onReady: () => void }) {
  // Mounted inside Suspense, so it runs once the models are in.
  useState(() => requestAnimationFrame(() => requestAnimationFrame(onReady)));
  return null;
}

export default function ShowroomCanvas({
  onReady,
  onTooSlow,
  coarsePointer,
}: Props) {
  const maxDpr = coarsePointer ? 1.5 : 2;
  const lowest = useRef(false);
  const [dpr, setDpr] = useState(
    Math.min(
      maxDpr,
      typeof window === "undefined" ? 1 : window.devicePixelRatio,
    ),
  );

  return (
    <Canvas
      aria-hidden
      dpr={dpr}
      camera={{ fov: 38, near: 0.02, far: 20, position: [0, 1.2, 3] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1;
      }}
    >
      {/* Step down only when clearly slow. Fall back to the still view only if
          the lowest resolution is still too slow. */}
      <PerformanceMonitor
        bounds={(rate) => (rate > 100 ? [45, 90] : [26, 50])}
        onDecline={() => {
          if (lowest.current) {
            onTooSlow();
            return;
          }
          setDpr((value) => {
            const next = Math.max(1, value - 0.5);
            lowest.current = next === 1;
            return next;
          });
        }}
      />
      <CameraRig />
      <Suspense fallback={null}>
        <Lighting />
        <Shelf />
        {SLUGS.map((slug) => (
          <Stock key={slug} slug={slug} />
        ))}
        <FocusedProduct />
        <Ready onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
