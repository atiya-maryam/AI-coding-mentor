"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { Pip } from "./robots/Robots";
import { useGlobalCursor } from "./robots/rig";

// Transparent 3D stage for Pip. Pauses when scrolled away or hidden.
export default function PipCanvas({ mood, track, size }: { mood: string; track: boolean; size: number }) {
  useGlobalCursor();
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "80px" });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className="pip-canvas">
      <Canvas
        dpr={[1, size > 140 ? 2 : 1.5]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0.05, 4.7], fov: 32 }}
        gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 5, 4]} intensity={2.2} color="#fff6ea" />
        <directionalLight position={[-4, 2, -3]} intensity={1.3} color="#ffb27a" />
        <Environment resolution={64}>
          <Lightformer form="rect" intensity={3} position={[0, 4, 2]} scale={[6, 2, 1]} rotation-x={Math.PI / 2} />
          <Lightformer form="rect" intensity={2} color="#ffe2c8" position={[-4, 1, 1]} scale={[2, 4, 1]} rotation-y={Math.PI / 2} />
          <Lightformer form="rect" intensity={2} position={[4, 1.5, 2]} scale={[2, 4, 1]} rotation-y={-Math.PI / 2} />
        </Environment>
        <Pip mood={mood} track={track} />
        <ContactShadows position={[0, -1.17, 0]} opacity={0.42} scale={4} blur={2.4} far={2} resolution={256} color="#4a3524" />
      </Canvas>
    </div>
  );
}
