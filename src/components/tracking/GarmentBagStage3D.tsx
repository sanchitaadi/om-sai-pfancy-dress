"use client";

import { Environment, Lightformer, Sparkles } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const STOP_X = [-3.0, -1.8, -0.6, 0.6, 1.8, 3.0];

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function makeVelvetBagTexture(isCancelled: boolean): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  if (isCancelled) {
    grad.addColorStop(0, "#6E1835");
    grad.addColorStop(1, "#3E0A1D");
  } else {
    grad.addColorStop(0, "#124D61");
    grad.addColorStop(0.5, "#0B2E3B");
    grad.addColorStop(1, "#071E26");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Delicate quilted brocade diamond stitching
  ctx.strokeStyle = "rgba(248, 206, 107, 0.14)";
  ctx.lineWidth = 1.5;
  for (let y = -256; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.lineTo(0, y + 256);
    ctx.stroke();
  }

  // Tiny gold corner sparkle dots at diamond intersections
  ctx.fillStyle = "rgba(245, 183, 49, 0.25)";
  for (let y = 16; y < 256; y += 32) {
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSculptedGarmentBagGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Classic boutique sloped-shoulder garment carrier silhouette
  shape.moveTo(-0.42, -0.58);
  shape.lineTo(0.42, -0.58);
  shape.quadraticCurveTo(0.47, -0.58, 0.47, -0.51);
  shape.lineTo(0.47, 0.26);
  shape.quadraticCurveTo(0.47, 0.34, 0.39, 0.38);
  shape.lineTo(0.11, 0.54);
  shape.quadraticCurveTo(0, 0.58, -0.11, 0.54);
  shape.lineTo(-0.39, 0.38);
  shape.quadraticCurveTo(-0.47, 0.34, -0.47, 0.26);
  shape.lineTo(-0.47, -0.51);
  shape.quadraticCurveTo(-0.47, -0.58, -0.42, -0.58);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 5,
    curveSegments: 14,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function DeliveryConfetti({
  active,
  originX,
  burstKey,
}: {
  active: boolean;
  originX: number;
  burstKey: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const startTimeRef = useRef<number | null>(null);
  const lastBurstRef = useRef<number>(burstKey);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    const palette = ["#F8CE6B", "#F5B731", "#E63983", "#FBF7EE", "#22A3B8", "#C91F69"];
    return Array.from({ length: 56 }, (_, i) => ({
      vx: (seededUnit(i + 1) - 0.5) * 4.2,
      vy: 1.9 + seededUnit(i + 101) * 2.7,
      vz: (seededUnit(i + 201) - 0.5) * 1.6,
      rx: seededUnit(i + 301) * Math.PI,
      ry: seededUnit(i + 401) * Math.PI,
      spin: (seededUnit(i + 501) - 0.5) * 9,
      scale: 0.055 + seededUnit(i + 601) * 0.055,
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

    if (lastBurstRef.current !== burstKey) {
      lastBurstRef.current = burstKey;
      startTimeRef.current = null;
    }

    if (startTimeRef.current === null) {
      startTimeRef.current = state.clock.elapsedTime;
      particles.forEach((p, idx) => mesh.setColorAt(idx, p.color));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    const t = state.clock.elapsedTime - startTimeRef.current;
    if (t > 3.1) {
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    const fade = Math.max(0, 1 - Math.max(0, (t - 2.0) / 1.1));

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const flutter = Math.sin(t * 7 + i) * 0.14;
      const x = originX + p.vx * t * 0.65 + flutter * t * 0.35;
      const y = 0.28 + p.vy * t - 0.5 * 3.5 * t * t;
      const z = 0.38 + p.vz * t;
      dummy.position.set(x, y, z);
      dummy.rotation.set(p.rx + p.spin * t, p.ry + p.spin * 0.75 * t, 0);
      dummy.scale.setScalar(p.scale * fade);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, particles.length]} visible={false}>
      <planeGeometry args={[1, 0.58]} />
      <meshStandardMaterial
        side={THREE.DoubleSide}
        roughness={0.3}
        metalness={0.35}
      />
    </instancedMesh>
  );
}

function GarmentBagParcel({
  stepIndex,
  isDelivered,
  isCancelled,
  burstKey,
}: {
  stepIndex: number;
  isDelivered: boolean;
  isCancelled: boolean;
  burstKey: number;
}) {
  const clamped = Math.max(0, Math.min(STOP_X.length - 1, stepIndex));
  const targetX = STOP_X[clamped];

  const carriageRef = useRef<THREE.Group>(null);
  const bagPivotRef = useRef<THREE.Group>(null);
  const followLightRef = useRef<THREE.PointLight>(null);
  const activeHaloRef = useRef<THREE.Mesh>(null);
  const posXRef = useRef(STOP_X[0]);
  const velXRef = useRef(0);

  const bagGeo = useMemo(() => createSculptedGarmentBagGeometry(), []);
  const bagTexture = useMemo(() => makeVelvetBagTexture(isCancelled), [isCancelled]);

  useEffect(() => {
    return () => {
      bagGeo.dispose();
      bagTexture.dispose();
    };
  }, [bagGeo, bagTexture]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const diff = targetX - posXRef.current;
    velXRef.current = (velXRef.current + diff * 13 * dt) * Math.exp(-5.0 * dt);
    posXRef.current += velXRef.current * dt * 2.1;

    if (carriageRef.current) {
      carriageRef.current.position.x = posXRef.current;
    }
    if (followLightRef.current) {
      followLightRef.current.position.x = posXRef.current;
    }
    if (bagPivotRef.current) {
      const idleSway = Math.sin(state.clock.elapsedTime * 1.9) * 0.042;
      const motionLag = THREE.MathUtils.clamp(-velXRef.current * 0.3, -0.36, 0.36);
      bagPivotRef.current.rotation.z = idleSway + motionLag;
      bagPivotRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 1.05) * 0.16;
    }
    if (activeHaloRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 3.4) * 0.16;
      activeHaloRef.current.scale.setScalar(pulse);
    }
  });

  // Illuminated progress rail segment width from STOP_X[0] to active stop
  const progressLen = Math.max(0.05, targetX - STOP_X[0]);
  const progressCenter = STOP_X[0] + progressLen / 2;

  return (
    <group>
      {/* Dynamic Warm Golden Spotlight Tracking the Garment Bag */}
      <pointLight
        ref={followLightRef}
        position={[targetX, 1.5, 2.2]}
        intensity={2.8}
        distance={6.5}
        color="#FFD88A"
      />

      {/* Ambient Floating Golden Sparkles */}
      <Sparkles
        count={28}
        scale={[7.5, 2.6, 2.0]}
        size={1.9}
        speed={0.26}
        opacity={0.5}
        color="#F8CE6B"
        position={[0, 0.15, 0.3]}
      />

      {/* Base Brass Wardrobe Track Rail */}
      <mesh position={[0, 0.96, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.042, 0.042, 7.3, 24]} />
        <meshStandardMaterial color="#8E6015" metalness={0.82} roughness={0.32} />
      </mesh>

      {/* Illuminated Completed Progress Glow Sleeve on Rail */}
      {!isCancelled && clamped > 0 && (
        <mesh position={[progressCenter, 0.96, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.052, 0.052, progressLen, 20]} />
          <meshStandardMaterial
            color="#F8CE6B"
            emissive="#E89B1C"
            emissiveIntensity={0.65}
            metalness={0.9}
            roughness={0.16}
          />
        </mesh>
      )}

      {/* Ornate Brass End Finials */}
      {[-3.68, 3.68].map((x) => (
        <group key={x} position={[x, 0.96, 0]}>
          <mesh>
            <sphereGeometry args={[0.095, 18, 18]} />
            <meshStandardMaterial color="#F8CE6B" metalness={0.94} roughness={0.14} />
          </mesh>
          <mesh position={[x < 0 ? 0.11 : -0.11, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.065, 0.016, 10, 20]} />
            <meshStandardMaterial color="#E89B1C" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* 6 Sculpted Milestone Medallions on the Rail */}
      {STOP_X.map((x, idx) => {
        const reached = !isCancelled && idx <= clamped;
        const active = !isCancelled && idx === clamped;
        return (
          <group key={x} position={[x, 0.96, 0]}>
            <mesh>
              <torusGeometry args={[active ? 0.115 : 0.078, 0.025, 14, 24]} />
              <meshStandardMaterial
                color={active ? "#F8CE6B" : reached ? "#E63983" : "#1C4957"}
                emissive={active ? "#F5B731" : reached ? "#C91F69" : "#000000"}
                emissiveIntensity={active ? 0.9 : reached ? 0.35 : 0}
                metalness={0.82}
                roughness={0.2}
              />
            </mesh>
            {active && (
              <mesh ref={activeHaloRef}>
                <ringGeometry args={[0.14, 0.18, 24]} />
                <meshBasicMaterial
                  color="#F8CE6B"
                  transparent
                  opacity={0.45}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Travelling Sculpted Boutique Velvet Garment Bag */}
      <group ref={carriageRef} position={[STOP_X[0], 0.96, 0]}>
        {/* Brass Hook Ring */}
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.1, 0.024, 14, 24]} />
          <meshStandardMaterial color="#F8CE6B" metalness={0.95} roughness={0.14} />
        </mesh>

        <group ref={bagPivotRef} position={[0, -0.07, 0]}>
          {/* Curved Brass Hook Neck */}
          <mesh position={[0, -0.09, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.17, 12]} />
            <meshStandardMaterial color="#F5B731" metalness={0.92} roughness={0.18} />
          </mesh>

          {/* Sculpted Cushioned Velvet Carrier Body */}
          <mesh position={[0, -0.74, 0]} geometry={bagGeo}>
            <meshStandardMaterial
              map={bagTexture}
              roughness={0.58}
              metalness={0.14}
            />
          </mesh>

          {/* Rani Pink Festive Silk Trim Band + Double Gold Piping */}
          <mesh position={[0, -1.12, 0]}>
            <boxGeometry args={[1.03, 0.16, 0.28]} />
            <meshStandardMaterial
              color="#C91F69"
              emissive="#8A1247"
              emissiveIntensity={0.22}
              roughness={0.4}
              metalness={0.22}
            />
          </mesh>
          {[-1.035, -1.205].map((py) => (
            <mesh key={py} position={[0, py, 0]}>
              <boxGeometry args={[1.038, 0.022, 0.286]} />
              <meshStandardMaterial color="#F8CE6B" metalness={0.92} roughness={0.18} />
            </mesh>
          ))}

          {/* Gleaming Gold Vertical Zipper Track + Brass Zipper Pull */}
          <mesh position={[0, -0.72, 0.138]}>
            <boxGeometry args={[0.036, 1.06, 0.016]} />
            <meshStandardMaterial color="#F8CE6B" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, -0.34, 0.155]}>
            <boxGeometry args={[0.056, 0.09, 0.022]} />
            <meshStandardMaterial color="#F5B731" metalness={0.95} roughness={0.14} />
          </mesh>

          {/* Hanging Cream & Gold Om Sai Silk Luggage Tag */}
          <group position={[0.26, -0.52, 0.155]} rotation={[0, 0, -0.1]}>
            <mesh>
              <boxGeometry args={[0.27, 0.18, 0.016]} />
              <meshStandardMaterial color="#FBF7EE" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0, 0.01]}>
              <boxGeometry args={[0.23, 0.14, 0.004]} />
              <meshStandardMaterial color="#F4ECDC" roughness={0.65} />
            </mesh>
            <mesh position={[-0.07, 0.01, 0.014]}>
              <cylinderGeometry args={[0.026, 0.026, 0.01, 14]} />
              <meshStandardMaterial color="#E89B1C" metalness={0.82} roughness={0.2} />
            </mesh>
            <mesh position={[0.035, 0.02, 0.014]}>
              <boxGeometry args={[0.11, 0.018, 0.005]} />
              <meshStandardMaterial color="#0B2E3B" roughness={0.5} />
            </mesh>
            <mesh position={[0.035, -0.02, 0.014]}>
              <boxGeometry args={[0.085, 0.014, 0.005]} />
              <meshStandardMaterial color="#C91F69" roughness={0.5} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Festive Delivery Confetti Burst */}
      <DeliveryConfetti active={isDelivered} originX={targetX} burstKey={burstKey} />
    </group>
  );
}

export function GarmentBagStage3D({
  stepIndex,
  isDelivered,
  isCancelled,
  inView,
  burstKey = 0,
}: {
  stepIndex: number;
  isDelivered: boolean;
  isCancelled: boolean;
  inView: boolean;
  burstKey?: number;
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={inView ? "always" : "never"}
      camera={{ position: [0, 0.08, 5.15], fov: 34 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        alpha: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
      }}
    >
      <Environment resolution={128} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFE3A8"
          scale={[10, 3, 1]}
          position={[0, 4, 4]}
          rotation={[Math.PI / 4, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.6}
          color="#E63983"
          scale={4}
          position={[-5, 2, 2]}
          rotation={[0, Math.PI / 3, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.4}
          color="#1D8BA8"
          scale={4}
          position={[5, 2, 2]}
          rotation={[0, -Math.PI / 3, 0]}
        />
      </Environment>

      <ambientLight intensity={0.48} color="#fff2dc" />
      <directionalLight position={[3, 4, 5]} intensity={1.5} color="#ffdfa0" />
      <pointLight position={[-3.5, 2, 2.5]} intensity={1.15} color="#e63983" />
      <pointLight position={[3.2, -1, 2.5]} intensity={0.95} color="#1d6f8a" />

      <GarmentBagParcel
        stepIndex={stepIndex}
        isDelivered={isDelivered}
        isCancelled={isCancelled}
        burstKey={burstKey}
      />
    </Canvas>
  );
}
