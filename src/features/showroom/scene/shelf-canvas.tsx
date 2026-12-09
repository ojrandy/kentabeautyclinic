"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place every frame by design. */

import {
  Environment,
  Html,
  OrbitControls,
  PerformanceMonitor,
} from "@react-three/drei";
import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import { useLocale } from "next-intl";
import {
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import * as THREE from "three";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import { RENDER_EXPOSURE, renderUrls } from "../renders";
import {
  arrangeShelf,
  fitDistance,
  ORBIT,
  type ShelfLayout,
  type Slot,
} from "../shelf";
import { useShelfFocus } from "../shelf-store";
import type { LocalisedProduct } from "../types";
import { focusFrame } from "./focused-product";
import { productUrl, useModel } from "./models";

const SHELF_URL = "/models/showroom/shelf.glb";
const FOV = 35;
const LIFT = 0.8;
/** The lifted product never covers more than this share of the width. */
const MAX_WIDTH_SHARE = 0.55;
const INTRO = 1.4;
/** Products leave the shelf on this layer, so they draw over the dimmed room. */
const LIFTED_LAYER = 1;
/** Beyond this turn the cards face away from the visitor, so they hide. */
const CARD_ANGLE = 0.75;
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/** The clinic's marble display unit and its floor, without the wall behind. */
function ShelfUnit() {
  const { scene } = useModel(SHELF_URL);
  const anisotropy = useThree((state) =>
    state.gl.capabilities.getMaxAnisotropy(),
  );
  const unit = useMemo(() => {
    const copy = scene.clone(true);
    copy.getObjectByName("room__wall")?.removeFromParent();
    // The boards are seen at a slant from most places round the shelf.
    copy.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.MeshStandardMaterial;
      for (const map of [material.map, material.emissiveMap]) {
        if (map) map.anisotropy = Math.min(8, anisotropy);
      }
    });
    return copy;
  }, [scene, anisotropy]);
  return <primitive object={unit} />;
}

type ProductProps = { slot: Slot };

function ShelfProduct({ slot }: ProductProps) {
  const { scene } = useModel(productUrl(slot.key));
  const group = useRef<THREE.Group>(null);
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const size = useThree((state) => state.size);
  const layer = useRef(0);
  const shown = useRef({ spin: 0, tilt: 0, hover: 0 });

  const model = useMemo(() => {
    const node = scene.getObjectByName(`product__${slot.key}`);
    if (!node) throw new Error(`Missing model for ${slot.key}`);
    const copy = node.clone(true);
    copy.position.set(0, 0, 0);
    copy.quaternion.identity();
    copy.updateMatrixWorld(true);
    const box = new THREE.Box3()
      .setFromObject(copy, true)
      .getSize(new THREE.Vector3());
    copy.userData.height = box.y;
    copy.userData.width = Math.max(box.x, box.z);
    return copy;
  }, [scene, slot.key]);

  const scratch = useMemo(
    () => ({
      start: new THREE.Vector3(...slot.position),
      end: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      ndc: new THREE.Vector3(),
      turn: new THREE.Quaternion(),
      tilt: new THREE.Quaternion(),
      rest: new THREE.Quaternion(),
    }),
    [slot.position],
  );

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    const state = useShelfFocus.getState();
    const mine = state.key === slot.key;

    // Only the product that is out moves `progress`, so it runs once a frame.
    let progress = mine ? state.progress : 0;
    if (mine && progress !== state.target) {
      const step = Math.min(delta, 0.15) / LIFT;
      progress =
        state.target === 1
          ? Math.min(1, progress + step)
          : Math.max(0, progress - step);
      state.setProgress(progress);
    }

    const wanted = mine && progress > 0 ? LIFTED_LAYER : 0;
    if (wanted !== layer.current) {
      layer.current = wanted;
      node.traverse((child) => child.layers.set(wanted));
    }

    // A hovered product rises a little off the board.
    const hovering = state.hovered === slot.key && !state.key ? 1 : 0;
    shown.current.hover +=
      (hovering - shown.current.hover) * Math.min(1, delta * 12);
    if (progress <= 0) {
      node.position.copy(scratch.start);
      node.position.y += shown.current.hover * 0.012;
      node.quaternion.identity();
      shown.current.spin = 0;
      shown.current.tilt = 0;
      return;
    }

    // Rest in front of the camera, beside the panel, at a set share of the view.
    const height = model.userData.height as number;
    const width = model.userData.width as number;
    const resting = focusFrame(size.width, size.height, window.innerHeight);
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // A wide jar would fill a phone from side to side at the height a bottle
    // gets, so it also keeps to a share of the width.
    const depth = Math.max(
      height / resting.fill / (2 * halfTan),
      width / MAX_WIDTH_SHARE / (2 * halfTan * camera.aspect),
    );
    scratch.ndc
      .set(resting.x * 2 - 1, 1 - resting.y * 2, 0.5)
      .unproject(camera);
    camera.getWorldDirection(scratch.forward);
    const ray = scratch.ndc.sub(camera.position).normalize();
    scratch.end
      .copy(camera.position)
      .addScaledVector(ray, depth / ray.dot(scratch.forward));
    scratch.end.y -= height / 2;

    shown.current.spin +=
      (state.spin - shown.current.spin) * Math.min(1, delta * 10);
    shown.current.tilt +=
      (state.tilt - shown.current.tilt) * Math.min(1, delta * 10);
    const yaw = Math.atan2(
      camera.position.x - scratch.end.x,
      camera.position.z - scratch.end.z,
    );
    scratch.turn.setFromAxisAngle(UP, yaw + shown.current.spin);
    scratch.tilt.setFromAxisAngle(SIDE, shown.current.tilt);
    scratch.turn.multiply(scratch.tilt);

    const eased = ease(progress);
    node.position.lerpVectors(scratch.start, scratch.end, eased);
    const arc = Math.sin(Math.PI * eased);
    node.position.y += arc * 0.04;
    node.quaternion.slerpQuaternions(scratch.rest, scratch.turn, eased);
  });

  const hover = useShelfFocus((state) => state.hover);
  const open = useShelfFocus((state) => state.open);

  return (
    <group
      ref={group}
      position={slot.position}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        if (useShelfFocus.getState().key) return;
        hover(slot.key);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        hover(null);
        document.body.style.cursor = "";
      }}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        // The end of a drag round the shelf is not a choice.
        if (event.delta > 6 || useShelfFocus.getState().key) return;
        document.body.style.cursor = "";
        open(slot.key);
      }}
    >
      <primitive object={model} />
    </group>
  );
}

/** First words of a description, for the card on the shelf edge. */
function firstSentence(text: string) {
  const end = text.search(/[.!?](\s|$)/);
  return end < 0 ? text : text.slice(0, end + 1);
}

type CardsProps = {
  layout: ShelfLayout;
  products: Map<string, LocalisedProduct>;
  compact: boolean;
};

/**
 * A label card on the board's front edge below each product: name, size,
 * price and its first line. Cards are buttons, so the shelf works from the
 * keyboard, and they hide while the shelf is turned away or a product is out.
 */
function Cards({ layout, products, compact }: CardsProps) {
  const locale = useLocale();
  const camera = useThree((state) => state.camera);
  const [facing, setFacing] = useState(true);
  const focused = useShelfFocus((state) => state.key !== null);
  const hovered = useShelfFocus((state) => state.hovered);
  const hover = useShelfFocus((state) => state.hover);
  const open = useShelfFocus((state) => state.open);

  useFrame(() => {
    const dx = camera.position.x - layout.target[0];
    const dz = camera.position.z - layout.target[2];
    const next = Math.abs(Math.atan2(dx, dz)) < CARD_ANGLE;
    if (next !== facing) setFacing(next);
  });

  const visible = facing && !focused;
  return layout.slots.map((slot) => {
    const product = products.get(slot.key);
    if (!product) return null;
    const [x, y] = slot.position;
    return (
      <Html
        key={slot.key}
        position={[x, y - 0.004, 0.012]}
        zIndexRange={[30, 0]}
        className={cn(
          "transition-opacity duration-fast",
          visible ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          data-shelf-card={slot.key}
          onClick={() => open(slot.key)}
          onPointerEnter={() => hover(slot.key)}
          onPointerLeave={() => hover(null)}
          onFocus={() => hover(slot.key)}
          onBlur={() => hover(null)}
          className={cn(
            "grid -translate-x-1/2 gap-0.5 rounded-control border bg-paper/95 text-left text-ink shadow-raised backdrop-blur-md transition-[transform,border-color] duration-fast",
            compact ? "w-[8.5rem] p-2" : "w-48 p-3",
            hovered === slot.key
              ? "-translate-y-0.5 border-lime"
              : "border-paper/60",
          )}
        >
          <span
            className={cn(
              "line-clamp-2 leading-tight font-semibold text-forest",
              compact ? "text-xs" : "text-sm",
            )}
          >
            {product.name}
          </span>
          <span
            className={cn(
              "flex text-xs",
              compact
                ? "flex-col"
                : "items-baseline justify-between gap-2 whitespace-nowrap",
            )}
          >
            <span className="text-muted">{product.size}</span>
            <span className="font-semibold whitespace-nowrap tabular-nums">
              {formatXaf(product.priceXaf, locale === "fr" ? "fr" : "en")}
            </span>
          </span>
          {product.description && (
            <span
              className={cn(
                "mt-0.5 text-xs leading-snug text-muted",
                compact ? "line-clamp-2" : "line-clamp-3",
              )}
            >
              {firstSentence(product.description)}
            </span>
          )}
        </button>
      </Html>
    );
  });
}

/**
 * Orbit round the shelf, from where the whole display fits the screen. The
 * camera buttons and a short turn on arrival show that the shelf is 3D.
 */
function Rig({
  layout,
  reducedMotion,
}: {
  layout: ShelfLayout;
  reducedMotion: boolean;
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const get = useThree((state) => state.get);
  const intro = useRef(reducedMotion ? 1 : 0);
  const target = useMemo(
    () => new THREE.Vector3(...layout.target),
    [layout.target],
  );

  const home = useCallback(
    (angle = 0) => {
      const { width, height } = get().size;
      const distance = fitDistance(layout.span, FOV, width / height);
      const offset = new THREE.Vector3(
        0,
        distance * 0.1,
        distance,
      ).applyAxisAngle(UP, angle);
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
      controls.current?.target.copy(target);
      controls.current?.update();
    },
    [camera, get, layout.span, target],
  );

  // Only when the display changes: a phone's toolbar resizing the canvas must
  // not throw away where the visitor has turned to.
  useLayoutEffect(() => {
    home(reducedMotion ? 0 : 0.55);
  }, [home, reducedMotion]);

  useEffect(
    () =>
      useShelfFocus.subscribe((state, previous) => {
        const orbit = controls.current;
        if (!orbit) return;
        orbit.enabled = state.key === null;
        const command = state.command;
        if (!command || command === previous.command) return;
        intro.current = 1;
        const offset = camera.position.clone().sub(orbit.target);
        switch (command.action) {
          case "reset":
            home();
            return;
          case "closer":
          case "further": {
            const length = THREE.MathUtils.clamp(
              offset.length() * (command.action === "closer" ? 0.8 : 1.25),
              ORBIT.minDistance,
              ORBIT.maxDistance,
            );
            offset.setLength(length);
            break;
          }
          case "left":
          case "right":
            offset.applyAxisAngle(
              UP,
              ((command.action === "left" ? -1 : 1) * Math.PI) / 6,
            );
            break;
        }
        camera.position.copy(orbit.target).add(offset);
        orbit.update();
      }),
    [camera, home],
  );

  // The arrival: a slow swing from the side to straight on.
  useFrame((_, delta) => {
    if (intro.current >= 1) return;
    intro.current = Math.min(1, intro.current + Math.min(delta, 0.1) / INTRO);
    home(0.55 * (1 - ease(intro.current)));
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.5}
      zoomSpeed={0.8}
      minDistance={ORBIT.minDistance}
      maxDistance={ORBIT.maxDistance}
      minPolarAngle={ORBIT.minPolarAngle}
      maxPolarAngle={ORBIT.maxPolarAngle}
      onStart={() => {
        intro.current = 1;
        useShelfFocus.getState().markMoved();
      }}
    />
  );
}

/**
 * Draws the room, then a veil over it while a product is out, then the lifted
 * product on top. Three draws transparent things after solid ones, so a veil
 * in the same pass would cover the product too.
 */
function Passes() {
  const veil = useRef<THREE.Mesh>(null);
  const forward = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ gl, scene, camera }) => {
    const mesh = veil.current;
    const progress = useShelfFocus.getState().progress;
    if (mesh) {
      camera.getWorldDirection(forward);
      mesh.position.copy(camera.position).addScaledVector(forward, 0.05);
      mesh.quaternion.copy(camera.quaternion);
      mesh.visible = progress > 0;
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.6 * ease(progress);
    }
    gl.autoClear = true;
    camera.layers.set(0);
    gl.render(scene, camera);
    if (progress > 0) {
      gl.autoClear = false;
      gl.clearDepth();
      camera.layers.set(LIFTED_LAYER);
      gl.render(scene, camera);
      camera.layers.set(0);
    }
  }, 1);
  return (
    <mesh ref={veil} renderOrder={999} visible={false}>
      <planeGeometry args={[4, 4]} />
      <meshBasicMaterial
        color="#14240f"
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * Says the shelf is on screen. An effect, not render: React can render this
 * while a sibling model is still loading, but commits it only once all are in.
 */
function Ready({ onReady }: { onReady: () => void }) {
  const ready = useEffectEvent(onReady);
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => ready());
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);
  return null;
}

type Props = {
  hall: string;
  productKeys: string[];
  products: Map<string, LocalisedProduct>;
  tall: boolean;
  compact: boolean;
  coarsePointer: boolean;
  reducedMotion: boolean;
  onReady: () => void;
};

/** The hall's display shelf in live 3D. Loaded only when a visitor opens it. */
export default function ShelfCanvas({
  hall,
  productKeys,
  products,
  tall,
  compact,
  coarsePointer,
  reducedMotion,
  onReady,
}: Props) {
  const layout = useMemo(
    () => arrangeShelf(productKeys, tall),
    [productKeys, tall],
  );
  const maxDpr = coarsePointer ? 1.5 : 2;
  const [dpr, setDpr] = useState(() =>
    Math.min(
      maxDpr,
      typeof window === "undefined" ? 1 : window.devicePixelRatio,
    ),
  );

  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: FOV, near: 0.02, far: 40, position: [0, 1.3, 2] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.AgXToneMapping;
        gl.toneMappingExposure = 2 ** RENDER_EXPOSURE;
        gl.setClearColor(0x000000, 0);
      }}
      onPointerMissed={() => useShelfFocus.getState().hover(null)}
      className="touch-none"
    >
      <PerformanceMonitor
        bounds={(rate) => (rate > 100 ? [45, 90] : [26, 50])}
        onDecline={() => setDpr((value) => Math.max(1, value - 0.5))}
      />
      <Suspense fallback={null}>
        <Environment files={renderUrls.env(hall)} />
        <ShelfUnit />
        {layout.slots.map((slot) => (
          <ShelfProduct key={slot.key} slot={slot} />
        ))}
        <Cards layout={layout} products={products} compact={compact} />
        <Rig layout={layout} reducedMotion={reducedMotion} />
        <Ready onReady={onReady} />
      </Suspense>
      <Passes />
    </Canvas>
  );
}
