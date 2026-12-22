"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place by design. */

import { Environment, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Frame, Size } from "../geometry";
import type { HallKey } from "../halls";
import {
  envPlacement,
  RENDER_EXPOSURE,
  renderCamera,
  renderUrls,
  type Shape,
} from "../renders";
import { FocusedProduct } from "./focused-product";
import { ReleaseCached } from "./models";

export { preloadProduct } from "./models";

type Props = {
  hall: HallKey;
  shape: Shape;
  frame: Frame;
  stage: Size;
  coarsePointer: boolean;
  /** Called once the product and its lighting have loaded and drawn. */
  onReady: () => void;
  /** Called when the frame rate stays too low even at the lowest resolution. */
  onTooSlow: () => void;
};

/**
 * Makes the canvas camera the one that rendered the hall. The canvas covers
 * only the visible part of the render's frame, so a view offset picks that
 * part out, the same way the crop does for the image.
 */
function RenderCamera({
  hall,
  shape,
  frame,
  stage,
}: Pick<Props, "hall" | "shape" | "frame" | "stage">) {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const view = renderCamera(hall, shape);
    if (!view) return;
    camera.position.fromArray(view.position);
    camera.quaternion.fromArray(view.quaternion);
    camera.fov = view.fov;
    camera.near = view.near;
    camera.far = view.far;
    camera.aspect = view.aspect;
    camera.setViewOffset(
      frame.width,
      frame.height,
      -frame.left,
      -frame.top,
      stage.width,
      stage.height,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, invalidate, hall, shape, frame, stage]);
  return null;
}

/** Turns the hall's environment map so its middle faces where it was rendered. */
function envRotation(hall: HallKey): [number, number, number] {
  const centre = envPlacement(hall)?.centre ?? [0, 0, -1];
  // Three's equirectangular middle looks along +X; turn it onto `centre`.
  return [0, Math.atan2(-centre[2], centre[0]), 0];
}

/** The live product over the rendered hall. Loaded only when a product is focused. */
export default function FocusCanvas({
  hall,
  shape,
  frame,
  stage,
  coarsePointer,
  onReady,
  onTooSlow,
}: Props) {
  const maxDpr = coarsePointer ? 1.5 : 2;
  const lowest = useRef(false);
  const [dpr, setDpr] = useState(() =>
    Math.min(
      maxDpr,
      typeof window === "undefined" ? 1 : window.devicePixelRatio,
    ),
  );

  return (
    <Canvas
      aria-hidden
      dpr={dpr}
      camera={{ manual: true }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        // The renders' own exposure, so the product matches its copy in the hall.
        gl.toneMapping = THREE.AgXToneMapping;
        gl.toneMappingExposure = 2 ** RENDER_EXPOSURE;
        gl.setClearColor(0x000000, 0);
      }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {/* Step down only when clearly slow. Fall back to the still panel only if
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
      <ReleaseCached />
      <RenderCamera hall={hall} shape={shape} frame={frame} stage={stage} />
      <Suspense fallback={null}>
        <Environment
          files={renderUrls.env(hall)}
          environmentRotation={envRotation(hall)}
        />
        {/* Ready is reported from inside the product's own boundary, so it
            waits for the model as well as the lighting. */}
        <FocusedProduct
          shape={shape}
          frame={frame}
          stage={stage}
          onReady={onReady}
        />
      </Suspense>
    </Canvas>
  );
}
