"use client";

import { Environment, Lightformer } from "@react-three/drei";

/** A bright clinic: a wide ceiling panel, daylight from the left, warm fill. */
export function Lighting() {
  return (
    <>
      <Environment resolution={256} frames={1} environmentIntensity={0.9}>
        <color attach="background" args={["#d9d4cc"]} />
        <Lightformer
          form="rect"
          intensity={2.6}
          position={[0, 3, 1.4]}
          rotation-x={Math.PI / 2}
          scale={[3, 1.6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[-3, 1.5, 1]}
          rotation-y={Math.PI / 2}
          scale={[2.2, 1.8, 1]}
          color="#f4f7ff"
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          position={[3, 1.3, 1.5]}
          rotation-y={-Math.PI / 2}
          scale={[2, 1.4, 1]}
          color="#fff1dc"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[0, 1.4, 4]}
          rotation-y={Math.PI}
          scale={[3.5, 2, 1]}
        />
      </Environment>
      <directionalLight
        position={[-1.4, 2.6, 2.2]}
        intensity={1.1}
        color="#fff8ef"
      />
      <ambientLight intensity={0.15} />
    </>
  );
}
