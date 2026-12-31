"use client";
/* eslint-disable react-hooks/refs -- Scene-graph refs are passed to three.js objects and only read inside useFrame, never during render. */

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { damp, pulse, useMats, useRig } from "./rig";

type G = THREE.Group;
type Mesh = THREE.Mesh;
const PI = Math.PI;

/* ======================================================================
   1. ORBIT — floating AI companion
   ====================================================================== */
export function Orbit() {
  const m = useMats();
  const rig = useRig(0);
  const root = useRef<G>(null);
  const head = useRef<G>(null);
  const eyes = useRef<G>(null);
  const halo = useRef<Mesh>(null);
  const handL = useRef<G>(null);
  const handR = useRef<G>(null);
  const jet = useRef<Mesh>(null);
  const jetMat = useMemo(() => m.eyeOrange.clone(), [m]);

  useFrame((state, dt) => {
    const { t, ax, ay, blink, motion } = rig(state, dt);
    const r = root.current!;
    r.position.y = Math.sin(t * 1.3) * 0.08 * motion;
    r.rotation.z = damp(r.rotation.z, -ax * 0.12, 3, dt);
    const h = head.current!;
    h.rotation.y = damp(h.rotation.y, ax * 0.55, 5, dt);
    h.rotation.x = damp(h.rotation.x, -ay * 0.35, 5, dt);
    eyes.current!.scale.y = blink;
    eyes.current!.position.x = ax * 0.03;
    halo.current!.rotation.z = t * 0.5 * motion;
    halo.current!.position.y = 0.05 + Math.sin(t * 1.3 + 0.6) * 0.05;
    // Gestures: right hand waves every 8 s, left hand "presents" every 11 s.
    const wave = pulse(t, 8, 2.2, 1) * motion;
    const show = pulse(t, 11, 2.6, 6) * motion;
    const R = handR.current!;
    R.position.set(1.05 - wave * 0.15, -0.5 + wave * 0.95 + Math.sin(t * 1.7) * 0.04, 0.1 + wave * 0.25);
    R.rotation.z = -0.3 + Math.sin(t * 11) * 0.45 * wave;
    const L = handL.current!;
    L.position.set(-1.05 + show * 0.3, -0.5 + show * 0.35 + Math.sin(t * 1.7 + 1.5) * 0.04, 0.1 + show * 0.45);
    L.rotation.x = -show * 1.1;
    (jet.current!.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6 + Math.sin(t * 6) * 0.5;
  });

  return (
    <group ref={root}>
      <group ref={head} position={[0, 0.15, 0]}>
        <mesh material={m.white} scale={[1, 1.06, 0.98]}>
          <sphereGeometry args={[0.78, 96, 64]} />
        </mesh>
        <mesh material={m.visor}>
          <sphereGeometry args={[0.792, 96, 64, PI / 2 - 0.95, 1.9, PI / 2 - 0.55, 1.05]} />
        </mesh>
        <group ref={eyes} position={[0, 0.06, 0]}>
          {[-0.23, 0.23].map((x) => (
            <mesh key={x} material={m.eye} position={[x, 0, 0.76]} rotation={[0, x * 0.4, 0]}>
              <capsuleGeometry args={[0.065, 0.12, 12, 24]} />
            </mesh>
          ))}
        </group>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.79, 0.02, 0]} rotation={[0, 0, (s * PI) / 2]}>
            <mesh material={m.charcoal}>
              <cylinderGeometry args={[0.2, 0.22, 0.1, 48]} />
            </mesh>
            <mesh material={m.orange} position={[0, -s * 0.055, 0]}>
              <torusGeometry args={[0.15, 0.025, 16, 48]} />
            </mesh>
          </group>
        ))}
        <mesh material={m.orange} position={[0, 0.8, 0]}>
          <sphereGeometry args={[0.06, 32, 16]} />
        </mesh>
      </group>
      <mesh ref={halo} material={m.orange} position={[0, 0.05, 0]} rotation={[1.25, 0, 0]}>
        <torusGeometry args={[1.12, 0.028, 24, 160]} />
      </mesh>
      {[handL, handR].map((ref, i) => (
        <group key={i} ref={ref}>
          <mesh material={m.white} scale={[1, 1.15, 0.85]}>
            <sphereGeometry args={[0.15, 48, 32]} />
          </mesh>
          <mesh material={m.charcoal} position={[0, 0.12, 0]} scale={[1, 0.5, 0.8]}>
            <sphereGeometry args={[0.1, 32, 16]} />
          </mesh>
        </group>
      ))}
      <mesh material={m.charcoal} position={[0, -0.78, 0]} rotation={[PI, 0, 0]}>
        <coneGeometry args={[0.28, 0.28, 48, 1, true]} />
      </mesh>
      <mesh ref={jet} material={jetMat} position={[0, -0.93, 0]} rotation={[-PI / 2, 0, 0]}>
        <circleGeometry args={[0.2, 48]} />
      </mesh>
    </group>
  );
}

/* ======================================================================
   2. ATLAS — realistic humanoid (bust with articulated arms and fingers)
   ====================================================================== */
function Hand({ side, curl }: { side: 1 | -1; curl: React.RefObject<number> }) {
  const m = useMats();
  const fingers = useRef<G[]>([]);
  useFrame(() => {
    const c = curl.current ?? 0;
    fingers.current.forEach((f, i) => f && (f.rotation.x = 0.25 + c * (0.9 + i * 0.1)));
  });
  return (
    <group>
      <RoundedBox args={[0.17, 0.2, 0.08]} radius={0.035} smoothness={4} material={m.white} />
      {[-0.06, -0.02, 0.02, 0.06].map((x, i) => (
        <group key={x} position={[x, -0.1, 0]} ref={(g) => void (g && (fingers.current[i] = g))}>
          <mesh material={m.charcoal} position={[0, -0.045, 0]}>
            <capsuleGeometry args={[0.019, 0.06 + (i === 1 || i === 2 ? 0.015 : 0), 6, 12]} />
          </mesh>
          <mesh material={m.chrome} position={[0, -0.1, 0]}>
            <sphereGeometry args={[0.02, 16, 8]} />
          </mesh>
        </group>
      ))}
      <group position={[side * -0.09, -0.02, 0.02]} rotation={[0, 0, side * 0.8]}>
        <mesh material={m.charcoal} position={[0, -0.05, 0]}>
          <capsuleGeometry args={[0.022, 0.06, 6, 12]} />
        </mesh>
      </group>
    </group>
  );
}

function Arm({ side, pose }: { side: 1 | -1; pose: React.RefObject<{ sx: number; sz: number; elbow: number; wrist: number; curl: number }> }) {
  const m = useMats();
  const shoulder = useRef<G>(null);
  const elbow = useRef<G>(null);
  const wrist = useRef<G>(null);
  const curl = useRef(0);
  useFrame(() => {
    const p = pose.current!;
    shoulder.current!.rotation.set(p.sx, 0, p.sz * side);
    elbow.current!.rotation.x = p.elbow;
    wrist.current!.rotation.z = p.wrist * side;
    curl.current = p.curl;
  });
  return (
    <group ref={shoulder} position={[side * 0.66, 0.2, 0]}>
      <mesh material={m.charcoal}>
        <sphereGeometry args={[0.17, 48, 32]} />
      </mesh>
      <mesh material={m.orange} position={[side * 0.02, 0.03, 0]} scale={[1.05, 0.7, 1.05]}>
        <sphereGeometry args={[0.175, 48, 32, 0, PI * 2, 0, PI / 2]} />
      </mesh>
      <mesh material={m.white} position={[0, -0.33, 0]}>
        <capsuleGeometry args={[0.105, 0.38, 12, 32]} />
      </mesh>
      <group ref={elbow} position={[0, -0.64, 0]}>
        <mesh material={m.chrome}>
          <sphereGeometry args={[0.095, 32, 16]} />
        </mesh>
        <mesh material={m.white} position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.095, 0.34, 12, 32]} />
        </mesh>
        <mesh material={m.charcoal} position={[0, -0.16, 0]}>
          <torusGeometry args={[0.098, 0.014, 12, 40]} />
        </mesh>
        <group ref={wrist} position={[0, -0.57, 0]}>
          <Hand side={side} curl={curl} />
        </group>
      </group>
    </group>
  );
}

export function Atlas() {
  const m = useMats();
  const rig = useRig(1);
  const head = useRef<G>(null);
  const neck = useRef<G>(null);
  const chest = useRef<G>(null);
  const eyes = useRef<G>(null);
  const left = useRef({ sx: 0, sz: 0.12, elbow: 0, wrist: 0, curl: 0.3 });
  const right = useRef({ sx: 0, sz: 0.12, elbow: 0, wrist: 0, curl: 0.3 });

  const torso = useMemo(() => {
    const pts = [
      [0.0, -1.12], [0.4, -1.12], [0.44, -0.95], [0.4, -0.7], [0.46, -0.4], [0.58, -0.05],
      [0.62, 0.18], [0.5, 0.34], [0.24, 0.44], [0.0, 0.46],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 96);
  }, []);

  useFrame((state, dt) => {
    const { t, ax, ay, blink, motion } = rig(state, dt);
    chest.current!.scale.set(1 + Math.sin(t * 1.6) * 0.012 * motion, 1, 1 + Math.sin(t * 1.6) * 0.02 * motion);
    neck.current!.rotation.y = damp(neck.current!.rotation.y, ax * 0.25, 4, dt);
    head.current!.rotation.y = damp(head.current!.rotation.y, ax * 0.35, 5, dt);
    head.current!.rotation.x = damp(head.current!.rotation.x, -ay * 0.3, 5, dt);
    head.current!.rotation.z = damp(head.current!.rotation.z, Math.sin(t * 0.5) * 0.04 * motion, 2, dt);
    eyes.current!.scale.y = blink;
    // Right arm: friendly wave. Left arm: open-palm explaining gesture.
    const wave = pulse(t, 9, 3, 2) * motion;
    const explain = pulse(t, 12, 3.2, 8) * motion;
    const R = right.current;
    R.sz = 0.12 + wave * 2.35 + Math.sin(t * 1.1) * 0.02;
    R.sx = -wave * 0.3;
    R.elbow = -wave * 0.4;
    R.wrist = Math.sin(t * 9) * 0.35 * wave;
    R.curl = 0.3 - wave * 0.3;
    const L = left.current;
    L.sx = -explain * 0.9;
    L.sz = 0.12 + explain * 0.25;
    L.elbow = -explain * 1.2;
    L.wrist = explain * 0.4;
    L.curl = 0.3 - explain * 0.25;
  });

  return (
    <group position={[0, -0.05, 0]} scale={0.95}>
      <group ref={chest}>
        <mesh geometry={torso} material={m.white} scale={[1, 1, 0.66]} />
        <mesh material={m.charcoal} position={[0, 0.02, 0.33]} scale={[1, 0.62, 0.3]}>
          <sphereGeometry args={[0.32, 64, 32]} />
        </mesh>
        <mesh material={m.orange} position={[0, 0.05, 0.42]}>
          <torusGeometry args={[0.1, 0.018, 16, 48]} />
        </mesh>
        <mesh material={m.eyeOrange} position={[0, 0.05, 0.42]}>
          <circleGeometry args={[0.05, 32]} />
        </mesh>
        {[-0.62, -0.8, -0.98].map((y) => (
          <mesh key={y} material={m.charcoal} position={[0, y, 0]} rotation={[PI / 2, 0, 0]} scale={[1, 0.66, 1]}>
            <torusGeometry args={[0.43, 0.022, 12, 96]} />
          </mesh>
        ))}
      </group>
      <Arm side={-1} pose={left} />
      <Arm side={1} pose={right} />
      <group ref={neck} position={[0, 0.5, 0]}>
        <mesh material={m.chrome} position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.1, 0.13, 0.26, 32]} />
        </mesh>
        {[0.02, 0.1, 0.18].map((y) => (
          <mesh key={y} material={m.charcoal} position={[0, y, 0]} rotation={[PI / 2, 0, 0]}>
            <torusGeometry args={[0.12, 0.016, 12, 40]} />
          </mesh>
        ))}
        <group ref={head} position={[0, 0.48, 0]}>
          <mesh material={m.white} scale={[0.88, 1.08, 0.96]}>
            <sphereGeometry args={[0.38, 96, 64]} />
          </mesh>
          <mesh material={m.visor} scale={[0.88, 1.08, 0.96]}>
            <sphereGeometry args={[0.386, 96, 64, PI / 2 - 0.8, 1.6, PI / 2 - 0.42, 0.75]} />
          </mesh>
          <group ref={eyes} position={[0, 0.06, 0]}>
            {[-0.12, 0.12].map((x) => (
              <mesh key={x} material={m.eye} position={[x, 0, 0.35]} rotation={[0, x * 1.2, PI / 2]}>
                <capsuleGeometry args={[0.022, 0.08, 8, 16]} />
              </mesh>
            ))}
          </group>
          <mesh material={m.charcoal} position={[0, -0.24, 0.24]} scale={[1, 0.5, 0.6]}>
            <sphereGeometry args={[0.14, 48, 24]} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.335, 0.02, 0]} rotation={[0, 0, (s * PI) / 2]}>
              <mesh material={m.orange}>
                <cylinderGeometry args={[0.1, 0.11, 0.06, 40]} />
              </mesh>
              <mesh material={m.chrome} position={[0, -s * 0.035, 0]}>
                <cylinderGeometry args={[0.05, 0.05, 0.02, 32]} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
      <mesh material={m.charcoal} position={[0, -1.16, 0]}>
        <cylinderGeometry args={[0.6, 0.66, 0.08, 64]} />
      </mesh>
    </group>
  );
}

/* ======================================================================
   3. PIP — cute orange robot with headphones (the site mascot)
   Moods: idle, wave, typing, thinking, curious, celebrate.
   ====================================================================== */
export function Pip({ mood = "idle", track = true }: { mood?: string; track?: boolean }) {
  const m = useMats();
  const rig = useRig(2, track);
  const root = useRef<G>(null);
  const head = useRef<G>(null);
  const eyes = useRef<G>(null);
  const armL = useRef<G>(null);
  const armR = useRef<G>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state, dt) => {
    const { t, ax, ay, blink, motion } = rig(state, dt);
    const beat = Math.sin(t * PI * 2 * 1.6);
    const idle = mood === "idle";
    const typing = mood === "typing";
    const think = mood === "thinking";
    const curious = mood === "curious";
    const party = mood === "celebrate";
    const waving = mood === "wave" || (idle && pulse(t, 9, 2, 3) > 0.15);

    const r = root.current!;
    const lift = party ? Math.abs(Math.sin(t * 7)) * 0.22 : idle ? -Math.abs(beat) * 0.04 : 0;
    r.position.y = damp(r.position.y, -0.1 + lift * motion, 12, dt);

    const h = head.current!;
    h.rotation.y = damp(h.rotation.y, ax * 0.6 + (think ? 0.25 : 0), 12, dt);
    h.rotation.x = damp(
      h.rotation.x,
      -ay * 0.3 + (typing ? 0.32 : 0) + (think ? -0.28 : 0) + (idle ? Math.abs(beat) * 0.06 * motion : 0),
      11,
      dt,
    );
    h.rotation.z = damp(
      h.rotation.z,
      (idle ? Math.sin(t * PI * 1.6) * 0.08 * motion : 0) + (think ? 0.22 : 0) + (curious ? -0.32 : 0),
      11,
      dt,
    );

    const e = eyes.current!;
    const sy = blink * (party ? 0.38 : think ? 0.62 : curious ? 1.25 : 1);
    e.scale.y = damp(e.scale.y, sy, blink < 0.9 ? 40 : 16, dt);
    e.scale.x = damp(e.scale.x, curious ? 1.15 : 1, 14, dt);
    e.position.x = damp(e.position.x, ax * 0.07, 16, dt);
    e.position.y = damp(e.position.y, 0.05 + (think ? 0.06 : typing ? -0.04 : 0) + ay * 0.04, 16, dt);

    const R = armR.current!;
    const L = armL.current!;
    const tap = (o: number) => Math.max(0, Math.sin(t * 20 + o)) * 0.35 * motion;
    let rz = -0.35 + beat * 0.08 * motion;
    let rx = 0;
    let lz = 0.35 - beat * 0.12 * motion;
    let lx = 0;
    if (waving) rz = -2.3 - Math.sin(t * 10) * 0.3 * motion;
    if (typing) [rz, rx, lz, lx] = [-0.2, -1.15 + tap(0), 0.2, -1.15 + tap(2.1)];
    if (think) [rz, rx] = [-1.85, -0.9];
    if (curious) lz = 0.7;
    if (party) [rz, lz] = [-2.7 + Math.sin(t * 12) * 0.15, 2.7 - Math.sin(t * 12) * 0.15];
    R.rotation.z = damp(R.rotation.z, rz, typing ? 20 : 12, dt);
    R.rotation.x = damp(R.rotation.x, rx, typing ? 20 : 12, dt);
    L.rotation.z = damp(L.rotation.z, lz, typing ? 20 : 12, dt);
    L.rotation.x = damp(L.rotation.x, lx, typing ? 20 : 12, dt);
    if (led.current) led.current.emissiveIntensity = think ? 1.2 + Math.sin(t * 8) * 1 : 1.5 + Math.max(0, beat) * 1.5;
  });

  return (
    <group ref={root} position={[0, -0.1, 0]}>
      <group ref={head} position={[0, 0.42, 0]}>
        <RoundedBox args={[1.32, 1.04, 1.04]} radius={0.4} smoothness={8} material={m.orange} />
        <RoundedBox args={[1.02, 0.7, 0.1]} radius={0.12} smoothness={6} position={[0, -0.02, 0.48]} material={m.visor} />
        <group ref={eyes} position={[0, 0.05, 0.54]}>
          {[-0.22, 0.22].map((x) => (
            <mesh key={x} material={m.eye} position={[x, 0, 0]} scale={[1, 1.2, 0.35]}>
              <sphereGeometry args={[0.1, 32, 16]} />
            </mesh>
          ))}
        </group>
        <mesh material={m.eye} position={[0, -0.17, 0.54]} rotation={[0, 0, PI]}>
          <torusGeometry args={[0.1, 0.022, 12, 32, PI]} />
        </mesh>
        {[-0.38, 0.38].map((x) => (
          <mesh key={x} material={m.eyeOrange} position={[x, -0.12, 0.535]} scale={[1, 0.6, 0.2]}>
            <sphereGeometry args={[0.055, 24, 12]} />
          </mesh>
        ))}
        <mesh material={m.charcoal} position={[0, 0.02, 0]}>
          <torusGeometry args={[0.76, 0.06, 24, 96, PI]} />
        </mesh>
        <mesh material={m.whiteSoft} position={[0, 0.02, 0]} scale={[1, 1, 1.4]}>
          <torusGeometry args={[0.74, 0.035, 16, 96, PI]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.72, 0, 0]} rotation={[0, 0, (s * PI) / 2]}>
            <mesh material={m.charcoal}>
              <cylinderGeometry args={[0.26, 0.24, 0.2, 64]} />
            </mesh>
            <mesh material={m.whiteSoft} position={[0, s * 0.11, 0]}>
              <torusGeometry args={[0.18, 0.06, 20, 48]} />
            </mesh>
            <mesh position={[0, -s * 0.105, 0]} rotation={[PI / 2, 0, 0]}>
              <ringGeometry args={[0.12, 0.17, 48]} />
              <meshStandardMaterial ref={s === 1 ? led : undefined} color="#ff8a3d" emissive="#ff8a3d" emissiveIntensity={2} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
        <mesh material={m.charcoal} position={[0.85, -0.25, 0.25]} rotation={[0.5, 0, 0.3]}>
          <capsuleGeometry args={[0.03, 0.24, 6, 12]} />
        </mesh>
      </group>
      <mesh material={m.charcoal} position={[0, -0.16, 0]}>
        <cylinderGeometry args={[0.16, 0.2, 0.12, 32]} />
      </mesh>
      <mesh material={m.white} position={[0, -0.6, 0]}>
        <capsuleGeometry args={[0.38, 0.3, 16, 48]} />
      </mesh>
      <mesh material={m.orange} position={[0, -0.55, 0.36]} scale={[1, 1, 0.3]}>
        <sphereGeometry args={[0.13, 32, 16]} />
      </mesh>
      {[armL, armR].map((ref, i) => {
        const s = i ? 1 : -1;
        return (
          <group key={i} ref={ref} position={[s * 0.4, -0.38, 0]}>
            <mesh material={m.white} position={[0, -0.2, 0]}>
              <capsuleGeometry args={[0.08, 0.26, 10, 24]} />
            </mesh>
            <mesh material={m.charcoal} position={[0, -0.42, 0]}>
              <sphereGeometry args={[0.1, 32, 16]} />
            </mesh>
          </group>
        );
      })}
      {[-0.18, 0.18].map((x) => (
        <RoundedBox key={x} args={[0.24, 0.12, 0.32]} radius={0.05} position={[x, -1.04, 0.04]} material={m.charcoal} />
      ))}
    </group>
  );
}

/* ======================================================================
   4. KIT — miniature robotic fox
   ====================================================================== */
export function Kit() {
  const m = useMats();
  const rig = useRig(3);
  const head = useRef<G>(null);
  const eyes = useRef<G>(null);
  const body = useRef<G>(null);
  const tail = useRef<G[]>([]);
  const earL = useRef<G>(null);
  const earR = useRef<G>(null);
  const paw = useRef<G>(null);
  const tailR = [0.15, 0.14, 0.13, 0.12, 0.12, 0.13];

  useFrame((state, dt) => {
    const { t, ax, ay, blink, motion } = rig(state, dt);
    body.current!.scale.y = 1 + Math.sin(t * 2) * 0.015 * motion;
    head.current!.rotation.y = damp(head.current!.rotation.y, ax * 0.8 + 0.25, 5, dt);
    head.current!.rotation.z = damp(head.current!.rotation.z, ay * 0.3, 5, dt);
    eyes.current!.scale.y = blink;
    const wag = 0.25 + pulse(t, 6, 2.5, 1) * 0.9;
    tail.current.forEach((seg, i) => {
      if (seg) seg.rotation.y = Math.sin(t * 6 - i * 0.6) * wag * 0.22 * motion;
    });
    const twitch = pulse(t, 5.3, 0.35, 2) * motion;
    earL.current!.rotation.x = -0.1 - twitch * 0.5;
    earR.current!.rotation.x = 0.1 + pulse(t, 7.1, 0.35, 4) * 0.5 * motion;
    paw.current!.rotation.z = pulse(t, 9, 1.6, 5) * 1.1 * motion;
  });

  const leg = (x: number, z: number, ref?: React.Ref<G>) => (
    <group key={`${x}${z}`} ref={ref} position={[x, -0.36, z]}>
      <mesh material={m.charcoal} position={[0, -0.22, 0]}>
        <capsuleGeometry args={[0.055, 0.3, 8, 16]} />
      </mesh>
      <mesh material={m.chrome} position={[0, -0.02, 0]}>
        <sphereGeometry args={[0.07, 24, 12]} />
      </mesh>
      <mesh material={m.white} position={[0.03, -0.46, 0]} scale={[1.3, 0.6, 1]}>
        <sphereGeometry args={[0.08, 24, 12]} />
      </mesh>
    </group>
  );

  return (
    <group rotation={[0, -0.55, 0]} position={[0.05, 0.05, 0]}>
      <group ref={body}>
        <mesh material={m.orange} position={[0, -0.18, 0]} rotation={[0, 0, PI / 2]}>
          <capsuleGeometry args={[0.3, 0.62, 16, 48]} />
        </mesh>
        <mesh material={m.white} position={[0.38, -0.27, 0]} scale={[0.75, 1, 0.85]}>
          <sphereGeometry args={[0.27, 48, 32]} />
        </mesh>
        <mesh material={m.charcoal} position={[0, 0.1, 0]} rotation={[0, 0, PI / 2]} scale={[1, 1, 0.5]}>
          <capsuleGeometry args={[0.06, 0.5, 6, 16]} />
        </mesh>
      </group>
      {leg(0.34, 0.16, paw)}
      {leg(0.34, -0.16)}
      {leg(-0.34, 0.16)}
      {leg(-0.34, -0.16)}
      {/* Tail: nested segments for a smooth sway */}
      <group position={[-0.58, -0.1, 0]} rotation={[0, 0, 0.55]}>
        {(() => {
          let node: React.ReactNode = null;
          for (let i = tailR.length - 1; i >= 0; i--) {
            const r = tailR[i];
            const last = i === tailR.length - 1;
            node = (
              <group ref={(g) => void (g && (tail.current[i] = g))} position={i ? [-0.17, 0.02, 0] : [0, 0, 0]}>
                <mesh material={last ? m.white : m.orange} scale={[1.25, 1, 1]}>
                  <sphereGeometry args={[r, 32, 16]} />
                </mesh>
                {node}
              </group>
            );
          }
          return node;
        })()}
      </group>
      <group ref={head} position={[0.66, 0.24, 0]}>
        <mesh material={m.chrome} position={[-0.14, -0.14, 0]}>
          <cylinderGeometry args={[0.11, 0.13, 0.12, 32]} />
        </mesh>
        <mesh material={m.orange} scale={[1, 0.88, 0.95]}>
          <sphereGeometry args={[0.28, 64, 32]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={m.white} position={[0.12, -0.1, s * 0.15]} scale={[1, 0.7, 0.6]}>
            <sphereGeometry args={[0.15, 32, 16]} />
          </mesh>
        ))}
        <mesh material={m.white} position={[0.3, -0.08, 0]} rotation={[0, 0, -PI / 2]} scale={[1, 1, 0.85]}>
          <coneGeometry args={[0.13, 0.34, 48]} />
        </mesh>
        <mesh material={m.charcoal} position={[0.47, -0.08, 0]}>
          <sphereGeometry args={[0.035, 24, 12]} />
        </mesh>
        <group ref={eyes}>
          {[-1, 1].map((s) => (
            <group key={s} position={[0.2, 0.05, s * 0.15]} rotation={[0, -s * 0.5, s * 0.25]}>
              <mesh material={m.charcoal} scale={[0.7, 1, 0.45]}>
                <sphereGeometry args={[0.07, 24, 12]} />
              </mesh>
              <mesh material={m.eyeOrange} position={[0.02, 0, 0]} scale={[0.5, 0.8, 0.35]}>
                <sphereGeometry args={[0.065, 24, 12]} />
              </mesh>
            </group>
          ))}
        </group>
        {[earL, earR].map((ref, i) => {
          const s = i ? 1 : -1;
          return (
            <group key={i} ref={ref} position={[-0.02, 0.22, s * 0.13]} rotation={[s * 0.1, 0, -0.1]}>
              <mesh material={m.orange} position={[0, 0.12, 0]}>
                <coneGeometry args={[0.1, 0.27, 4, 1]} />
              </mesh>
              <mesh material={m.charcoal} position={[0.03, 0.1, 0]} scale={[0.5, 0.85, 0.7]}>
                <coneGeometry args={[0.1, 0.27, 4, 1]} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

/* ======================================================================
   5. SAGE — futuristic robotic owl
   ====================================================================== */
export function Sage() {
  const m = useMats();
  const rig = useRig(4);
  const head = useRef<G>(null);
  const eyes = useRef<G>(null);
  const pupils = useRef<G>(null);
  const wingL = useRef<G>(null);
  const wingR = useRef<G>(null);
  const body = useRef<G>(null);

  useFrame((state, dt) => {
    const { t, ax, ay, blink, motion } = rig(state, dt);
    body.current!.scale.setScalar(1 + Math.sin(t * 1.4) * 0.01 * motion);
    const h = head.current!;
    // Owls turn the head, not the eyes. Curious tilt every few seconds.
    h.rotation.y = damp(h.rotation.y, ax * 0.95, 3.5, dt);
    h.rotation.x = damp(h.rotation.x, -ay * 0.25, 4, dt);
    h.rotation.z = damp(h.rotation.z, pulse(t, 6.5, 1.8, 2) * 0.32 * motion, 4, dt);
    eyes.current!.children.forEach((e) => (e.scale.y = Math.max(0.06, blink)));
    pupils.current!.position.set(ax * 0.02, ay * 0.02, 0);
    const flap = pulse(t, 10, 1.6, 4) * motion;
    const f = Math.sin(t * 14) * flap;
    wingL.current!.rotation.z = -0.08 - flap * 0.9 - f * 0.3;
    wingR.current!.rotation.z = 0.08 + flap * 0.9 + f * 0.3;
  });

  return (
    <group position={[0, -0.05, 0]}>
      <mesh material={m.charcoal} position={[0, -1.02, 0.05]} rotation={[0, 0, PI / 2]}>
        <capsuleGeometry args={[0.07, 1.9, 8, 24]} />
      </mesh>
      {[-0.18, 0.18].map((x) => (
        <group key={x} position={[x, -0.93, 0.12]}>
          {[-0.05, 0, 0.05].map((z) => (
            <mesh key={z} material={m.orange} position={[z, -0.03, 0.04]} rotation={[0.9, 0, z * 4]}>
              <capsuleGeometry args={[0.022, 0.08, 6, 12]} />
            </mesh>
          ))}
        </group>
      ))}
      <group ref={body}>
        <mesh material={m.charcoal} position={[0, -0.33, 0]} scale={[1, 1.12, 0.88]}>
          <sphereGeometry args={[0.6, 96, 64]} />
        </mesh>
        <mesh material={m.white} position={[0, -0.38, 0.12]} scale={[0.78, 1, 0.82]}>
          <sphereGeometry args={[0.56, 96, 64, PI / 2 - 0.9, 1.8, 0.6, 1.9]} />
        </mesh>
        {[
          [0, -0.18], [-0.13, -0.3], [0.13, -0.3], [0, -0.42], [-0.13, -0.54], [0.13, -0.54], [0, -0.66],
        ].map(([x, y]) => (
          <mesh key={`${x}${y}`} material={m.orange} position={[x, y, 0.5 - Math.abs(y + 0.4) * 0.15]} rotation={[0.25, 0, 0]} scale={[1, 0.65, 0.3]}>
            <sphereGeometry args={[0.075, 24, 12]} />
          </mesh>
        ))}
        {[wingL, wingR].map((ref, i) => {
          const s = i ? 1 : -1;
          return (
            <group key={i} ref={ref} position={[s * 0.52, 0.0, -0.02]}>
              <mesh material={m.white} position={[s * 0.06, -0.38, 0]} scale={[0.32, 1, 0.75]}>
                <sphereGeometry args={[0.46, 64, 32]} />
              </mesh>
              {[0, 1, 2].map((k) => (
                <mesh key={k} material={m.charcoal} position={[s * 0.1, -0.55 - k * 0.12, 0.1 - k * 0.03]} scale={[0.25, 0.35, 0.8]}>
                  <sphereGeometry args={[0.3, 32, 16]} />
                </mesh>
              ))}
            </group>
          );
        })}
      </group>
      <group ref={head} position={[0, 0.5, 0]}>
        <mesh material={m.charcoal} scale={[1.15, 0.9, 0.95]}>
          <sphereGeometry args={[0.52, 96, 64]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.24, 0.02, 0.36]} rotation={[0, s * 0.3, 0]}>
            <mesh material={m.white} scale={[1, 1, 0.32]}>
              <sphereGeometry args={[0.26, 64, 32]} />
            </mesh>
            <mesh material={m.orange} position={[0, 0, 0.07]}>
              <torusGeometry args={[0.16, 0.02, 16, 64]} />
            </mesh>
          </group>
        ))}
        <group ref={eyes}>
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.24, 0.02, 0.45]} rotation={[0, s * 0.3, 0]}>
              <mesh material={m.eyeOrange} scale={[1, 1, 0.35]}>
                <sphereGeometry args={[0.13, 48, 24]} />
              </mesh>
            </group>
          ))}
        </group>
        <group ref={pupils}>
          {[-1, 1].map((s) => (
            <mesh key={s} material={m.visor} position={[s * 0.235, 0.02, 0.5]} rotation={[0, s * 0.3, 0]} scale={[1, 1, 0.4]}>
              <sphereGeometry args={[0.06, 32, 16]} />
            </mesh>
          ))}
        </group>
        <mesh material={m.orange} position={[0, -0.14, 0.5]} rotation={[PI + 0.3, 0, 0]}>
          <coneGeometry args={[0.06, 0.18, 32]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={m.charcoal} position={[s * 0.42, 0.38, 0]} rotation={[0, 0, -s * 0.5]}>
            <coneGeometry args={[0.09, 0.3, 32]} />
          </mesh>
        ))}
        <mesh material={m.eyeOrange} position={[0, 0.38, 0.32]}>
          <sphereGeometry args={[0.025, 16, 8]} />
        </mesh>
      </group>
    </group>
  );
}

/* ======================================================================
   6. BYTE — intelligent robot working on a laptop
   ====================================================================== */
export function Byte() {
  const m = useMats();
  const rig = useRig(5);
  const head = useRef<G>(null);
  const eyes = useRef<G>(null);
  const handL = useRef<G>(null);
  const handR = useRef<G>(null);
  const lines = useRef<G>(null);
  const torso = useRef<G>(null);
  const codeRows = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({ w: 0.2 + ((i * 37) % 9) / 20, x: (i % 3) * 0.05, hot: i % 3 === 0 })),
    [],
  );

  useFrame((state, dt) => {
    const { t, ax, ay, blink, motion } = rig(state, dt);
    // Mostly focused on the screen; glances at the cursor every 6 s.
    const glance = pulse(t, 6, 2.2, 3);
    const h = head.current!;
    h.rotation.x = damp(h.rotation.x, 0.28 * (1 - glance) - ay * 0.3 * glance, 4, dt);
    h.rotation.y = damp(h.rotation.y, ax * 0.6 * glance + Math.sin(t * 0.7) * 0.05, 4, dt);
    eyes.current!.scale.y = blink;
    torso.current!.scale.y = 1 + Math.sin(t * 1.5) * 0.012 * motion;
    const typing = 1 - glance;
    handL.current!.position.y = -0.68 + Math.max(0, Math.sin(t * 18)) * 0.035 * typing * motion;
    handR.current!.position.y = -0.68 + Math.max(0, Math.sin(t * 18 + 2.1)) * 0.035 * typing * motion;
    // A celebratory fist pump on the "build passed" beat.
    const pump = pulse(t, 13, 1.4, 10) * motion;
    handR.current!.position.y += pump * 0.55;
    handR.current!.rotation.x = -pump * 0.8;
    lines.current!.position.y = ((t * 0.12) % 0.1) - 0.05;
  });

  return (
    <group position={[0, 0.05, 0]}>
      <RoundedBox args={[2.5, 0.1, 1.3]} radius={0.04} position={[0, -0.86, 0.1]} material={m.whiteSoft} />
      <mesh material={m.charcoal} position={[0, -1.15, 0.1]}>
        <cylinderGeometry args={[0.06, 0.1, 0.5, 24]} />
      </mesh>
      {/* Robot */}
      <group position={[0, 0, -0.45]}>
        <group ref={torso}>
          <RoundedBox args={[0.92, 0.82, 0.56]} radius={0.22} smoothness={6} position={[0, -0.28, 0]} material={m.white} />
          <RoundedBox args={[0.5, 0.3, 0.05]} radius={0.06} position={[0, -0.22, 0.28]} material={m.charcoal} />
          {[-0.12, 0, 0.12].map((x, i) => (
            <mesh key={x} material={i === 1 ? m.eyeOrange : m.codeWhite} position={[x, -0.22, 0.31]}>
              <circleGeometry args={[0.025, 24]} />
            </mesh>
          ))}
        </group>
        <mesh material={m.chrome} position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.14, 32]} />
        </mesh>
        <group ref={head} position={[0, 0.5, 0]}>
          <RoundedBox args={[0.82, 0.62, 0.62]} radius={0.26} smoothness={8} material={m.white} />
          <RoundedBox args={[0.64, 0.38, 0.06]} radius={0.12} smoothness={6} position={[0, 0, 0.3]} material={m.visor} />
          <group ref={eyes} position={[0, 0.02, 0.34]}>
            {[-0.14, 0.14].map((x) => (
              <mesh key={x} material={m.eye} position={[x, 0, 0]} rotation={[0, 0, PI / 2]}>
                <capsuleGeometry args={[0.04, 0.06, 8, 16]} />
              </mesh>
            ))}
          </group>
          {[-1, 1].map((s) => (
            <mesh key={s} material={m.orange} position={[s * 0.42, 0, 0]} rotation={[0, 0, (s * PI) / 2]}>
              <cylinderGeometry args={[0.13, 0.14, 0.08, 40]} />
            </mesh>
          ))}
          <mesh material={m.chrome} position={[0.18, 0.42, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 12]} />
          </mesh>
          <mesh material={m.orange} position={[0.18, 0.55, 0]}>
            <sphereGeometry args={[0.04, 24, 12]} />
          </mesh>
        </group>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.52, -0.08, 0]}>
            <mesh material={m.charcoal}>
              <sphereGeometry args={[0.12, 32, 16]} />
            </mesh>
            <mesh material={m.white} position={[s * 0.02, -0.18, 0.2]} rotation={[-1.05, 0, s * 0.1]}>
              <capsuleGeometry args={[0.075, 0.32, 10, 24]} />
            </mesh>
          </group>
        ))}
      </group>
      {[handL, handR].map((ref, i) => {
        const s = i ? 1 : -1;
        return (
          <group key={i} ref={ref} position={[s * 0.3, -0.68, 0.02]}>
            <mesh material={m.white} position={[0, 0, -0.18]} rotation={[-1.45, 0, 0]}>
              <capsuleGeometry args={[0.07, 0.22, 10, 24]} />
            </mesh>
            <RoundedBox args={[0.15, 0.06, 0.14]} radius={0.03} position={[0, -0.03, 0.02]} material={m.charcoal} />
          </group>
        );
      })}
      {/* Laptop, screen facing the robot */}
      <group position={[0, -0.8, 0.25]}>
        <RoundedBox args={[1.0, 0.04, 0.66]} radius={0.015} material={m.charcoal} />
        <RoundedBox args={[0.86, 0.01, 0.3]} radius={0.004} position={[0, 0.022, -0.06]} material={m.charcoalMatte} />
        <group position={[0, 0.02, -0.33]} rotation={[0.28, 0, 0]}>
          <RoundedBox args={[1.0, 0.66, 0.03]} radius={0.015} position={[0, 0.33, 0]} material={m.charcoal} />
          <mesh material={m.orange} position={[0, 0.34, 0.017]} rotation={[0, 0, PI / 4]}>
            <planeGeometry args={[0.07, 0.07]} />
          </mesh>
          <mesh position={[0, 0.33, -0.017]} rotation={[0, PI, 0]} material={m.screen}>
            <planeGeometry args={[0.92, 0.58]} />
          </mesh>
          <group ref={lines} position={[0, 0.33, -0.019]} rotation={[0, PI, 0]}>
            {codeRows.map((r, i) => (
              <mesh key={i} material={r.hot ? m.code : m.visor} position={[-0.38 + r.x + r.w / 2, 0.24 - i * 0.055, 0]}>
                <planeGeometry args={[r.w, 0.022]} />
              </mesh>
            ))}
          </group>
          <pointLight position={[0, 0.33, -0.25]} color="#ffb070" intensity={1.6} distance={1.6} />
        </group>
      </group>
      <group position={[0.92, -0.73, 0.25]}>
        <mesh material={m.orange}>
          <cylinderGeometry args={[0.09, 0.08, 0.17, 40]} />
        </mesh>
        <mesh material={m.orange} position={[0.1, 0, 0]} rotation={[PI / 2, 0, 0]}>
          <torusGeometry args={[0.045, 0.015, 12, 24]} />
        </mesh>
        <mesh material={m.charcoalMatte} position={[0, 0.086, 0]} rotation={[-PI / 2, 0, 0]}>
          <circleGeometry args={[0.075, 32]} />
        </mesh>
      </group>
    </group>
  );
}
