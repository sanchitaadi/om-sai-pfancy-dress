"use client";

import { Environment, Lightformer, Sparkles } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

export interface RailOutfitMeta {
  id: string;
  name: string;
  category: string;
  rent: string;
  x: number;
  bodiceColor: string;
  skirtColor: string;
  trimColor: string;
  accentColor: string;
  silhouette: "lehenga" | "dhoti" | "kurta" | "sherwani" | "suit";
}

export const RAIL_OUTFITS: RailOutfitMeta[] = [
  {
    id: "krishna",
    name: "Bal Krishna Pitambar",
    category: "Mythological",
    rent: "₹350",
    x: -3.55,
    bodiceColor: "#0E4A5C",
    skirtColor: "#E89B1C",
    trimColor: "#F8CE6B",
    accentColor: "#1FA6A0",
    silhouette: "dhoti",
  },
  {
    id: "radha",
    name: "Radha Rani Mirror Lehenga",
    category: "Mythological",
    rent: "₹380",
    x: -2.13,
    bodiceColor: "#7F1042",
    skirtColor: "#C91F69",
    trimColor: "#F5B731",
    accentColor: "#FDF4E3",
    silhouette: "lehenga",
  },
  {
    id: "bhagat",
    name: "Shaheed Bhagat Singh",
    category: "Freedom Fighters",
    rent: "₹300",
    x: -0.71,
    bodiceColor: "#2C3037",
    skirtColor: "#F3EBDC",
    trimColor: "#D97724",
    accentColor: "#177E5C",
    silhouette: "kurta",
  },
  {
    id: "garba",
    name: "Kathiyawadi Garba Chaniya",
    category: "Folk Dance",
    rent: "₹450",
    x: 0.71,
    bodiceColor: "#0D3B4C",
    skirtColor: "#D81E68",
    trimColor: "#F5B731",
    accentColor: "#2097AD",
    silhouette: "lehenga",
  },
  {
    id: "maratha",
    name: "Royal Maratha Angarkha",
    category: "Historical & Royal",
    rent: "₹500",
    x: 2.13,
    bodiceColor: "#5C0D30",
    skirtColor: "#F8F1E3",
    trimColor: "#E89B1C",
    accentColor: "#C91F69",
    silhouette: "sherwani",
  },
  {
    id: "isro",
    name: "ISRO Space Explorer",
    category: "Professions",
    rent: "₹400",
    x: 3.55,
    bodiceColor: "#F2ECE0",
    skirtColor: "#EAE3D5",
    trimColor: "#1B6B82",
    accentColor: "#E89B1C",
    silhouette: "suit",
  },
];

// ---------------------------------------------------------------------------
// Procedural Fabric & Stage Textures (CanvasTexture — zero external assets)
// ---------------------------------------------------------------------------
function makeFabricTexture(
  kind: "krishna" | "radha" | "garba" | "bhagat" | "maratha" | "isro" | "stageWood"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  if (kind === "stageWood") {
    ctx.fillStyle = "#081C24";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? "rgba(255,215,150,0.035)" : "rgba(0,0,0,0.18)";
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(0, y + 30, 256, 2);
    }
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = "rgba(232,155,28,0.025)";
      ctx.fillRect((i * 43) % 256, (i * 19) % 256, 48, 2);
    }
  } else if (kind === "krishna") {
    // Rich marigold silk weave with golden zari border & subtle vertical sheen
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#F5B731");
    grad.addColorStop(0.76, "#E39112");
    grad.addColorStop(0.82, "#B96907");
    grad.addColorStop(0.88, "#FCE192");
    grad.addColorStop(0.95, "#C91F69");
    grad.addColorStop(1, "#F5B731");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = "rgba(255, 245, 210, 0.14)";
      ctx.fillRect(x, 0, 4, 210);
      ctx.fillStyle = "rgba(120, 60, 0, 0.16)";
      ctx.fillRect(x + 8, 0, 4, 210);
    }
    // Gold zari diamond motifs near hem
    ctx.fillStyle = "#FFF0B8";
    for (let x = 8; x < 256; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 214);
      ctx.lineTo(x + 5, 222);
      ctx.lineTo(x, 230);
      ctx.lineTo(x - 5, 222);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === "radha") {
    // Rani pink bridal silk with gold brocade zig-zag & mirror shisha dots
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#A81353");
    grad.addColorStop(0.7, "#D1226E");
    grad.addColorStop(0.82, "#8A1247");
    grad.addColorStop(0.87, "#F5B731");
    grad.addColorStop(0.94, "#FFE18B");
    grad.addColorStop(1, "#B97209");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Subtle vertical pleat shading
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      ctx.fillRect(x, 0, 5, 216);
      ctx.fillStyle = "rgba(255,210,230,0.12)";
      ctx.fillRect(x + 6, 0, 3, 216);
    }
    // Sparkling gold & mirror motifs across the flare
    for (let y = 40; y < 200; y += 36) {
      for (let x = (y % 72 === 0 ? 12 : 28); x < 256; x += 32) {
        ctx.fillStyle = "#F8CE6B";
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFDF8";
        ctx.beginPath();
        ctx.arc(x, y, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === "garba") {
    // Multi-tiered Kathiyawadi Garba bandhani & mirror work
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#114B5F");
    grad.addColorStop(0.26, "#15637A");
    grad.addColorStop(0.28, "#F5B731");
    grad.addColorStop(0.32, "#C91F69");
    grad.addColorStop(0.68, "#E63983");
    grad.addColorStop(0.72, "#F5B731");
    grad.addColorStop(0.76, "#0B2E3B");
    grad.addColorStop(0.92, "#E89B1C");
    grad.addColorStop(1, "#F8CE6B");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Shisha mirror diamonds
    for (let y = 24; y < 236; y += 28) {
      for (let x = 10; x < 256; x += 24) {
        ctx.strokeStyle = "#F8CE6B";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y - 5);
        ctx.lineTo(x + 5, y);
        ctx.lineTo(x, y + 5);
        ctx.lineTo(x - 5, y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = "#E6FAFF";
        ctx.fill();
      }
    }
  } else if (kind === "maratha") {
    // Royal deep plum-crimson velvet with gold brocade filigree
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#520A2A");
    grad.addColorStop(0.78, "#72113C");
    grad.addColorStop(0.86, "#E89B1C");
    grad.addColorStop(0.93, "#F8CE6B");
    grad.addColorStop(1, "#520A2A");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "rgba(245, 183, 49, 0.28)";
    for (let y = 22; y < 210; y += 30) {
      for (let x = (y % 60 === 0 ? 14 : 30); x < 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 4, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 4, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (kind === "bhagat") {
    // Heritage textured charcoal wool waistcoat weave
    ctx.fillStyle = "#2E333B";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.12)";
      ctx.fillRect(0, y, 256, 3);
    }
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = "rgba(217, 178, 111, 0.04)";
      ctx.fillRect(x, 0, 2, 256);
    }
  } else {
    // ISRO Space Suit quilted technical fabric with teal & gold seam lines
    ctx.fillStyle = "#F4EFE4";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(17, 75, 95, 0.16)";
    ctx.lineWidth = 2;
    for (let y = 24; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.fillStyle = "#E89B1C";
    ctx.fillRect(0, 224, 256, 10);
    ctx.fillStyle = "#114B5F";
    ctx.fillRect(0, 236, 256, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Sculpted Pleated Lathe Geometry (true undulating cloth folds, not bare cones!)
// ---------------------------------------------------------------------------
function createPleatedSkirtGeometry(
  topRadius: number,
  bottomRadius: number,
  height: number,
  pleatCount: number,
  pleatDepth: number,
  squashZ = 0.64
): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  const rows = 14;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    // Graceful bell flare curve (cinched waist -> sweeping stage hem)
    const curve = Math.pow(t, 1.18);
    const r = THREE.MathUtils.lerp(topRadius, bottomRadius, curve);
    const y = (1 - t) * height - height / 2;
    points.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(points, 56);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const radius = Math.hypot(x, z);
    // Pleats deepen progressively from waist (top) to hem (bottom)
    const tFromTop = THREE.MathUtils.clamp((height / 2 - y) / height, 0, 1);
    const pleatWave = Math.sin(angle * pleatCount) * pleatDepth * Math.pow(tFromTop, 1.1);
    const newR = radius + pleatWave;
    pos.setX(i, Math.cos(angle) * newR);
    pos.setZ(i, Math.sin(angle) * newR * squashZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function createTailoredTorsoGeometry(
  shoulderR: number,
  waistR: number,
  height: number,
  squashZ = 0.56
): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [
    new THREE.Vector2(waistR * 0.98, -height / 2),
    new THREE.Vector2(waistR * 0.92, -height * 0.22),
    new THREE.Vector2(shoulderR * 0.92, height * 0.18),
    new THREE.Vector2(shoulderR, height * 0.42),
    new THREE.Vector2(shoulderR * 0.52, height / 2),
  ];
  const geo = new THREE.LatheGeometry(points, 32);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, pos.getZ(i) * squashZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function createArchedHangerGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, -0.34, 0),
    new THREE.Vector3(-0.24, -0.2, 0.015),
    new THREE.Vector3(0, -0.15, 0.02),
    new THREE.Vector3(0.24, -0.2, 0.015),
    new THREE.Vector3(0.46, -0.34, 0),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.024, 10, false);
}

function makeSpotlightBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "rgba(255,255,255,0.65)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.22)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function PearlNecklaceArc({
  y = -0.41,
  z = 0.175,
  width = 0.16,
  drop = 0.15,
  beads = 9,
  color = "#FFFDF6",
  pendantColor,
}: {
  y?: number;
  z?: number;
  width?: number;
  drop?: number;
  beads?: number;
  color?: string;
  pendantColor?: string;
}) {
  const positions = useMemo(() => {
    return Array.from({ length: beads }, (_, i) => {
      const t = i / (beads - 1); // 0..1
      const u = (t - 0.5) * 2; // -1..1
      const bx = u * width;
      const by = y - (1 - u * u) * drop;
      const bz = z + (1 - u * u) * 0.025;
      return [bx, by, bz] as [number, number, number];
    });
  }, [beads, drop, width, y, z]);

  return (
    <group>
      {positions.map((pos, i) => (
        <mesh key={i} position={pos}>
          <sphereGeometry args={[0.02, 10, 10]} />
          <meshStandardMaterial color={color} roughness={0.18} metalness={0.2} />
        </mesh>
      ))}
      {pendantColor && (
        <mesh position={[0, y - drop - 0.032, z + 0.032]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.042, 0.042, 0.018]} />
          <meshStandardMaterial color={pendantColor} metalness={0.85} roughness={0.18} />
        </mesh>
      )}
    </group>
  );
}

function TailoredSleeve({
  side,
  color,
  cuffColor,
  length = 0.36,
  y = -0.55,
  x = 0.3,
  angle = 0.22,
}: {
  side: -1 | 1;
  color: string;
  cuffColor?: string;
  length?: number;
  y?: number;
  x?: number;
  angle?: number;
}) {
  return (
    <group position={[side * x, y, 0]} rotation={[0, 0, side * -angle]}>
      {/* Smooth rounded shoulder cap */}
      <mesh position={[0, length / 2, 0]} scale={[1, 0.72, 0.8]}>
        <sphereGeometry args={[0.088, 12, 12]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh scale={[1, 1, 0.8]}>
        <cylinderGeometry args={[0.084, 0.072, length, 14]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {cuffColor && (
        <mesh position={[0, -length / 2 + 0.015, 0]} scale={[1, 1, 0.8]}>
          <cylinderGeometry args={[0.075, 0.078, 0.05, 14]} />
          <meshStandardMaterial color={cuffColor} metalness={0.86} roughness={0.2} />
        </mesh>
      )}
    </group>
  );
}

function createDupattaDrapeGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, -0.35, 0.13),
    new THREE.Vector3(-0.07, -0.58, 0.21),
    new THREE.Vector3(0.12, -0.9, 0.22),
    new THREE.Vector3(0.24, -1.28, 0.21),
    new THREE.Vector3(0.28, -1.64, 0.16),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.056, 8, false);
}

// ---------------------------------------------------------------------------
// Single Hanging Costume With Damped Pendulum Physics & Bespoke Craft Details
// ---------------------------------------------------------------------------
function HangingOutfit({
  outfit,
  index,
  isHovered,
  onHover,
  sharedGeos,
  textures,
}: {
  outfit: RailOutfitMeta;
  index: number;
  isHovered: boolean;
  onHover: (outfit: RailOutfitMeta | null) => void;
  sharedGeos: {
    hanger: THREE.TubeGeometry;
    torsoFitted: THREE.BufferGeometry;
    torsoBroad: THREE.BufferGeometry;
    skirtLehenga: THREE.BufferGeometry;
    skirtDhoti: THREE.BufferGeometry;
    skirtSherwani: THREE.BufferGeometry;
    dupatta: THREE.TubeGeometry;
  };
  textures: Record<
    "krishna" | "radha" | "garba" | "bhagat" | "maratha" | "isro" | "stageWood",
    THREE.CanvasTexture
  >;
}) {
  const pivotRef = useRef<THREE.Group>(null);
  const angleRef = useRef(0);
  const velocityRef = useRef(0);
  const wasHoveredRef = useRef(false);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    if (isHovered && !wasHoveredRef.current) {
      velocityRef.current += (index % 2 === 0 ? 1 : -1) * 1.55;
    }
    wasHoveredRef.current = isHovered;

    const breeze =
      Math.sin(state.clock.elapsedTime * 1.1 + index * 1.4) *
      (isHovered ? 0.055 : 0.016);
    const accel = -14.0 * (angleRef.current - breeze) - 3.0 * velocityRef.current;
    velocityRef.current += accel * dt;
    angleRef.current += velocityRef.current * dt;

    if (pivotRef.current) {
      pivotRef.current.rotation.z = angleRef.current;
      pivotRef.current.rotation.y = THREE.MathUtils.lerp(
        pivotRef.current.rotation.y,
        isHovered ? 0.28 : Math.sin(state.clock.elapsedTime * 0.55 + index) * 0.06,
        dt * 4.8
      );
      pivotRef.current.position.y = THREE.MathUtils.lerp(
        pivotRef.current.position.y,
        isHovered ? -0.01 : -0.05,
        dt * 6
      );
    }
  });

  const emissiveBoost = isHovered ? 0.24 : 0.03;

  return (
    <group
      position={[outfit.x, 1.58, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHover(outfit);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
        onHover(null);
      }}
    >
      {/* Polished Brass Hanger Ring Wrapping the Rail */}
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.078, 0.02, 12, 24]} />
        <meshStandardMaterial color="#F8CE6B" metalness={0.92} roughness={0.16} />
      </mesh>

      {/* Swinging Garment Pivot */}
      <group ref={pivotRef} position={[0, -0.05, 0]}>
        {/* Brass Hook Neck */}
        <mesh position={[0, -0.09, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.16, 10]} />
          <meshStandardMaterial color="#F5B731" metalness={0.9} roughness={0.18} />
        </mesh>

        {/* Curved Mahogany & Brass Boutique Hanger */}
        <mesh geometry={sharedGeos.hanger}>
          <meshStandardMaterial color="#6B3A19" roughness={0.34} metalness={0.18} />
        </mesh>
        {/* Brass Hanger Shoulder Caps */}
        {[-0.45, 0.45].map((capX) => (
          <mesh key={capX} position={[capX, -0.34, 0]}>
            <sphereGeometry args={[0.028, 10, 10]} />
            <meshStandardMaterial color="#F5B731" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}

        {/* Hanging Ivory Boutique Wardrobe Tag on Hanger */}
        <group position={[0.16, -0.22, 0.045]} rotation={[0, 0, -0.18]}>
          <mesh>
            <boxGeometry args={[0.1, 0.14, 0.008]} />
            <meshStandardMaterial color="#FBF7EE" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.035, 0.006]}>
            <circleGeometry args={[0.016, 10]} />
            <meshStandardMaterial color="#E89B1C" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>

        {/* ================= 1. BAL KRISHNA PITAMBAR ================= */}
        {outfit.id === "krishna" && (
          <group>
            {/* Peacock-Velvet Fitted Kurta Bodice */}
            <mesh position={[0, -0.64, 0]} geometry={sharedGeos.torsoFitted}>
              <meshStandardMaterial
                color="#0F4C5E"
                emissive="#0F4C5E"
                emissiveIntensity={emissiveBoost}
                roughness={0.58}
                metalness={0.12}
              />
            </mesh>
            {/* Pleated Marigold Pitambar Silk Dhoti */}
            <mesh position={[0, -1.38, 0]} geometry={sharedGeos.skirtDhoti}>
              <meshStandardMaterial
                map={textures.krishna}
                emissive="#E89B1C"
                emissiveIntensity={emissiveBoost * 0.6}
                roughness={0.42}
                metalness={0.16}
              />
            </mesh>
            {/* Flowing Golden Waist Kamarbandh */}
            <mesh position={[0, -0.92, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.62, 1]}>
              <torusGeometry args={[0.25, 0.042, 12, 28]} />
              <meshStandardMaterial color="#F5B731" metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Pearl Mala Necklace (Beaded U-Arc with Golden Pendant) */}
            <PearlNecklaceArc y={-0.39} z={0.17} width={0.15} drop={0.18} beads={11} pendantColor="#F5B731" />
            {/* Miniature Golden Mukut Crown + Morpankh Feather at Collar */}
            <group position={[0, -0.24, 0.08]}>
              <mesh>
                <cylinderGeometry args={[0.11, 0.085, 0.13, 8]} />
                <meshStandardMaterial color="#F5B731" metalness={0.9} roughness={0.18} />
              </mesh>
              <mesh position={[0.06, 0.12, 0.02]} rotation={[0, 0, -0.35]} scale={[0.55, 1.35, 0.25]}>
                <sphereGeometry args={[0.075, 12, 12]} />
                <meshStandardMaterial color="#18A999" metalness={0.45} roughness={0.25} />
              </mesh>
              <mesh position={[0.07, 0.14, 0.04]} scale={[0.35, 0.65, 0.2]}>
                <sphereGeometry args={[0.045, 10, 10]} />
                <meshStandardMaterial color="#0B2E3B" emissive="#1D6F8A" emissiveIntensity={0.6} />
              </mesh>
            </group>
            {/* Tailored Silk Sleeves with Gold Cuff */}
            {([-1, 1] as const).map((side) => (
              <TailoredSleeve key={side} side={side} color="#0F4C5E" cuffColor="#F5B731" length={0.34} y={-0.55} x={0.29} angle={0.2} />
            ))}
          </group>
        )}

        {/* ================= 2. RADHA RANI MIRROR LEHENGA ================= */}
        {outfit.id === "radha" && (
          <group>
            {/* Royal Rani Velvet Choli */}
            <mesh position={[0, -0.6, 0]} geometry={sharedGeos.torsoFitted}>
              <meshStandardMaterial
                color="#8A1247"
                emissive="#C91F69"
                emissiveIntensity={emissiveBoost * 0.7}
                roughness={0.52}
                metalness={0.12}
              />
            </mesh>
            {/* 18-Pleat Mirror-Work Bridal Lehenga Skirt */}
            <mesh position={[0, -1.4, 0]} geometry={sharedGeos.skirtLehenga}>
              <meshStandardMaterial
                map={textures.radha}
                emissive="#C91F69"
                emissiveIntensity={emissiveBoost * 0.55}
                roughness={0.42}
                metalness={0.2}
              />
            </mesh>
            {/* Sculpted Curved Ivory-Gold Odhani Dupatta */}
            <mesh geometry={sharedGeos.dupatta} scale={[0.92, 1, 0.16]}>
              <meshStandardMaterial
                color="#FBF2DF"
                emissive="#F5B731"
                emissiveIntensity={isHovered ? 0.18 : 0.05}
                roughness={0.35}
                metalness={0.22}
                transparent
                opacity={0.92}
              />
            </mesh>
            {/* Gold Zari Waist Belt + Delicate Kundan Necklace */}
            <mesh position={[0, -0.89, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.62, 1]}>
              <torusGeometry args={[0.25, 0.036, 10, 24]} />
              <meshStandardMaterial color="#F8CE6B" metalness={0.88} roughness={0.2} />
            </mesh>
            <PearlNecklaceArc y={-0.38} z={0.17} width={0.13} drop={0.1} beads={7} color="#F8CE6B" />
            {/* Tailored Sleeves */}
            {([-1, 1] as const).map((side) => (
              <TailoredSleeve key={side} side={side} color="#8A1247" cuffColor="#F5B731" length={0.32} y={-0.53} x={0.29} angle={0.19} />
            ))}
          </group>
        )}

        {/* ================= 3. SHAHEED BHAGAT SINGH ================= */}
        {outfit.id === "bhagat" && (
          <group>
            {/* Crisp Khadi Shirt + Textured Wool Waistcoat */}
            <mesh position={[0, -0.65, 0]} geometry={sharedGeos.torsoBroad}>
              <meshStandardMaterial
                map={textures.bhagat}
                emissive="#3A404B"
                emissiveIntensity={emissiveBoost * 0.6}
                roughness={0.78}
              />
            </mesh>
            {/* Ivory Shirt V-Neck Collar Peek */}
            <mesh position={[0, -0.44, 0.165]}>
              <coneGeometry args={[0.13, 0.24, 3]} />
              <meshStandardMaterial color="#FBF7EE" roughness={0.65} />
            </mesh>
            {/* Brass Waistcoat Buttons */}
            {[-0.58, -0.68, -0.78, -0.88].map((by) => (
              <mesh key={by} position={[0, by, 0.175]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshStandardMaterial color="#E89B1C" metalness={0.85} roughness={0.22} />
              </mesh>
            ))}
            {/* Tailored Khadi Trousers */}
            {[-0.125, 0.125].map((lx) => (
              <mesh key={lx} position={[lx, -1.42, 0]} scale={[1, 1, 0.72]}>
                <cylinderGeometry args={[0.115, 0.095, 0.96, 14]} />
                <meshStandardMaterial color="#F2E9D8" roughness={0.7} />
              </mesh>
            ))}
            {/* Rolled Khadi Shirt Sleeves */}
            {([-1, 1] as const).map((side) => (
              <TailoredSleeve key={side} side={side} color="#F7F1E4" length={0.5} y={-0.63} x={0.32} angle={0.15} />
            ))}
            {/* Saffron-White-Green Tricolour Stole */}
            <group position={[0.04, -0.68, 0.19]} rotation={[0, 0, 0.42]}>
              <mesh position={[-0.032, 0, 0]}>
                <boxGeometry args={[0.032, 0.72, 0.018]} />
                <meshStandardMaterial color="#E87A1C" roughness={0.55} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.032, 0.72, 0.018]} />
                <meshStandardMaterial color="#FBF7EE" roughness={0.55} />
              </mesh>
              <mesh position={[0.032, 0, 0]}>
                <boxGeometry args={[0.032, 0.72, 0.018]} />
                <meshStandardMaterial color="#177E5C" roughness={0.55} />
              </mesh>
            </group>
            {/* Iconic Warm Tan Felt Trilby Hat Perched on Hanger Neck */}
            <group position={[-0.02, -0.21, 0.06]} rotation={[0.14, 0.22, 0.14]}>
              <mesh scale={[1.28, 0.15, 1.0]}>
                <cylinderGeometry args={[0.21, 0.23, 0.08, 22]} />
                <meshStandardMaterial color="#9E774E" roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.07, 0]} scale={[1.06, 1, 0.86]}>
                <cylinderGeometry args={[0.115, 0.148, 0.14, 20]} />
                <meshStandardMaterial color="#87633E" roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.022, 0]} scale={[1.08, 1, 0.88]}>
                <cylinderGeometry args={[0.144, 0.148, 0.034, 20]} />
                <meshStandardMaterial color="#231B15" roughness={0.5} />
              </mesh>
            </group>
          </group>
        )}

        {/* ================= 4. KATHIYAWADI GARBA CHANIYA ================= */}
        {outfit.id === "garba" && (
          <group>
            {/* Peacock Mirror-Work Choli */}
            <mesh position={[0, -0.6, 0]} geometry={sharedGeos.torsoFitted}>
              <meshStandardMaterial
                color="#0C3E4F"
                emissive="#1B6B82"
                emissiveIntensity={emissiveBoost * 0.75}
                roughness={0.48}
                metalness={0.18}
              />
            </mesh>
            {/* Vivid Bandhani & Mirror-Work Flared Chaniya */}
            <mesh position={[0, -1.4, 0]} geometry={sharedGeos.skirtLehenga}>
              <meshStandardMaterial
                map={textures.garba}
                emissive="#E63983"
                emissiveIntensity={emissiveBoost * 0.5}
                roughness={0.38}
                metalness={0.26}
              />
            </mesh>
            {/* Sculpted Teal-Gold Dupatta */}
            <mesh geometry={sharedGeos.dupatta} scale={[0.92, 1, 0.16]}>
              <meshStandardMaterial
                color="#18778F"
                emissive="#1B6B82"
                emissiveIntensity={isHovered ? 0.25 : 0.06}
                roughness={0.42}
                metalness={0.2}
              />
            </mesh>
            {/* Kodi-Shell Waist Trim + Oxidised Silver Choker */}
            <mesh position={[0, -0.89, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.62, 1]}>
              <torusGeometry args={[0.25, 0.038, 10, 24]} />
              <meshStandardMaterial color="#FBF7EE" roughness={0.35} metalness={0.15} />
            </mesh>
            <PearlNecklaceArc y={-0.38} z={0.17} width={0.13} drop={0.1} beads={7} color="#E2ECF0" />
            {/* Short Festive Sleeves */}
            {([-1, 1] as const).map((side) => (
              <TailoredSleeve key={side} side={side} color="#0C3E4F" cuffColor="#F5B731" length={0.32} y={-0.53} x={0.29} angle={0.19} />
            ))}
          </group>
        )}

        {/* ================= 5. ROYAL MARATHA ANGARKHA ================= */}
        {outfit.id === "maratha" && (
          <group>
            {/* Deep Wine-Velvet Brocade Sherwani Upper */}
            <mesh position={[0, -0.64, 0]} geometry={sharedGeos.torsoBroad}>
              <meshStandardMaterial
                map={textures.maratha}
                emissive="#7A103E"
                emissiveIntensity={emissiveBoost * 0.7}
                roughness={0.5}
                metalness={0.2}
              />
            </mesh>
            {/* Pleated Royal Velvet Lower Skirt */}
            <mesh position={[0, -1.36, 0]} geometry={sharedGeos.skirtSherwani}>
              <meshStandardMaterial
                map={textures.maratha}
                emissive="#7A103E"
                emissiveIntensity={emissiveBoost * 0.5}
                roughness={0.5}
                metalness={0.2}
              />
            </mesh>
            {/* Gold Mandarin Collar & Brocade Placket */}
            <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.7, 1]}>
              <torusGeometry args={[0.145, 0.032, 10, 20]} />
              <meshStandardMaterial color="#F5B731" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0, -0.84, 0.18]}>
              <boxGeometry args={[0.045, 0.9, 0.02]} />
              <meshStandardMaterial color="#F5B731" metalness={0.88} roughness={0.2} />
            </mesh>
            {/* Layered Royal Pearl Kantha Necklace (Beaded U-Arc) */}
            <PearlNecklaceArc y={-0.39} z={0.18} width={0.15} drop={0.16} beads={11} pendantColor="#C91F69" />
            {/* Ivory Silk Stole */}
            <mesh geometry={sharedGeos.dupatta} position={[-0.08, 0.04, 0.02]} scale={[0.85, 0.95, 0.16]}>
              <meshStandardMaterial color="#FBF7EE" roughness={0.45} metalness={0.1} />
            </mesh>
            {/* Full Royal Sleeves */}
            {([-1, 1] as const).map((side) => (
              <TailoredSleeve key={side} side={side} color="#5C0D30" cuffColor="#F5B731" length={0.54} y={-0.63} x={0.32} angle={0.15} />
            ))}
          </group>
        )}

        {/* ================= 6. ISRO SPACE EXPLORER ================= */}
        {outfit.id === "isro" && (
          <group>
            {/* Quilted Ivory Flight Suit Torso */}
            <mesh position={[0, -0.65, 0]} geometry={sharedGeos.torsoBroad}>
              <meshStandardMaterial
                map={textures.isro}
                emissive="#FBF7EE"
                emissiveIntensity={emissiveBoost * 0.35}
                roughness={0.5}
                metalness={0.08}
              />
            </mesh>
            {/* Flight Trousers */}
            {[-0.13, 0.13].map((lx) => (
              <mesh key={lx} position={[lx, -1.42, 0]} scale={[1, 1, 0.75]}>
                <cylinderGeometry args={[0.12, 0.1, 0.96, 14]} />
                <meshStandardMaterial map={textures.isro} roughness={0.5} />
              </mesh>
            ))}
            {/* Peacock-Teal Mission Harness Straps & Belt */}
            {[-0.12, 0.12].map((sx) => (
              <mesh key={sx} position={[sx, -0.64, 0.165]}>
                <boxGeometry args={[0.042, 0.58, 0.022]} />
                <meshStandardMaterial color="#114B5F" roughness={0.45} metalness={0.2} />
              </mesh>
            ))}
            <mesh position={[0, -0.92, 0.02]} scale={[1.05, 1, 0.64]}>
              <cylinderGeometry args={[0.255, 0.255, 0.07, 18]} />
              <meshStandardMaterial color="#114B5F" roughness={0.4} metalness={0.25} />
            </mesh>
            {/* Metallic Gold Belt Buckle & Chest Mission Patch */}
            <mesh position={[0, -0.92, 0.185]}>
              <boxGeometry args={[0.1, 0.08, 0.025]} />
              <meshStandardMaterial color="#F5B731" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0.12, -0.54, 0.185]}>
              <circleGeometry args={[0.045, 16]} />
              <meshStandardMaterial color="#E89B1C" metalness={0.78} roughness={0.22} />
            </mesh>
            {/* Sleeves with Gold Mission Stripes */}
            {([-1, 1] as const).map((side) => (
              <TailoredSleeve key={side} side={side} color="#F2ECE0" cuffColor="#E89B1C" length={0.52} y={-0.63} x={0.32} angle={0.15} />
            ))}
            {/* Glossy Mini Visor Helmet Perched on Collar */}
            <group position={[0, -0.24, 0.06]}>
              <mesh>
                <sphereGeometry args={[0.145, 20, 20]} />
                <meshStandardMaterial color="#FBF7EE" roughness={0.22} metalness={0.18} />
              </mesh>
              <mesh position={[0, -0.005, 0.075]} scale={[0.92, 0.66, 0.65]}>
                <sphereGeometry args={[0.115, 18, 18]} />
                <meshStandardMaterial color="#E89B1C" metalness={0.95} roughness={0.08} />
              </mesh>
            </group>
          </group>
        )}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Complete Theatre Wardrobe Stage (Ornate Brass Rack + Spotlights + Motes)
// ---------------------------------------------------------------------------
function RollingWardrobeStage({
  scrollProgressRef,
  hoveredId,
  onHover,
}: {
  scrollProgressRef: MutableRefObject<number>;
  hoveredId: string | null;
  onHover: (outfit: RailOutfitMeta | null) => void;
}) {
  const railGroupRef = useRef<THREE.Group>(null);
  const focusLightRef = useRef<THREE.PointLight>(null);
  const currentShiftRef = useRef(0.55);

  const sharedGeos = useMemo(
    () => ({
      hanger: createArchedHangerGeometry(),
      torsoFitted: createTailoredTorsoGeometry(0.32, 0.21, 0.56, 0.56),
      torsoBroad: createTailoredTorsoGeometry(0.35, 0.25, 0.6, 0.58),
      skirtLehenga: createPleatedSkirtGeometry(0.24, 0.66, 1.04, 18, 0.048, 0.62),
      skirtDhoti: createPleatedSkirtGeometry(0.25, 0.44, 0.96, 12, 0.036, 0.62),
      skirtSherwani: createPleatedSkirtGeometry(0.25, 0.48, 0.94, 14, 0.032, 0.6),
      dupatta: createDupattaDrapeGeometry(),
    }),
    []
  );

  const textures = useMemo(
    () => ({
      krishna: makeFabricTexture("krishna"),
      radha: makeFabricTexture("radha"),
      garba: makeFabricTexture("garba"),
      bhagat: makeFabricTexture("bhagat"),
      maratha: makeFabricTexture("maratha"),
      isro: makeFabricTexture("isro"),
      stageWood: makeFabricTexture("stageWood"),
    }),
    []
  );

  const beamAlphaTex = useMemo(() => makeSpotlightBeamTexture(), []);

  useEffect(() => {
    return () => {
      Object.values(sharedGeos).forEach((g) => g.dispose());
      Object.values(textures).forEach((t) => t.dispose());
      beamAlphaTex.dispose();
    };
  }, [sharedGeos, textures, beamAlphaTex]);

  const hoveredOutfit = RAIL_OUTFITS.find((o) => o.id === hoveredId) ?? null;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetX = THREE.MathUtils.lerp(0.65, -1.55, scrollProgressRef.current);
    currentShiftRef.current = THREE.MathUtils.lerp(
      currentShiftRef.current,
      targetX,
      1 - Math.exp(-6.5 * dt)
    );

    if (railGroupRef.current) {
      railGroupRef.current.position.x = currentShiftRef.current;
      railGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        railGroupRef.current.rotation.y,
        THREE.MathUtils.lerp(0.05, -0.07, scrollProgressRef.current),
        dt * 4
      );
    }

    // Track hovered outfit with a warm theatrical golden spotlight
    if (focusLightRef.current) {
      const targetLightX = hoveredOutfit
        ? hoveredOutfit.x + currentShiftRef.current
        : Math.sin(state.clock.elapsedTime * 0.45) * 2.2;
      focusLightRef.current.position.x = THREE.MathUtils.lerp(
        focusLightRef.current.position.x,
        targetLightX,
        dt * 5.5
      );
      focusLightRef.current.intensity = THREE.MathUtils.lerp(
        focusLightRef.current.intensity,
        hoveredOutfit ? 3.8 : 1.7,
        dt * 5
      );
    }

    state.camera.position.y = 0.25 + Math.sin(state.clock.elapsedTime * 0.4) * 0.035;
    state.camera.lookAt(0, 0.08, 0);
  });

  return (
    <group>
      {/* Dynamic Hover Golden Stage Focus Light */}
      <pointLight
        ref={focusLightRef}
        position={[0, 1.9, 2.4]}
        intensity={2.2}
        distance={7.5}
        color="#FFD684"
      />

      {/* Soft Feathered Volumetric Theatre Spotlight Cones */}
      {[-2.5, 0, 2.5].map((sx, idx) => (
        <mesh
          key={sx}
          position={[sx, 1.55, -0.95]}
          rotation={[0, 0, idx === 0 ? -0.14 : idx === 2 ? 0.14 : 0]}
        >
          <coneGeometry args={[2.2, 5.2, 28, 1, true]} />
          <meshBasicMaterial
            color={idx === 1 ? "#F5B731" : idx === 0 ? "#E63983" : "#1D6F8A"}
            alphaMap={beamAlphaTex}
            transparent
            opacity={idx === 1 ? 0.1 : 0.08}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}

      {/* Floating Warm Marigold Dust Motes in Stage Spotlights */}
      <Sparkles
        count={42}
        scale={[10, 4.2, 3.2]}
        size={2.2}
        speed={0.28}
        opacity={0.55}
        color="#F8CE6B"
        position={[0, 0.5, 0.6]}
      />

      {/* Varnished Theatre Stage Deck */}
      <mesh position={[0, -1.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[9.2, 64]} />
        <meshStandardMaterial
          map={textures.stageWood}
          roughness={0.42}
          metalness={0.28}
        />
      </mesh>

      {/* Soft Grounding Stage Rug / Shadow Pool */}
      <mesh position={[0, -1.225, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[5.4, 48]} />
        <meshBasicMaterial color="#030D11" transparent opacity={0.48} />
      </mesh>

      {/* Brass Footlight Apron Ring + 7 Glowing Stage Footlight Lamps (Framed Cleanly Inside Viewport) */}
      <mesh position={[0, -1.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.15, 5.26, 64]} />
        <meshStandardMaterial color="#E89B1C" metalness={0.88} roughness={0.22} />
      </mesh>
      {[-3.4, -2.25, -1.12, 0, 1.12, 2.25, 3.4].map((bx) => (
        <group key={bx} position={[bx, -1.19, 1.45]}>
          <mesh>
            <cylinderGeometry args={[0.065, 0.09, 0.055, 14]} />
            <meshStandardMaterial color="#B97209" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.042, 0]}>
            <sphereGeometry args={[0.038, 12, 12]} />
            <meshStandardMaterial
              color="#FFF2CC"
              emissive="#F5B731"
              emissiveIntensity={2.4}
            />
          </mesh>
        </group>
      ))}

      {/* Sliding Ornate Brass Rolling Wardrobe Rack */}
      <group ref={railGroupRef} position={[0.55, 0, 0]}>
        {/* Main Horizontal Brass Garment Bar */}
        <mesh position={[0, 1.58, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 9.4, 24]} />
          <meshStandardMaterial color="#F5B731" metalness={0.92} roughness={0.16} />
        </mesh>

        {/* Decorative Secondary Top Brass Accent Rod */}
        <mesh position={[0, 1.72, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 9.0, 16]} />
          <meshStandardMaterial color="#E89B1C" metalness={0.88} roughness={0.22} />
        </mesh>

        {/* Left & Right Ornate Brass Upright Posts */}
        {[-4.6, 4.6].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.052, 0.06, 2.95, 20]} />
              <meshStandardMaterial color="#D98C16" metalness={0.9} roughness={0.18} />
            </mesh>
            {/* Brass Decorative Collar Rings */}
            {[1.48, 0.2, -0.92].map((ry) => (
              <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.072, 0.018, 10, 20]} />
                <meshStandardMaterial color="#F8CE6B" metalness={0.92} roughness={0.15} />
              </mesh>
            ))}
            {/* Sculpted Crown Finial */}
            <mesh position={[0, 1.78, 0]}>
              <sphereGeometry args={[0.105, 18, 18]} />
              <meshStandardMaterial color="#F8CE6B" metalness={0.95} roughness={0.12} />
            </mesh>
            {/* Base Cross Foot */}
            <mesh position={[0, -1.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.048, 0.048, 1.28, 14]} />
              <meshStandardMaterial color="#C87D10" metalness={0.86} roughness={0.22} />
            </mesh>
            {/* Caster Wheels */}
            {[-0.54, 0.54].map((z) => (
              <mesh key={z} position={[0, -1.17, z]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.068, 0.068, 0.048, 14]} />
                <meshStandardMaterial color="#181E24" roughness={0.5} metalness={0.45} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Mahogany & Brass Lower Wardrobe Shoe Shelf */}
        <mesh position={[0, -1.04, 0]}>
          <boxGeometry args={[9.05, 0.06, 0.62]} />
          <meshStandardMaterial color="#4A2611" roughness={0.38} metalness={0.16} />
        </mesh>
        <mesh position={[0, -1.04, 0.315]}>
          <boxGeometry args={[9.08, 0.032, 0.02]} />
          <meshStandardMaterial color="#F5B731" metalness={0.9} roughness={0.18} />
        </mesh>

        {/* 6 Artisan Hanging Costumes */}
        {RAIL_OUTFITS.map((outfit, idx) => (
          <HangingOutfit
            key={outfit.id}
            outfit={outfit}
            index={idx}
            isHovered={hoveredId === outfit.id}
            onHover={onHover}
            sharedGeos={sharedGeos}
            textures={textures}
          />
        ))}
      </group>
    </group>
  );
}

export function CostumeRail3D({
  scrollProgressRef,
  inView,
  activeOutfitId,
  onSelectHover,
}: {
  scrollProgressRef: MutableRefObject<number>;
  inView: boolean;
  activeOutfitId?: string | null;
  onSelectHover: (outfit: RailOutfitMeta | null) => void;
}) {
  const [pointerHoverId, setPointerHoverId] = useState<string | null>(null);
  const effectiveHoverId = pointerHoverId ?? activeOutfitId ?? null;

  const handleHover = (outfit: RailOutfitMeta | null) => {
    setPointerHoverId(outfit?.id ?? null);
    onSelectHover(outfit);
  };

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={inView ? "always" : "never"}
      camera={{ position: [0, 0.25, 6.45], fov: 36 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        alpha: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
      }}
    >
      {/* Procedural Warm Theatre Studio Environment Reflections (1 frame only — locked 60fps!) */}
      <Environment resolution={128} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#FFE3A8"
          scale={[12, 3, 1]}
          position={[0, 5, 4]}
          rotation={[Math.PI / 4, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.8}
          color="#E63983"
          scale={5}
          position={[-6, 2, 2]}
          rotation={[0, Math.PI / 3, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.6}
          color="#1D8BA8"
          scale={5}
          position={[6, 2, 2]}
          rotation={[0, -Math.PI / 3, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#F5B731"
          scale={[10, 2, 1]}
          position={[0, -3, 3]}
          rotation={[-Math.PI / 3, 0, 0]}
        />
      </Environment>

      <ambientLight intensity={0.42} color="#fff1d6" />
      <directionalLight position={[3.5, 6, 5]} intensity={1.65} color="#ffe4b0" />
      <pointLight position={[-5, 2.8, 3]} intensity={1.5} color="#e63983" />
      <pointLight position={[5, 2.4, 3]} intensity={1.4} color="#1d8aa6" />

      <RollingWardrobeStage
        scrollProgressRef={scrollProgressRef}
        hoveredId={effectiveHoverId}
        onHover={handleHover}
      />
    </Canvas>
  );
}
