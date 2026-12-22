"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place every frame by design. */

import {
  CameraControls,
  CameraControlsImpl,
  Html,
  PerformanceMonitor,
} from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useLocale, useTranslations } from "next-intl";
import {
  Suspense,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import { HALL_KEYS, HALL_PLAN, type HallKey } from "../halls";
import { RENDER_EXPOSURE, renderCamera, renderUrls } from "../renders";
import { useShelfFocus } from "../shelf-store";
import type { LocalisedProduct } from "../types";
import {
  BODY,
  copyCount,
  EYE,
  hallAt,
  hallCentre,
  NEAR_RADIUS,
  overviewPose,
  pickCopy,
  readStock,
  stopShort,
  walkUrls,
  type Size,
  type StockFile,
  type StockGroup,
} from "../walk";
import { useWalk } from "../walk-store";
import { focusFrame } from "./focused-product";
import {
  productUrl,
  ReleaseCached,
  useCachedTextures,
  useModel,
} from "./models";
import { Ready } from "./ready";

const { ACTION } = CameraControlsImpl;
const FOV = 50;
/** The look-at point sits this close in front of the eye while walking. */
const PIVOT = 0.05;
/** Where a click on a shelf or table leaves the visitor standing. */
const STAND = 1.1;
/** How far back a narrow screen starts in a hall. */
const BACK_STEP = 1.2;
/** Walking pace for the keys, metres a second. */
const PACE = 1.8;
const LIFT = 0.8;
const MAX_WIDTH_SHARE = 0.55;
const LIFTED_LAYER = 1;
/** Inside the walls, with room for a body. */
const INSIDE = new THREE.Box3(
  new THREE.Vector3(-14.6, 0, -12.6),
  new THREE.Vector3(14.6, 3.2, 12.6),
);
/** Halls lit by the middle of the showroom when no hall of their own fits. */
const FALLBACK_ENV: HallKey = "routine-table";
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/** What the scene's parts share: the room to collide with and the stock to pick. */
type World = {
  colliders: THREE.Object3D[];
  pickables: THREE.Object3D[];
  groups: StockGroup[];
  sizes: Map<string, Size>;
  /** Where a lift starts: the copy the visitor clicked. */
  liftFrom: { key: string; position: THREE.Vector3; turn: number } | null;
};

function envKey(chunk: string): HallKey {
  return (HALL_KEYS as readonly string[]).includes(chunk)
    ? (chunk as HallKey)
    : FALLBACK_ENV;
}

function useEnvMaps() {
  const urls = useMemo(() => HALL_KEYS.map((key) => renderUrls.env(key)), []);
  const textures = useLoader(HDRLoader, urls);
  useCachedTextures(textures);
  return useMemo(() => {
    const byHall = new Map<HallKey, THREE.Texture>();
    textures.forEach((texture, index) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      byHall.set(HALL_KEYS[index], texture);
    });
    return byHall;
  }, [textures]);
}

/** The baked room. Each material is named `<material>__<hall>`. */
function Room({
  world,
  envs,
}: {
  world: World;
  envs: Map<HallKey, THREE.Texture>;
}) {
  const { scene } = useModel(walkUrls.room);
  const anisotropy = useThree((state) =>
    state.gl.capabilities.getMaxAnisotropy(),
  );
  const room = useMemo(() => {
    const copy = scene.clone(true);
    const colliders: THREE.Object3D[] = [];
    const pickables: THREE.Object3D[] = [];
    copy.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.MeshStandardMaterial;
      const chunk = material.name.split("__")[1] ?? FALLBACK_ENV;
      material.envMap = envs.get(envKey(chunk)) ?? null;
      if (material.emissiveMap) {
        material.emissiveMap.anisotropy = Math.min(8, anisotropy);
      }
      const glass = material.transparent;
      const floor = hasTag(child, "floor");
      const ceiling = material.name.includes("from_below");
      if (!glass && !ceiling) pickables.push(child);
      if (!glass && !floor && !ceiling) colliders.push(child);
      child.userData.floor = floor;
    });
    world.colliders = colliders;
    world.pickables = pickables;
    return copy;
  }, [scene, envs, anisotropy, world]);
  return <primitive object={room} />;
}

/** glTF extras land in userData, on the mesh or its parent node. */
function hasTag(object: THREE.Object3D, tag: string) {
  return object.userData.walk === tag || object.parent?.userData.walk === tag;
}

type Part = { geometry: THREE.BufferGeometry; material: THREE.Material };

/**
 * A copy of a geometry with float positions and normals. The compressed
 * models store them as normalised integers, which moving them would clamp.
 */
function floatGeometry(source: THREE.BufferGeometry) {
  const geometry = source.clone();
  for (const name of ["position", "normal"]) {
    const attribute = geometry.getAttribute(name);
    if (!attribute || attribute.array instanceof Float32Array) continue;
    const values = new Float32Array(attribute.count * attribute.itemSize);
    for (let i = 0; i < attribute.count; i++) {
      for (let c = 0; c < attribute.itemSize; c++) {
        values[i * attribute.itemSize + c] = attribute.getComponent(i, c);
      }
    }
    geometry.setAttribute(
      name,
      new THREE.BufferAttribute(values, attribute.itemSize),
    );
  }
  return geometry;
}

/** A model's meshes, each moved into the model's own space. */
function partsOf(root: THREE.Object3D): Part[] {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const parts: Part[] = [];
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const geometry = floatGeometry(child.geometry as THREE.BufferGeometry);
    geometry.applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld),
    );
    parts.push({ geometry, material: child.material as THREE.Material });
  });
  return parts;
}

type Batch = {
  group: StockGroup;
  matrices: Float32Array;
  near: THREE.InstancedMesh[];
  far: THREE.InstancedMesh[];
};

function instanced(parts: Part[], capacity: number, env: THREE.Texture) {
  return parts.map(({ geometry, material }) => {
    const lit = material.clone() as THREE.MeshStandardMaterial;
    lit.envMap = env;
    const mesh = new THREE.InstancedMesh(geometry, lit, capacity);
    mesh.count = 0;
    // The walk picks copies from their boxes, never through their triangles.
    mesh.raycast = () => {};
    return mesh;
  });
}

function fill(
  meshes: THREE.InstancedMesh[],
  matrices: Float32Array,
  copies: number[],
) {
  for (const mesh of meshes) {
    const array = mesh.instanceMatrix.array as Float32Array;
    copies.forEach((copy, index) => {
      array.set(matrices.subarray(copy * 16, copy * 16 + 16), index * 16);
    });
    mesh.count = copies.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
}

/** Every copy on every shelf, drawn as instances of its product's model. */
function Stock({
  world,
  envs,
}: {
  world: World;
  envs: Map<HallKey, THREE.Texture>;
}) {
  const { scene } = useModel(walkUrls.stock);
  const file = useLoader(THREE.FileLoader, walkUrls.places) as string;

  const batches = useMemo(() => {
    const groups = readStock(JSON.parse(file) as StockFile);
    const models = new Map<string, { near: Part[]; far: Part[] }>();
    const sizes = new Map<string, Size>();
    const box = new THREE.Box3();
    for (const group of groups) {
      if (models.has(group.key)) continue;
      const near = scene.getObjectByName(`walk__${group.key}__near`);
      const far = scene.getObjectByName(`walk__${group.key}__far`);
      if (!near || !far) continue;
      const nearParts = partsOf(near);
      models.set(group.key, { near: nearParts, far: partsOf(far) });
      box.makeEmpty();
      for (const part of nearParts) {
        part.geometry.computeBoundingBox();
        box.union(part.geometry.boundingBox!);
      }
      sizes.set(group.key, {
        radius: Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z),
        height: box.max.y,
      });
    }
    const usable = groups.filter((group) => models.has(group.key));
    world.groups = usable;
    world.sizes = sizes;

    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const at = new THREE.Vector3();
    return usable.map((group) => {
      const count = copyCount(group);
      const matrices = new Float32Array(count * 16);
      for (let copy = 0; copy < count; copy++) {
        const p = group.places.subarray(copy * 4, copy * 4 + 4);
        turn.setFromAxisAngle(UP, p[3]);
        matrix.compose(at.set(p[0], p[1], p[2]), turn, one);
        matrix.toArray(matrices, copy * 16);
      }
      const env = envs.get(envKey(group.hall))!;
      const model = models.get(group.key)!;
      const batch: Batch = {
        group,
        matrices,
        near: instanced(model.near, count, env),
        far: instanced(model.far, count, env),
      };
      return batch;
    });
  }, [scene, file, envs, world]);

  useEffect(() => {
    const stocked: Partial<Record<HallKey, string[]>> = {};
    for (const { group } of batches) {
      const hall = envKey(group.hall);
      if (group.hall !== hall) continue;
      (stocked[hall] ??= []).push(group.key);
    }
    useWalk.getState().setStocked(stocked);
  }, [batches]);

  // Copies close to the eye get the full shelf model, the rest the light one.
  const last = useRef({ x: Infinity, y: Infinity, z: Infinity, mode: "" });
  const all = useMemo(
    () =>
      batches.map((batch) =>
        Array.from({ length: copyCount(batch.group) }, (_, i) => i),
      ),
    [batches],
  );
  useFrame(({ camera }) => {
    const mode = useWalk.getState().mode;
    const eye = camera.position;
    const seen = last.current;
    const moved =
      (eye.x - seen.x) ** 2 + (eye.y - seen.y) ** 2 + (eye.z - seen.z) ** 2;
    if (moved < 0.16 && mode === seen.mode) return;
    last.current = { x: eye.x, y: eye.y, z: eye.z, mode };
    const limit = NEAR_RADIUS * NEAR_RADIUS;
    batches.forEach((batch, b) => {
      if (mode !== "walk") {
        fill(batch.near, batch.matrices, []);
        fill(batch.far, batch.matrices, all[b]);
        return;
      }
      const near: number[] = [];
      const far: number[] = [];
      const places = batch.group.places;
      for (let i = 0; i < places.length; i += 4) {
        const d =
          (places[i] - eye.x) ** 2 +
          (places[i + 1] - eye.y) ** 2 +
          (places[i + 2] - eye.z) ** 2;
        (d < limit ? near : far).push(i / 4);
      }
      fill(batch.near, batch.matrices, near);
      fill(batch.far, batch.matrices, far);
    });
  });

  return (
    <group>
      {batches.flatMap((batch) =>
        [...batch.near, ...batch.far].map((mesh) => (
          <primitive key={mesh.uuid} object={mesh} />
        )),
      )}
    </group>
  );
}

/** An outline round the copy under the pointer, and its label. */
function Hovered({
  world,
  products,
}: {
  world: World;
  products: Map<string, LocalisedProduct>;
}) {
  const locale = useLocale();
  const t = useTranslations("walk");
  const showroom = useTranslations("showroom");
  const { scene } = useModel(walkUrls.stock);
  const hovered = useWalk((state) => state.hovered);
  const productOut = useShelfFocus((state) => state.key !== null);
  const [at, setAt] = useState<{
    key: string;
    position: THREE.Vector3;
    turn: number;
  } | null>(null);
  const outline = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#b5e36b"),
        side: THREE.BackSide,
        toneMapped: false,
      }),
    [],
  );
  const shape = useMemo(() => {
    if (!at) return null;
    const node = scene.getObjectByName(`walk__${at.key}__far`);
    return node ? partsOf(node) : null;
  }, [scene, at]);

  useFrame(() => {
    const from = hoveredPlace.current;
    if (from?.key !== at?.key || from?.position !== at?.position) setAt(from);
  });

  if (!hovered || !at || !shape || productOut) return null;
  const product = products.get(at.key);
  const size = world.sizes.get(at.key);
  return (
    <group position={at.position} rotation={[0, at.turn, 0]}>
      <group scale={1.07}>
        {shape.map((part, index) => (
          <mesh key={index} geometry={part.geometry} material={outline} />
        ))}
      </group>
      {product && size && (
        <Html
          position={[0, size.height + 0.03, 0]}
          center
          zIndexRange={[30, 0]}
          className="pointer-events-none"
        >
          <div className="grid w-max max-w-56 -translate-y-1/2 gap-0.5 rounded-control border border-lime bg-paper/95 px-3 py-2 text-ink shadow-raised backdrop-blur-md">
            <span className="text-sm leading-tight font-semibold text-forest">
              {product.name}
            </span>
            <span className="flex items-baseline justify-between gap-3 text-xs">
              <span className="text-muted">{product.size}</span>
              <span className="font-semibold tabular-nums">
                {product.inStock
                  ? formatXaf(product.priceXaf, locale === "fr" ? "fr" : "en")
                  : showroom("backSoon")}
              </span>
            </span>
            <span className="text-xs text-leaf">{t("pickUp")}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

/** The copy under the pointer, written by the rig and read by `Hovered`. */
const hoveredPlace: {
  current: { key: string; position: THREE.Vector3; turn: number } | null;
} = { current: null };

/** A ring on the floor where a click would walk to. */
function StepMarker({
  marker,
}: {
  marker: React.RefObject<THREE.Mesh | null>;
}) {
  return (
    <mesh
      ref={marker}
      rotation={[-Math.PI / 2, 0, 0]}
      visible={false}
      renderOrder={5}
    >
      <ringGeometry args={[0.16, 0.22, 40]} />
      <meshBasicMaterial
        color="#b5e36b"
        transparent
        opacity={0.85}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/** Each hall's name over its floor, from above, as a button that flies in. */
function HallLabels() {
  const halls = useTranslations("halls");
  const mode = useWalk((state) => state.mode);
  const hall = useWalk((state) => state.hall);
  const send = useWalk((state) => state.send);
  const productOut = useShelfFocus((state) => state.key !== null);
  const compact = useThree((state) => state.size.width < 640);
  if (mode !== "overview" || productOut) return null;
  return HALL_KEYS.map((key) => {
    const [x, z] = hallCentre(key);
    return (
      <Html key={key} position={[x, 3.8, z]} center zIndexRange={[20, 0]}>
        <button
          type="button"
          data-walk-hall={key}
          onClick={() => send({ kind: "hall", hall: key })}
          onPointerEnter={() => useWalk.getState().setHall(key)}
          onPointerLeave={() => useWalk.getState().setHall(null)}
          className={cn(
            "rounded-full font-semibold shadow-raised backdrop-blur-md transition-colors duration-fast",
            compact
              ? "block min-h-8 w-max max-w-[6.5rem] px-2.5 py-1 text-center text-[11px] leading-tight"
              : "min-h-9 px-3 text-sm whitespace-nowrap",
            hall === key
              ? "bg-lime text-forest"
              : "bg-paper/85 text-forest hover:bg-paper",
          )}
        >
          {halls(`${key}.name`)}
        </button>
      </Html>
    );
  });
}

/** A soft lime floor over the hall under the pointer, from above. */
function HallGlow() {
  const hall = useWalk((state) => state.hall);
  const mode = useWalk((state) => state.mode);
  if (!hall || mode !== "overview") return null;
  const [x0, y0, x1, y1] = HALL_PLAN[hall];
  const [x, z] = hallCentre(hall);
  return (
    <mesh
      position={[x, 0.03, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={4}
    >
      <planeGeometry args={[x1 - x0, y1 - y0]} />
      <meshBasicMaterial
        color="#b5e36b"
        transparent
        opacity={0.28}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

type Controls = CameraControlsImpl;

/** Above the showroom: orbit with the mouse, pan, and zoom to the cursor. */
function overviewLimits(controls: Controls, start: number) {
  controls.minDistance = 8;
  controls.maxDistance = Math.max(40, start * 1.25);
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = 1.22;
  controls.azimuthRotateSpeed = 1;
  controls.polarRotateSpeed = 1;
  controls.dollyToCursor = true;
  controls.mouseButtons.left = ACTION.ROTATE;
  controls.mouseButtons.right = ACTION.TRUCK;
  controls.mouseButtons.middle = ACTION.DOLLY;
  controls.mouseButtons.wheel = ACTION.DOLLY;
  controls.touches.one = ACTION.TOUCH_ROTATE;
  controls.touches.two = ACTION.TOUCH_DOLLY_TRUCK;
  controls.touches.three = ACTION.NONE;
  controls.setBoundary(
    new THREE.Box3(
      new THREE.Vector3(-15, 0, -13),
      new THREE.Vector3(15, 1, 13),
    ),
  );
}

/**
 * At eye level: dragging turns the head, as if holding the room, and the
 * look-at point stays a few centimetres ahead so turning stays on the spot.
 */
function walkLimits(controls: Controls) {
  controls.setBoundary();
  controls.minDistance = PIVOT;
  controls.maxDistance = PIVOT;
  controls.minPolarAngle = Math.PI / 2 - 0.85;
  controls.maxPolarAngle = Math.PI / 2 + 0.6;
  controls.azimuthRotateSpeed = -0.4;
  controls.polarRotateSpeed = -0.4;
  controls.dollyToCursor = false;
  controls.mouseButtons.left = ACTION.ROTATE;
  controls.mouseButtons.right = ACTION.NONE;
  controls.mouseButtons.middle = ACTION.NONE;
  controls.mouseButtons.wheel = ACTION.NONE;
  controls.touches.one = ACTION.TOUCH_ROTATE;
  controls.touches.two = ACTION.NONE;
  controls.touches.three = ACTION.NONE;
}

/** No limits while flying between the two. */
function relax(controls: Controls) {
  controls.setBoundary();
  controls.minDistance = 0;
  controls.maxDistance = Infinity;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;
}

type RigProps = {
  world: World;
  products: Map<string, LocalisedProduct>;
  startHall: HallKey | null;
  reducedMotion: boolean;
  marker: React.RefObject<THREE.Mesh | null>;
};

function Rig({ world, products, startHall, reducedMotion, marker }: RigProps) {
  const controls = useRef<Controls>(null);
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const gl = useThree((state) => state.gl);
  const pointer = useRef({ x: 0, y: 0, inside: false, dirty: false });
  const keys = useRef(new Set<string>());
  const scratch = useMemo(
    () => ({
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      position: new THREE.Vector3(),
      target: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      right: new THREE.Vector3(),
      step: new THREE.Vector3(),
      origin: new THREE.Vector3(),
    }),
    [],
  );

  /** How far the body can go from the eye along a level direction. */
  const clearance = (
    from: THREE.Vector3,
    direction: THREE.Vector3,
    wanted: number,
  ) => {
    const { raycaster, origin } = scratch;
    let hit: number | null = null;
    for (const height of [0.35, 1.15]) {
      origin.set(from.x, height, from.z);
      raycaster.set(origin, direction);
      raycaster.near = 0;
      raycaster.far = wanted + BODY;
      const first = raycaster.intersectObjects(world.colliders, false)[0];
      if (first && (hit === null || first.distance < hit)) hit = first.distance;
    }
    return stopShort(wanted, hit);
  };

  /** Moves the eye level along `direction`, stopping short of anything solid. */
  const move = (
    direction: THREE.Vector3,
    distance: number,
    animate: boolean,
    look?: THREE.Vector3,
  ) => {
    const c = controls.current;
    if (!c) return;
    c.getPosition(scratch.position);
    c.getTarget(scratch.target);
    const along = direction.clone().setY(0);
    if (along.lengthSq() < 1e-8) return;
    along.normalize();
    const sign = Math.sign(distance);
    if (sign < 0) along.negate();
    const free = clearance(scratch.position, along, Math.abs(distance));
    const next = scratch.position.clone().addScaledVector(along, free);
    next.clamp(INSIDE.min, INSIDE.max);
    next.y = EYE;
    const ahead = look
      ? look.clone().sub(next).normalize().multiplyScalar(PIVOT)
      : scratch.target.clone().sub(scratch.position);
    void c.setLookAt(
      next.x,
      next.y,
      next.z,
      next.x + ahead.x,
      next.y + ahead.y,
      next.z + ahead.z,
      animate && !reducedMotion,
    );
  };

  const goOverview = async (animate: boolean) => {
    const c = controls.current;
    if (!c) return;
    useWalk.getState().setMode("overview");
    relax(c);
    const { position, target, distance } = overviewPose(
      camera.fov,
      camera.aspect,
    );
    await c.setLookAt(...position, ...target, animate && !reducedMotion);
    if (useWalk.getState().mode === "overview") overviewLimits(c, distance);
  };

  const goHall = async (hall: HallKey, animate: boolean) => {
    const c = controls.current;
    if (!c) return;
    // The landscape camera on any screen: the portrait one stands close to
    // frame a narrow still, which on foot leaves the visitor against a wall.
    const view = renderCamera(hall, "landscape");
    if (!view) return;
    useWalk.getState().setMode("walk");
    useWalk.getState().setHall(hall);
    relax(c);
    const position = new THREE.Vector3(
      ...(view.position as [number, number, number]),
    );
    position.y = EYE;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(
      new THREE.Quaternion(
        ...(view.quaternion as [number, number, number, number]),
      ),
    );
    if (camera.aspect < 1) {
      // A narrow screen sees a slice of what the camera frames, so it starts
      // a step further back, short of anything behind.
      const back = forward.clone().setY(0).normalize().negate();
      position.addScaledVector(back, clearance(position, back, BACK_STEP));
    }
    await c.setLookAt(
      position.x,
      position.y,
      position.z,
      position.x + forward.x * PIVOT,
      position.y + forward.y * PIVOT,
      position.z + forward.z * PIVOT,
      animate && !reducedMotion,
    );
    if (useWalk.getState().mode === "walk") walkLimits(c);
  };

  // The first view, without a flight.
  const start = useEffectEvent(() => {
    const c = controls.current;
    if (!c) return;
    c.smoothTime = 0.55;
    c.draggingSmoothTime = 0.12;
    if (startHall) void goHall(startHall, false);
    else void goOverview(false);
  });
  useEffect(() => start(), []);

  // Buttons over the canvas.
  const command = useWalk((state) => state.command);
  const run = useEffectEvent((next: NonNullable<typeof command>) => {
    const c = controls.current;
    if (!c) return;
    if (next.kind === "overview") void goOverview(true);
    if (next.kind === "hall") void goHall(next.hall, true);
    if (next.kind === "turn" && useWalk.getState().mode === "walk") {
      void c.rotate(next.by, 0, !reducedMotion);
    }
    if (next.kind === "pick") {
      const hall = useWalk.getState().hall;
      const group =
        world.groups.find((g) => g.hall === hall && g.key === next.key) ??
        world.groups.find((g) => g.key === next.key);
      if (!group) return;
      const p = group.places;
      world.liftFrom = {
        key: next.key,
        position: new THREE.Vector3(p[0], p[1], p[2]),
        turn: p[3],
      };
      useShelfFocus.getState().open(next.key);
      return;
    }
    if (next.kind === "step" && useWalk.getState().mode === "walk") {
      camera.getWorldDirection(scratch.forward);
      move(scratch.forward, next.by, true);
    }
  });
  useEffect(() => {
    if (command) run(command);
  }, [command]);

  const click = useEffectEvent(() => {
    if (useShelfFocus.getState().key) return;
    const { mode, hovered } = useWalk.getState();
    if (mode === "walk" && hovered && hoveredPlace.current) {
      const place = hoveredPlace.current;
      world.liftFrom = { ...place, position: place.position.clone() };
      document.body.style.cursor = "";
      useShelfFocus.getState().open(place.key);
      return;
    }
    const { raycaster, ndc } = scratch;
    ndc.set(pointer.current.x, pointer.current.y);
    raycaster.setFromCamera(ndc, camera);
    raycaster.near = 0;
    raycaster.far = 120;
    const hit = raycaster.intersectObjects(world.pickables, false)[0];
    if (!hit) return;
    if (mode === "overview") {
      const hall = hallAt(hit.point.x, hit.point.z);
      if (hall) void goHall(hall, true);
      return;
    }
    const c = controls.current;
    if (!c) return;
    c.getPosition(scratch.position);
    const level = hit.point.clone().sub(scratch.position).setY(0);
    const distance = level.length();
    if (hit.object.userData.floor) {
      move(level, distance, true);
    } else {
      // A shelf or a table: walk up to it and face it.
      move(level, Math.max(0, distance - STAND), true, hit.point);
    }
    useWalk.getState().markMoved();
  });

  // Pointer, wheel and keys on the canvas.
  useEffect(() => {
    const element = gl.domElement;
    let down: { x: number; y: number; button: number } | null = null;
    const locate = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      pointer.current.x = ((event.clientX - box.left) / box.width) * 2 - 1;
      pointer.current.y = -((event.clientY - box.top) / box.height) * 2 + 1;
      pointer.current.inside = true;
      pointer.current.dirty = true;
    };
    const onDown = (event: PointerEvent) => {
      down = { x: event.clientX, y: event.clientY, button: event.button };
      locate(event);
    };
    const onUp = (event: PointerEvent) => {
      if (!down || down.button !== 0) return;
      const travel = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      down = null;
      // The end of a drag round the room is not a choice.
      if (travel > 6) return;
      locate(event);
      click();
    };
    const onLeave = () => {
      pointer.current.inside = false;
      pointer.current.dirty = true;
    };
    const onWheel = (event: WheelEvent) => {
      if (useWalk.getState().mode !== "walk" || useShelfFocus.getState().key) {
        return;
      }
      event.preventDefault();
      // Through the store, as the step buttons go, so one path moves the eye.
      const by = THREE.MathUtils.clamp(-event.deltaY * 0.004, -0.8, 0.8);
      useWalk.getState().send({ kind: "step", by });
    };
    const typing = (event: KeyboardEvent) =>
      event.target instanceof HTMLElement &&
      Boolean(
        event.target.closest(
          "input, textarea, select, [role=dialog] [role=dialog]",
        ),
      );
    const onKey = (event: KeyboardEvent) => {
      if (event.type === "keyup") {
        keys.current.delete(event.key.toLowerCase());
        return;
      }
      if (typing(event) || useShelfFocus.getState().key) return;
      const key = event.key.toLowerCase();
      if (
        ![
          "w",
          "a",
          "s",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
        ].includes(key)
      ) {
        return;
      }
      if (useWalk.getState().mode !== "walk") return;
      // Arrow keys on a focused button would otherwise scroll or move focus.
      event.preventDefault();
      keys.current.add(key);
      useWalk.getState().markMoved();
    };
    const onBlur = () => keys.current.clear();
    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", locate);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointerleave", onLeave);
    element.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", locate);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointerleave", onLeave);
      element.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
      document.body.style.cursor = "";
    };
  }, [gl, camera, scratch]);

  const hover = (key: string | null, cursor: string) => {
    useWalk.getState().hover(key);
    if (document.body.style.cursor !== cursor)
      document.body.style.cursor = cursor;
  };

  useFrame((_, delta) => {
    const c = controls.current;
    const ring = marker.current;
    if (!c) return;
    const { mode } = useWalk.getState();
    const out = useShelfFocus.getState().key !== null;
    c.enabled = !out;

    // Keys: up and down walk, left and right turn, A and D step aside.
    const held = keys.current;
    if (mode === "walk" && held.size && !out) {
      const step = Math.min(delta, 0.05);
      const turn =
        (held.has("arrowleft") ? 1 : 0) - (held.has("arrowright") ? 1 : 0);
      if (turn) void c.rotate(turn * 1.6 * step, 0, false);
      const ahead =
        (held.has("w") || held.has("arrowup") ? 1 : 0) -
        (held.has("s") || held.has("arrowdown") ? 1 : 0);
      const aside = (held.has("d") ? 1 : 0) - (held.has("a") ? 1 : 0);
      if (ahead || aside) {
        camera.getWorldDirection(scratch.forward).setY(0).normalize();
        scratch.right.crossVectors(scratch.forward, UP);
        scratch.step
          .copy(scratch.forward)
          .multiplyScalar(ahead)
          .addScaledVector(scratch.right, aside);
        move(
          scratch.step,
          PACE * step * Math.min(1, scratch.step.length()),
          false,
        );
      }
    }

    // The hall the visitor stands in names the view.
    if (mode === "walk") {
      const here = hallAt(camera.position.x, camera.position.z);
      if (here) useWalk.getState().setHall(here);
    }

    if (!pointer.current.dirty && !c.active) return;
    pointer.current.dirty = false;
    if (ring) ring.visible = false;
    if (!pointer.current.inside || out) {
      hoveredPlace.current = null;
      hover(null, "");
      return;
    }
    const { raycaster, ndc } = scratch;
    ndc.set(pointer.current.x, pointer.current.y);
    raycaster.setFromCamera(ndc, camera);
    raycaster.near = 0;
    raycaster.far = mode === "walk" ? 30 : 120;
    const hit = raycaster.intersectObjects(world.pickables, false)[0];

    if (mode === "overview") {
      hoveredPlace.current = null;
      const hall = hit ? hallAt(hit.point.x, hit.point.z) : null;
      useWalk.getState().setHall(hall);
      hover(null, hall ? "pointer" : "");
      return;
    }

    const origin = raycaster.ray.origin;
    const direction = raycaster.ray.direction;
    const pick = pickCopy(
      [origin.x, origin.y, origin.z],
      [direction.x, direction.y, direction.z],
      world.groups,
      world.sizes,
    );
    if (pick && (!hit || pick.distance <= hit.distance + 0.03)) {
      const group = world.groups[pick.group];
      if (products.has(group.key)) {
        const p = group.places.subarray(pick.copy * 4, pick.copy * 4 + 4);
        const same =
          hoveredPlace.current?.key === group.key &&
          hoveredPlace.current.position.x === p[0] &&
          hoveredPlace.current.position.y === p[1] &&
          hoveredPlace.current.position.z === p[2];
        if (!same) {
          hoveredPlace.current = {
            key: group.key,
            position: new THREE.Vector3(p[0], p[1], p[2]),
            turn: p[3],
          };
        }
        hover(group.key, "pointer");
        return;
      }
    }
    hoveredPlace.current = null;
    if (hit?.object.userData.floor && ring) {
      ring.position.set(hit.point.x, hit.point.y + 0.01, hit.point.z);
      ring.visible = true;
    }
    hover(null, hit ? "pointer" : "");
  });

  return (
    <CameraControls
      ref={controls}
      makeDefault
      onStart={() => useWalk.getState().markMoved()}
    />
  );
}

/** The product the visitor picked, lifted from its copy to rest beside the panel. */
function LiftedProduct({
  productKey,
  world,
}: {
  productKey: string;
  world: World;
}) {
  const { scene } = useModel(productUrl(productKey));
  const group = useRef<THREE.Group>(null);
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const size = useThree((state) => state.size);
  const shown = useRef({ spin: 0, tilt: 0 });
  const from = useMemo(
    () =>
      world.liftFrom?.key === productKey
        ? world.liftFrom
        : { key: productKey, position: camera.position.clone(), turn: 0 },
    [world, productKey, camera],
  );

  const model = useMemo(() => {
    const node = scene.getObjectByName(`product__${productKey}`);
    if (!node) throw new Error(`Missing model for ${productKey}`);
    const copy = node.clone(true);
    copy.position.set(0, 0, 0);
    copy.quaternion.identity();
    copy.updateMatrixWorld(true);
    const box = new THREE.Box3()
      .setFromObject(copy, true)
      .getSize(new THREE.Vector3());
    copy.userData.height = box.y;
    copy.userData.width = Math.max(box.x, box.z);
    copy.traverse((child) => child.layers.set(LIFTED_LAYER));
    return copy;
  }, [scene, productKey]);

  const scratch = useMemo(
    () => ({
      end: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      ndc: new THREE.Vector3(),
      turn: new THREE.Quaternion(),
      tilt: new THREE.Quaternion(),
      rest: new THREE.Quaternion().setFromAxisAngle(UP, from.turn),
    }),
    [from],
  );

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    const state = useShelfFocus.getState();
    if (state.key !== productKey) return;
    let progress = state.progress;
    if (progress !== state.target) {
      const step = Math.min(delta, 0.15) / LIFT;
      progress =
        state.target === 1
          ? Math.min(1, progress + step)
          : Math.max(0, progress - step);
      state.setProgress(progress);
    }
    const height = model.userData.height as number;
    const width = model.userData.width as number;
    const resting = focusFrame(size.width, size.height, window.innerHeight);
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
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
    node.visible = progress > 0;
    node.position.lerpVectors(from.position, scratch.end, eased);
    node.position.y += Math.sin(Math.PI * eased) * 0.06;
    node.quaternion.slerpQuaternions(scratch.rest, scratch.turn, eased);
  });

  return (
    <group ref={group} visible={false}>
      <primitive object={model} />
    </group>
  );
}

function Lift({
  world,
  envs,
}: {
  world: World;
  envs: Map<HallKey, THREE.Texture>;
}) {
  const key = useShelfFocus((state) => state.key);
  const hall = useWalk((state) => state.hall);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    // The lifted product is lit by the hall it was picked in.
    scene.environment = envs.get(hall ?? FALLBACK_ENV) ?? null;
  }, [scene, envs, hall]);
  if (!key) return null;
  return (
    <Suspense fallback={null}>
      <LiftedProduct key={key} productKey={key} world={world} />
    </Suspense>
  );
}

/**
 * Draws the room, then a veil over it while a product is out, then the lifted
 * product on top, as the shelf does.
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

type SceneProps = {
  world: World;
  products: Map<string, LocalisedProduct>;
  startHall: HallKey | null;
  reducedMotion: boolean;
};

function Scene({ world, products, startHall, reducedMotion }: SceneProps) {
  const envs = useEnvMaps();
  const marker = useRef<THREE.Mesh>(null);
  return (
    <>
      <Room world={world} envs={envs} />
      <Stock world={world} envs={envs} />
      <HallGlow />
      <HallLabels />
      <StepMarker marker={marker} />
      <Hovered world={world} products={products} />
      <Rig
        world={world}
        products={products}
        startHall={startHall}
        reducedMotion={reducedMotion}
        marker={marker}
      />
      <Lift world={world} envs={envs} />
    </>
  );
}

type Props = SceneProps & { coarsePointer: boolean; onReady: () => void };

/** The whole showroom in live 3D. Loaded only when a visitor opens the walk. */
export default function WalkCanvas({
  products,
  startHall,
  coarsePointer,
  reducedMotion,
  onReady,
}: Omit<Props, "world">) {
  const world = useMemo<World>(
    () => ({
      colliders: [],
      pickables: [],
      groups: [],
      sizes: new Map(),
      liftFrom: null,
    }),
    [],
  );
  const maxDpr = coarsePointer ? 1.5 : 2;
  const [dpr, setDpr] = useState(() =>
    Math.min(
      maxDpr,
      typeof window === "undefined" ? 1 : window.devicePixelRatio,
    ),
  );
  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: FOV, near: 0.03, far: 160, position: [0, 30, 30] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.AgXToneMapping;
        gl.toneMappingExposure = 2 ** RENDER_EXPOSURE;
        gl.setClearColor(0x000000, 0);
      }}
      className="touch-none"
    >
      <PerformanceMonitor
        bounds={(rate) => (rate > 100 ? [45, 90] : [26, 50])}
        onDecline={() => setDpr((value) => Math.max(1, value - 0.5))}
      />
      <ReleaseCached />
      <Suspense fallback={null}>
        <Scene
          world={world}
          products={products}
          startHall={startHall}
          reducedMotion={reducedMotion}
        />
        <Ready onReady={onReady} />
      </Suspense>
      <Passes />
    </Canvas>
  );
}
