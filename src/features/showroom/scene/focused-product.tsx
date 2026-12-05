"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place every frame by design. */

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { PRODUCT_HEIGHT, STOCK } from "../stock";
import { useFocus } from "../store";
import type { ProductSlug } from "../types";
import { productUrl, SLUGS, useModel } from "./models";

const DURATION = 0.9;
const UP = new THREE.Vector3(0, 1, 0);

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

function HeroModel({ slug, visible }: { slug: ProductSlug; visible: boolean }) {
  const { scene } = useModel(productUrl(slug));
  const hero = useMemo(() => {
    const node = scene.getObjectByName(`product__${slug}`);
    if (!node) throw new Error(`Missing model for ${slug}`);
    const copy = node.clone(true);
    copy.position.set(0, 0, 0);
    copy.traverse((child) => {
      if (child instanceof THREE.Mesh) child.renderOrder = 3;
    });
    return copy;
  }, [scene, slug]);
  return <primitive object={hero} visible={visible} />;
}

/** The product that travels from the shelf to the front, and back. */
export function FocusedProduct() {
  const group = useRef<THREE.Group>(null);
  const dim = useRef<THREE.Mesh>(null);
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const size = useThree((state) => state.size);
  const slug = useFocus((state) => state.slug);
  const shown = useRef({ spin: 0, tilt: 0 });

  const scratch = useMemo(
    () => ({
      start: new THREE.Vector3(),
      end: new THREE.Vector3(),
      startTurn: new THREE.Quaternion(),
      endTurn: new THREE.Quaternion(),
      forward: new THREE.Vector3(),
      ndc: new THREE.Vector3(),
      spin: new THREE.Quaternion(),
      tilt: new THREE.Quaternion(),
      box: new THREE.Box3(),
    }),
    [],
  );

  useFrame((_, delta) => {
    const state = useFocus.getState();
    const node = group.current;
    const veil = dim.current;
    if (!node || !veil) return;

    // Move progress towards the target at a steady pace, so reversing is smooth.
    let progress = state.progress;
    if (state.slug && progress !== state.target) {
      // Capped, so a stalled tab does not jump, but slow devices keep real time.
      const step = Math.min(delta, 0.15) / DURATION;
      progress =
        state.target === 1
          ? Math.min(1, progress + step)
          : Math.max(0, progress - step);
      state.setProgress(progress);
    }

    const item = state.itemId === null ? undefined : STOCK[state.itemId];
    const visible = Boolean(item && state.slug && progress > 0);
    node.visible = visible;
    const material = veil.material as THREE.MeshBasicMaterial;
    const eased = ease(progress);
    material.opacity = 0.62 * eased;
    veil.visible = eased > 0.001;
    if (!item || !state.slug) return;

    // Resting place: a fixed share of the screen, at a depth that sizes it.
    const height = PRODUCT_HEIGHT[state.slug];
    const frame = focusFrame(size.width, size.height, window.innerHeight);
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const depth = height / frame.fill / (2 * Math.tan(halfFov));
    scratch.ndc.set(frame.x * 2 - 1, 1 - frame.y * 2, 0.5).unproject(camera);
    camera.getWorldDirection(scratch.forward);
    const ray = scratch.ndc.sub(camera.position).normalize();
    const along = depth / ray.dot(scratch.forward);
    scratch.end.copy(camera.position).addScaledVector(ray, along);
    scratch.end.y -= height / 2;

    scratch.start.set(...item.position);
    scratch.startTurn.setFromAxisAngle(UP, item.turn);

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
    scratch.tilt.setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      shown.current.tilt,
    );
    scratch.endTurn.multiply(scratch.tilt);

    node.position.lerpVectors(scratch.start, scratch.end, eased);
    // A gentle arc up and out, so it clears the shelf edge.
    const arc = Math.sin(Math.PI * eased);
    node.position.y += arc * 0.05;
    node.position.addScaledVector(scratch.forward, -arc * 0.04);
    node.quaternion.slerpQuaternions(scratch.startTurn, scratch.endTurn, eased);

    // The veil sits just behind the resting place and dims the room.
    veil.position
      .copy(camera.position)
      .addScaledVector(scratch.forward, along + 0.12);
    veil.quaternion.copy(camera.quaternion);
    const cover = 2 * Math.tan(halfFov) * (along + 0.12) * 1.2;
    veil.scale.set(cover * (size.width / size.height), cover, 1);
  });

  return (
    <>
      <group ref={group} visible={false}>
        {SLUGS.map((each) => (
          <HeroModel key={each} slug={each} visible={each === slug} />
        ))}
      </group>
      <mesh ref={dim} renderOrder={2} visible={false}>
        <planeGeometry />
        <meshBasicMaterial
          color="#0d1a0b"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
