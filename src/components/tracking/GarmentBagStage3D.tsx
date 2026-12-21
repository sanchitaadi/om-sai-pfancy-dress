"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const STOP_X = [-3.0, -1.8, -0.6, 0.6, 1.8, 3.0];

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function DeliveryConfetti({ active, originX }: { active: boolean; originX: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const startTimeRef = useRef<number | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    const palette = ["#F5B731", "#E63983", "#FBF7EE", "#1B6B82", "#E89B1C"];
    return Array.from({ length: 44 }, (_, i) => ({
      vx: (seededUnit(i + 1) - 0.5) * 3.4,
      vy: 1.8 + seededUnit(i + 101) * 2.4,
      vz: (seededUnit(i + 201) - 0.5) * 1.4,
      rx: seededUnit(i + 301) * Math.PI,
      ry: seededUnit(i + 401) * Math.PI,
      spin: (seededUnit(i + 501) - 0.5) * 8,
      scale: 0.05 + seededUnit(i + 601) * 0.05,
      color: new THREE.Color(palette[i % palette.length]),
    }));
  }, []);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    if (!active) {
      mesh.visible = false;
      startTimeRef.current = null;
      return;
    }

    if (startTimeRef.current === null) {
      startTimeRef.current = state.clock.elapsedTime;
      particles.forEach((p, idx) => mesh.setColorAt(idx, p.color));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    const t = state.clock.elapsedTime - startTimeRef.current;
    if (t > 2.9) {
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    const fade = Math.max(0, 1 - Math.max(0, (t - 1.9) / 1.0));

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const x = originX + p.vx * t * 0.65;
      const y = 0.25 + p.vy * t - 0.5 * 3.6 * t * t;
      const z = 0.35 + p.vz * t;
      dummy.position.set(x, y, z);
      dummy.rotation.set(p.rx + p.spin * t, p.ry + p.spin * 0.7 * t, 0);
      dummy.scale.setScalar(p.scale * fade);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, particles.length]} visible={false}>
      <planeGeometry args={[1, 0.55]} />
      <meshStandardMaterial
        side={THREE.DoubleSide}
        roughness={0.35}
        metalness={0.25}
      />
    </instancedMesh>
  );
}

function GarmentBagParcel({
  stepIndex,
  isDelivered,
  isCancelled,
}: {
  stepIndex: number;
  isDelivered: boolean;
  isCancelled: boolean;
}) {
  const clamped = Math.max(0, Math.min(STOP_X.length - 1, stepIndex));
  const targetX = STOP_X[clamped];

  const carriageRef = useRef<THREE.Group>(null);
  const bagPivotRef = useRef<THREE.Group>(null);
  const posXRef = useRef(STOP_X[0]);
  const velXRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const diff = targetX - posXRef.current;
    velXRef.current = (velXRef.current + diff * 14 * dt) * Math.exp(-5.5 * dt);
    posXRef.current += velXRef.current * dt * 2.2;

    if (carriageRef.current) {
      carriageRef.current.position.x = posXRef.current;
    }
    if (bagPivotRef.current) {
      const idleSway = Math.sin(state.clock.elapsedTime * 2.1) * 0.045;
      const motionLag = THREE.MathUtils.clamp(-velXRef.current * 0.28, -0.35, 0.35);
      bagPivotRef.current.rotation.z = idleSway + motionLag;
      bagPivotRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.14;
    }
  });

  return (
    <group>
      {/* Brass Wardrobe Rail Track */}
      <mesh position={[0, 0.92, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 7.2, 20]} />
        <meshStandardMaterial color="#E89B1C" metalness={0.78} roughness={0.24} />
      </mesh>

      {/* Brass End Finials */}
      {[-3.62, 3.62].map((x) => (
        <mesh key={x} position={[x, 0.92, 0]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial color="#F5B731" metalness={0.82} roughness={0.2} />
        </mesh>
      ))}

      {/* 6 Milestone Stop Beads on the Rail */}
      {STOP_X.map((x, idx) => {
        const reached = !isCancelled && idx <= clamped;
        const active = !isCancelled && idx === clamped;
        return (
          <group key={x} position={[x, 0.92, 0]}>
            <mesh>
              <torusGeometry args={[active ? 0.11 : 0.075, 0.025, 12, 24]} />
              <meshStandardMaterial
                color={active ? "#F5B731" : reached ? "#E63983" : "#2D5564"}
                emissive={active ? "#E89B1C" : "#000000"}
                emissiveIntensity={active ? 0.65 : 0}
                metalness={0.65}
                roughness={0.25}
              />
            </mesh>
          </group>
        );
      })}

      {/* Travelling Garment Bag Carriage */}
      <group ref={carriageRef} position={[STOP_X[0], 0.92, 0]}>
        {/* Brass Hook Ring */}
        <mesh position={[0, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.095, 0.024, 12, 20]} />
          <meshStandardMaterial color="#F5B731" metalness={0.85} roughness={0.2} />
        </mesh>

        <group ref={bagPivotRef} position={[0, -0.08, 0]}>
          {/* Hanger Hook Stem */}
          <mesh position={[0, -0.09, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.18, 10]} />
            <meshStandardMaterial color="#E89B1C" metalness={0.8} roughness={0.25} />
          </mesh>

          {/* Sloped Garment Bag Shoulders */}
          <mesh position={[0, -0.27, 0]} scale={[1.15, 0.48, 0.36]}>
            <coneGeometry args={[0.52, 0.55, 4]} />
            <meshStandardMaterial
              color={isCancelled ? "#7A1D3D" : "#114B5F"}
              roughness={0.68}
              metalness={0.08}
            />
          </mesh>

          {/* Main Velvet Garment Bag Body */}
          <mesh position={[0, -0.82, 0]}>
            <boxGeometry args={[0.84, 0.96, 0.24]} />
            <meshStandardMaterial
              color={isCancelled ? "#6B1A34" : "#0B2E3B"}
              roughness={0.72}
              metalness={0.08}
            />
          </mesh>

          {/* Rani Pink Festive Silk Trim Band */}
          <mesh position={[0, -1.16, 0.005]}>
            <boxGeometry args={[0.855, 0.16, 0.245]} />
            <meshStandardMaterial
              color="#C91F69"
              roughness={0.45}
              metalness={0.18}
            />
          </mesh>

          {/* Gold Vertical Zipper Track */}
          <mesh position={[0, -0.82, 0.125]}>
            <boxGeometry args={[0.032, 0.94, 0.014]} />
            <meshStandardMaterial color="#F5B731" metalness={0.82} roughness={0.22} />
          </mesh>

          {/* Ivory Order Tag Card */}
          <mesh position={[0.21, -0.58, 0.132]} rotation={[0, 0, -0.08]}>
            <boxGeometry args={[0.24, 0.15, 0.012]} />
            <meshStandardMaterial color="#FBF7EE" roughness={0.6} />
          </mesh>

          {/* Marigold Tag Seal */}
          <mesh position={[0.14, -0.58, 0.14]}>
            <cylinderGeometry args={[0.028, 0.028, 0.01, 14]} />
            <meshStandardMaterial color="#E89B1C" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      </group>

      {/* Short Delivery Celebration Burst */}
      <DeliveryConfetti active={isDelivered} originX={targetX} />
    </group>
  );
}

export function GarmentBagStage3D({
  stepIndex,
  isDelivered,
  isCancelled,
  inView,
}: {
  stepIndex: number;
  isDelivered: boolean;
  isCancelled: boolean;
  inView: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={inView ? "always" : "never"}
      camera={{ position: [0, 0.05, 5.2], fov: 34 }}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
    >
      <ambientLight intensity={0.75} color="#fff5e4" />
      <directionalLight position={[3, 4, 5]} intensity={1.45} color="#ffd99a" />
      <pointLight position={[-3.2, 2, 2.5]} intensity={1.1} color="#e63983" />
      <pointLight position={[2.8, -1, 2.5]} intensity={0.9} color="#1d6f8a" />
      <GarmentBagParcel
        stepIndex={stepIndex}
        isDelivered={isDelivered}
        isCancelled={isCancelled}
      />
    </Canvas>
  );
}
