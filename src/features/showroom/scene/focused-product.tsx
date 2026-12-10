"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place every frame by design. */

import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Frame, Size } from "../geometry";
import { productTapsFor, type Shape } from "../renders";
import { useFocus } from "../store";
import { productUrl, useModel } from "./models";
import { Ready } from "./ready";

const DURATION = 0.9;
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/**
 * Where the focused product rests, as a share of the canvas. The panel covers
 * the right side on wide screens and the bottom 62% of the window on phones.
 */
export function focusFrame(
  width: number,
  height: number,
  windowHeight: number,
) {
  if (width >= 768) {
    const panel = Math.min(460, width * 0.42) + 16;
    return { x: (width - panel) / 2 / width, y: 0.5, fill: 0.46 };
  }
  const above = windowHeight * 0.38 - (windowHeight - height);
  const free = Math.max(0.2, above / height);
  return { x: 0.5, y: free / 2, fill: free * 0.78 };
}

function Model({ productKey }: { productKey: string }) {
  const { scene } = useModel(productUrl(productKey));
  const model = useMemo(() => {
    const node = scene.getObjectByName(`product__${productKey}`);
    if (!node) throw new Error(`Missing model for ${productKey}`);
    const copy = node.clone(true);
    copy.position.set(0, 0, 0);
    copy.quaternion.identity();
    copy.scale.set(1, 1, 1);
    copy.updateMatrixWorld(true);
    // Its height, measured once upright, sizes it on screen.
    copy.userData.height = new THREE.Box3()
      .setFromObject(copy, true)
      .getSize(new THREE.Vector3()).y;
    return copy;
  }, [scene, productKey]);
  return <primitive object={model} />;
}

type Props = {
  shape: Shape;
  frame: Frame;
  stage: Size;
  /** Called each time a product's model and the lighting are both drawn. */
  onReady: () => void;
};

/**
 * The product that lifts off its rendered copy to the front, and back. It
 * starts exactly where the render shows it: the tap data holds the matrix
 * that places the model over the render, and the camera is the render's own.
 */
export function FocusedProduct({ shape, frame, stage, onReady }: Props) {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const key = useFocus((state) => state.key);
  const hall = useFocus((state) => state.hall);
  const shown = useRef({ spin: 0, tilt: 0 });

  const start = useMemo(() => {
    const tap = hall
      ? productTapsFor(hall, shape).find((each) => each.slug === key)
      : undefined;
    if (!tap) return null;
    const matrix = new THREE.Matrix4().fromArray(tap.matrix);
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    matrix.decompose(position, quaternion, scale);
    return { position, quaternion, scale };
  }, [hall, key, shape]);

  const scratch = useMemo(
    () => ({
      end: new THREE.Vector3(),
      endTurn: new THREE.Quaternion(),
      forward: new THREE.Vector3(),
      ndc: new THREE.Vector3(),
      tilt: new THREE.Quaternion(),
    }),
    [],
  );

  useFrame((_, delta) => {
    const state = useFocus.getState();
    const node = group.current;
    if (!node) return;

    // Move progress towards the target at a steady pace, so reversing is smooth.
    let progress = state.progress;
    if (state.key && progress !== state.target) {
      // Capped, so a stalled tab does not jump, but slow devices keep real time.
      const step = Math.min(delta, 0.15) / DURATION;
      progress =
        state.target === 1
          ? Math.min(1, progress + step)
          : Math.max(0, progress - step);
      state.setProgress(progress);
    }

    node.visible = Boolean(start && state.key && progress > 0);
    if (!start || !state.key || !node.children.length) return;

    // Its height on screen sets how far in front of the camera it rests.
    const model: unknown = node.children[0]?.userData.height;
    const height = typeof model === "number" && model > 0 ? model : 0.1;
    const resting = focusFrame(stage.width, stage.height, window.innerHeight);
    // The canvas shows only part of the render's frame, so its view is narrower.
    const halfTan =
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
      (stage.height / frame.height);
    const depth = (height * start.scale.y) / resting.fill / (2 * halfTan);
    scratch.ndc
      .set(resting.x * 2 - 1, 1 - resting.y * 2, 0.5)
      .unproject(camera);
    camera.getWorldDirection(scratch.forward);
    const ray = scratch.ndc.sub(camera.position).normalize();
    const along = depth / ray.dot(scratch.forward);
    scratch.end.copy(camera.position).addScaledVector(ray, along);
    scratch.end.y -= (height * start.scale.y) / 2;

    // Face the camera, upright, plus whatever the visitor turned.
    shown.current.spin +=
      (state.spin - shown.current.spin) * Math.min(1, delta * 10);
    shown.current.tilt +=
      (state.tilt - shown.current.tilt) * Math.min(1, delta * 10);
    const yaw = Math.atan2(
      camera.position.x - scratch.end.x,
      camera.position.z - scratch.end.z,
    );
    scratch.endTurn.setFromAxisAngle(UP, yaw + shown.current.spin);
    scratch.tilt.setFromAxisAngle(SIDE, shown.current.tilt);
    scratch.endTurn.multiply(scratch.tilt);

    const eased = ease(progress);
    node.position.lerpVectors(start.position, scratch.end, eased);
    // A gentle arc up and towards the camera, so it clears the shelf edge.
    const arc = Math.sin(Math.PI * eased);
    node.position.y += arc * 0.05;
    node.position.addScaledVector(scratch.forward, -arc * 0.04);
    node.quaternion.slerpQuaternions(start.quaternion, scratch.endTurn, eased);
    node.scale.copy(start.scale);
  });

  return (
    <group ref={group} visible={false}>
      {/* Its own boundary, so loading the next product leaves the lighting be. */}
      <Suspense fallback={null}>
        {key && (
          <>
            <Model key={key} productKey={key} />
            <Ready key={`ready-${key}`} onReady={onReady} />
          </>
        )}
      </Suspense>
    </group>
  );
}
