"use client";
/* eslint-disable react-hooks/immutability -- Three.js objects are changed in place by design. */

import { PerformanceMonitor, useGLTF, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import {
  coverFrame,
  HERO_SHAPES,
  textureCrop,
  type HeroShape,
} from "../framing";
import hero from "../generated/hero.json";

const MODEL = "/models/hero/hero.glb";
const CLEAR_PLASTIC_OPACITY = 0.18;
/** Tuned against the still: see docs/HOME.md, "Live hero, as built". */
const LEAF_GLASS = {
  thickness: 0.02,
  attenuation: 0.08,
  lighten: 0.05,
  glow: 0.2,
  /** On a 1440 px canvas; see the leaf's roughness in Hero. */
  roughness: 0.1,
};
/** Facing front the glass hides its edges; turned this far they catch the light. */
const LEAF_SHOWS_GOLD = -0.35;
const WHITE = new THREE.Color(1, 1, 1);
const ENV = "/models/hero/env.hdr";
const plateUrl = (shape: HeroShape) => `/images/home/hero/plate-${shape}.webp`;

export type Pointer = { x: number; y: number };
/** The leaf's turn asked for by dragging, and the product pointed at. */
export type Touch = { turn: number; product: string | null };

export type HeroSceneProps = {
  shape: HeroShape;
  /** The hero image's box, in CSS pixels. */
  box: { width: number; height: number };
  /** Draw every frame; otherwise only when something changes. */
  drawing: boolean;
  /** Where the pointer or the phone's tilt points, each -1..1. */
  pointer: RefObject<Pointer>;
  touch: RefObject<Touch>;
  /** How far the hero has scrolled away, 0..1. */
  scroll: RefObject<number>;
  coarsePointer: boolean;
  /** The model, its lighting and the plate have loaded and drawn. */
  onReady: () => void;
  /** Too slow even at the lowest resolution. */
  onTooSlow: () => void;
};

/**
 * The camera that rendered the still, cropped by a view offset exactly as
 * `object-fit: cover` crops the image, so the live scene lies over it.
 */
function RenderCamera({ shape, box }: Pick<HeroSceneProps, "shape" | "box">) {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const view = hero.cameras[shape];
    const image = HERO_SHAPES[shape];
    const cover = coverFrame(image, box, image.position);
    camera.position.fromArray(view.position);
    camera.quaternion.fromArray(view.quaternion);
    camera.fov = view.fov;
    camera.near = view.near;
    camera.far = view.far;
    camera.aspect = view.aspect;
    camera.setViewOffset(
      cover.width,
      cover.height,
      cover.left,
      cover.top,
      box.width,
      box.height,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, invalidate, shape, box]);
  return null;
}

/**
 * The backdrop and plinth, rendered by Cycles without the leaf and products,
 * as the scene's background: the glass then refracts it, and it is cropped
 * the same way as the still.
 */
function Plate({ shape, box }: Pick<HeroSceneProps, "shape" | "box">) {
  const texture = useTexture(plateUrl(shape));
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const image = HERO_SHAPES[shape];
    const crop = textureCrop(coverFrame(image, box, image.position), box);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.repeat.set(...crop.repeat);
    texture.offset.set(...crop.offset);
    texture.needsUpdate = true;
    scene.background = texture;
    invalidate();
    return () => {
      scene.background = null;
    };
  }, [texture, scene, invalidate, shape, box]);
  return null;
}

/**
 * The leaf's refraction draws the scene a second time. On a large canvas
 * that pass can be half size, which its frosted glass hides; on a phone's
 * small canvas half size smudges the leaf, and the full one is cheap.
 */
function RefractionSize() {
  const gl = useThree((state) => state.gl);
  const width = useThree((state) => state.size.width * state.viewport.dpr);
  useLayoutEffect(() => {
    gl.transmissionResolutionScale = width > 1600 ? 0.5 : 1;
  }, [gl, width]);
  return null;
}

/** What the leaf and products reflect, rendered from where they float. */
function Lighting() {
  const map = useLoader(HDRLoader, ENV);
  const scene = useThree((state) => state.scene);
  useLayoutEffect(() => {
    map.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = map;
    // The map was rendered facing the viewer (+Z); three's equirectangular
    // middle looks along +X.
    scene.environmentRotation.set(0, -Math.PI / 2, 0);
    return () => {
      scene.environment = null;
    };
  }, [map, scene]);
  return null;
}

type Rest = {
  object: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  slug: string;
  /** How far it has come forward, 0..1. */
  picked: number;
};

const turn = new THREE.Quaternion();
const euler = new THREE.Euler();

/**
 * The leaf and the products, placed as rendered. At rest they match the
 * still; then the leaf sways, leans towards the pointer and turns when dragged,
 * a product pointed at comes forward and turns, everything floats a little, and
 * as the hero scrolls away the leaf turns and the products drift apart.
 */
function Hero({
  drawing,
  pointer,
  touch,
  scroll,
  onReady,
}: Pick<
  HeroSceneProps,
  "drawing" | "pointer" | "touch" | "scroll" | "onReady"
>) {
  const gltf = useGLTF(MODEL, false, true);
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const [compiled, setCompiled] = useState(false);
  const width = useThree((state) => state.size.width * state.viewport.dpr);

  // Three.js blurs frosted glass by a share of the canvas that grows as the
  // canvas shrinks, so the roughness that matches the still on a desktop fogs
  // the leaf on a phone. It follows the canvas's width instead.
  useLayoutEffect(() => {
    gltf.scene.traverse((object) => {
      if (
        object instanceof THREE.Mesh &&
        object.material instanceof THREE.MeshPhysicalMaterial &&
        object.material.name === "leaf_glass"
      ) {
        object.material.roughness =
          LEAF_GLASS.roughness * Math.min(1, width / 1440);
      }
    });
    invalidate();
  }, [gltf, width, invalidate]);

  // Shaders compile in parallel before the model joins the scene. Compiled on
  // the first frame instead, the glass and metal blocked a phone for seconds.
  // The plate and lighting are set first, so the shaders match them.
  useLayoutEffect(() => {
    let cancelled = false;
    void gl.compileAsync(gltf.scene, camera, scene).then(() => {
      if (!cancelled) setCompiled(true);
    });
    return () => {
      cancelled = true;
    };
  }, [gl, camera, scene, gltf]);
  // Only the leaf refracts. Three.js washes out whatever sits inside a
  // transmissive container, so the products' clear plastic is drawn as plain
  // see-through plastic instead, which also costs far less on a phone.
  useMemo(() => {
    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material;
      if (!(material instanceof THREE.MeshPhysicalMaterial)) return;
      if (material.name === "leaf_glass") {
        // Real thickness, so the edges and cut-outs bend the backdrop as the
        // still's glass does.
        material.thickness = LEAF_GLASS.thickness;
        material.attenuationColor.copy(material.color);
        material.attenuationDistance = LEAF_GLASS.attenuation;
        // Three.js's frosted glass reads greyer than Cycles'; a faint glow in
        // the logo's own lime brings it back.
        material.emissive.copy(material.color);
        material.emissiveIntensity = LEAF_GLASS.glow;
        material.color.lerp(WHITE, LEAF_GLASS.lighten);
        return;
      }
      if (material.transmission > 0) {
        material.transmission = 0;
        material.transparent = true;
        material.opacity = CLEAR_PLASTIC_OPACITY;
        material.depthWrite = false;
      }
    });
  }, [gltf]);
  const { leaf, products } = useMemo(() => {
    const rest = (object: THREE.Object3D, slug = ""): Rest => ({
      object,
      slug,
      picked: 0,
      scale: object.scale.clone(),
      position: object.position.clone(),
      quaternion: object.quaternion.clone(),
    });
    const found = gltf.scene.getObjectByName("hero__leaf");
    return {
      leaf: found ? rest(found) : null,
      products: hero.products.flatMap((slug) => {
        const object = gltf.scene.getObjectByName(`product__${slug}`);
        return object ? [rest(object, slug)] : [];
      }),
    };
  }, [gltf]);
  const smooth = useRef({
    x: 0,
    y: 0,
    turn: 0,
    scroll: 0,
    time: 0,
    frames: 0,
  });
  const ready = useRef(false);

  // Paused or off screen, it settles back where the still has it.
  useEffect(() => {
    if (drawing) return;
    smooth.current = {
      ...smooth.current,
      x: 0,
      y: 0,
      turn: 0,
      scroll: 0,
      time: 0,
    };
    touch.current.turn = 0;
    for (const part of [leaf, ...products]) {
      if (!part) continue;
      part.object.position.copy(part.position);
      part.object.quaternion.copy(part.quaternion);
      part.object.scale.copy(part.scale);
      part.picked = 0;
    }
    invalidate();
  }, [drawing, leaf, products, touch, invalidate]);

  useFrame(({ gl }, delta) => {
    const state = smooth.current;
    state.frames += 1;
    // The last frame's triangles, for scripts/measure-home.mts.
    if (state.frames % 60 === 1) {
      gl.domElement.dataset.triangles = String(gl.info.render.triangles);
    }
    // Ready once a couple of frames with the model are on screen; until then
    // keep asking for frames, which an off-screen canvas would not draw.
    if (!compiled) {
      invalidate();
      return;
    }
    if (!ready.current) {
      if (state.frames > 2) {
        ready.current = true;
        onReady();
      } else invalidate();
    }
    if (!drawing) return;
    // Frame-rate independent easing, so slow phones move the same way.
    const ease = 1 - Math.exp(-delta * 4);
    state.x += (pointer.current.x - state.x) * ease;
    state.y += (pointer.current.y - state.y) * ease;
    state.turn += (touch.current.turn - state.turn) * ease;
    state.scroll += (scroll.current - state.scroll) * ease;
    state.time += delta;
    // Floating grows in over two seconds, so the first frames match the still.
    const float = Math.min(1, state.time / 2);
    const t = state.time;

    if (leaf) {
      euler.set(
        state.y * 0.16 + state.scroll * 0.2,
        LEAF_SHOWS_GOLD * float +
          state.x * 0.22 +
          Math.sin(t * 0.6) * 0.18 * float +
          state.turn +
          state.scroll * 1.1,
        0,
      );
      leaf.object.quaternion
        .copy(turn.setFromEuler(euler))
        .multiply(leaf.quaternion);
      leaf.object.position.copy(leaf.position);
      leaf.object.position.y += Math.sin(t * 0.9) * 0.008 * float;
    }
    products.forEach((part, index) => {
      const side = part.position.x < 0 ? -1 : 1;
      const chosen = touch.current.product === part.slug ? 1 : 0;
      part.picked += (chosen - part.picked) * ease;
      part.object.scale.copy(part.scale).multiplyScalar(1 + part.picked * 0.14);
      part.object.position.copy(part.position);
      part.object.position.x += side * state.scroll * 0.08;
      part.object.position.y +=
        Math.sin(t * 1.1 + index * 2.1) * 0.01 * float + state.scroll * 0.06;
      euler.set(
        0,
        Math.sin(t * 0.6 + index) * 0.12 * float +
          state.x * 0.1 +
          part.picked * Math.PI * 2,
        0,
      );
      part.object.quaternion
        .copy(turn.setFromEuler(euler))
        .multiply(part.quaternion);
    });
  });

  return compiled ? <primitive object={gltf.scene} /> : null;
}

/**
 * Frees what this scene loaded when it closes. The model, plate and map are
 * cached by URL for the visit; disposing them lets the closed renderer go
 * (see the showroom's ReleaseCached for why), and clearing the cache means a
 * later visit uploads them afresh from the browser's HTTP cache.
 */
function Release({ shape }: { shape: HeroShape }) {
  const scene = useThree((state) => state.scene);
  useEffect(
    () => () => {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) {
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) value.dispose();
          }
          material.dispose();
        }
      });
      if (scene.background instanceof THREE.Texture) scene.background.dispose();
      scene.environment?.dispose();
      useGLTF.clear(MODEL);
      useTexture.clear(plateUrl(shape));
      useLoader.clear(HDRLoader, ENV);
    },
    [scene, shape],
  );
  return null;
}

/** The live hero: loaded only on the full tier, after the still has painted. */
export default function HeroScene({
  shape,
  box,
  drawing,
  pointer,
  touch,
  scroll,
  coarsePointer,
  onReady,
  onTooSlow,
}: HeroSceneProps) {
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
      frameloop={drawing ? "always" : "demand"}
      camera={{ manual: true }}
      gl={{ antialias: true, alpha: false }}
      onCreated={({ gl }) => {
        // The still's own tone mapping and exposure.
        gl.toneMapping = THREE.AgXToneMapping;
        gl.toneMappingExposure = 2 ** hero.exposure;
      }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {/* Step down only when clearly slow; give up only at the lowest resolution. */}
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
      <RenderCamera shape={shape} box={box} />
      <RefractionSize />
      <Release shape={shape} />
      <Suspense fallback={null}>
        <Plate shape={shape} box={box} />
        <Lighting />
        <Hero
          drawing={drawing}
          pointer={pointer}
          touch={touch}
          scroll={scroll}
          onReady={onReady}
        />
      </Suspense>
    </Canvas>
  );
}
