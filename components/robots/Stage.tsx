"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Shadowed, useGlobalCursor } from "./rig";

/**
 * A studio scene: soft key light with shadows, warm rim light, studio light panels
 * for reflections (generated locally, no HDR download) and a contact shadow.
 */
export default function Stage({
  children,
  large = false,
  label,
}: {
  children: React.ReactNode;
  large?: boolean;
  label: string;
}) {
  useGlobalCursor();
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // Pause rendering for cards that are off screen.
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "120px" });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="stage" role="img" aria-label={label}>
      <Canvas
        shadows="percentage"
        dpr={[1, large ? 2 : 1.75]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0.25, large ? 5.2 : 5.6], fov: 32 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}
      >
        <color attach="background" args={["#f4ede1"]} />
        <fog attach="fog" args={["#f4ede1", 8, 14]} />
        <ambientLight intensity={0.25} />
        <directionalLight
          castShadow
          position={[3, 5, 4]}
          intensity={2.2}
          color="#fff6ea"
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
          shadow-camera-left={-3}
          shadow-camera-right={3}
          shadow-camera-top={3}
          shadow-camera-bottom={-3}
        />
        <directionalLight position={[-4, 2, -3]} intensity={1.4} color="#ffb27a" />
        <spotLight position={[0, 4, -4]} intensity={18} angle={0.5} penumbra={1} color="#ffd9b8" />
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={3} position={[0, 4, 2]} scale={[6, 2, 1]} rotation-x={Math.PI / 2} />
          <Lightformer form="rect" intensity={2} color="#ffe2c8" position={[-4, 1, 1]} scale={[2, 4, 1]} rotation-y={Math.PI / 2} />
          <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[4, 1.5, 2]} scale={[2, 4, 1]} rotation-y={-Math.PI / 2} />
          <Lightformer form="ring" intensity={1.5} color="#ff9a52" position={[0, 0.5, -5]} scale={3} />
          <Lightformer form="rect" intensity={0.6} color="#f4ede1" position={[0, -3, 0]} scale={[10, 10, 1]} rotation-x={-Math.PI / 2} />
        </Environment>
        <Shadowed>{children}</Shadowed>
        <mesh rotation-x={-Math.PI / 2} position={[0, -1.22, 0]} receiveShadow>
          <planeGeometry args={[20, 20]} />
          <shadowMaterial opacity={0.12} />
        </mesh>
        <ContactShadows position={[0, -1.21, 0]} opacity={0.55} scale={6} blur={2.4} far={2.2} resolution={512} color="#4a3524" />
        {large && (
          <OrbitControls
            enablePan={false}
            minDistance={3.6}
            maxDistance={7}
            minPolarAngle={Math.PI / 3.2}
            maxPolarAngle={Math.PI / 1.85}
            enableDamping
          />
        )}
      </Canvas>
    </div>
  );
}
