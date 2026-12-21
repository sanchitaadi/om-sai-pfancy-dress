"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { useRef, useState } from "react";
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
    x: -3.5,
    bodiceColor: "#114B5F",
    skirtColor: "#E89B1C",
    trimColor: "#F5B731",
    accentColor: "#1D6F8A",
    silhouette: "dhoti",
  },
  {
    id: "radha",
    name: "Radha Rani Mirror Lehenga",
    category: "Mythological",
    rent: "₹380",
    x: -2.1,
    bodiceColor: "#8A1247",
    skirtColor: "#C91F69",
    trimColor: "#F5B731",
    accentColor: "#FBF7EE",
    silhouette: "lehenga",
  },
  {
    id: "bhagat",
    name: "Shaheed Bhagat Singh",
    category: "Freedom Fighters",
    rent: "₹300",
    x: -0.7,
    bodiceColor: "#3A3E45",
    skirtColor: "#FBF7EE",
    trimColor: "#E89B1C",
    accentColor: "#177E5C",
    silhouette: "kurta",
  },
  {
    id: "garba",
    name: "Kathiyawadi Garba Chaniya",
    category: "Folk Dance",
    rent: "₹450",
    x: 0.7,
    bodiceColor: "#0B2E3B",
    skirtColor: "#E63983",
    trimColor: "#F5B731",
    accentColor: "#1B6B82",
    silhouette: "lehenga",
  },
  {
    id: "maratha",
    name: "Royal Maratha Angarkha",
    category: "Historical & Royal",
    rent: "₹500",
    x: 2.1,
    bodiceColor: "#6B1038",
    skirtColor: "#FBF7EE",
    trimColor: "#E89B1C",
    accentColor: "#C91F69",
    silhouette: "sherwani",
  },
  {
    id: "isro",
    name: "ISRO Space Explorer",
    category: "Professions",
    rent: "₹400",
    x: 3.5,
    bodiceColor: "#F4ECDC",
    skirtColor: "#FBF7EE",
    trimColor: "#1B6B82",
    accentColor: "#E89B1C",
    silhouette: "suit",
  },
];

function HangingOutfit({
  outfit,
  index,
  isHovered,
  onHover,
}: {
  outfit: RailOutfitMeta;
  index: number;
  isHovered: boolean;
  onHover: (outfit: RailOutfitMeta | null) => void;
}) {
  const pivotRef = useRef<THREE.Group>(null);
  const angleRef = useRef(0);
  const velocityRef = useRef(0);
  const wasHoveredRef = useRef(false);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    if (isHovered && !wasHoveredRef.current) {
      // Inject crisp gentle impulse when user hovers over the outfit
      velocityRef.current += (index % 2 === 0 ? 1 : -1) * 1.45;
    }
    wasHoveredRef.current = isHovered;

    // Subtle ambient stage breeze + damped spring harmonic sway
    const breeze =
      Math.sin(state.clock.elapsedTime * 1.15 + index * 1.35) *
      (isHovered ? 0.06 : 0.018);
    const stiffness = 13.5;
    const damping = 3.2;

    const accel = -stiffness * (angleRef.current - breeze) - damping * velocityRef.current;
    velocityRef.current += accel * dt;
    angleRef.current += velocityRef.current * dt;

    if (pivotRef.current) {
      pivotRef.current.rotation.z = angleRef.current;
      pivotRef.current.rotation.y = THREE.MathUtils.lerp(
        pivotRef.current.rotation.y,
        isHovered ? 0.24 : Math.sin(state.clock.elapsedTime * 0.6 + index) * 0.05,
        dt * 5
      );
    }
  });

  const emissiveBoost = isHovered ? 0.22 : 0.02;

  return (
    <group
      position={[outfit.x, 1.55, 0]}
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
      {/* Brass Hanger Ring on Rail */}
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.075, 0.018, 10, 18]} />
        <meshStandardMaterial color="#F5B731" metalness={0.85} roughness={0.2} />
      </mesh>

      {/* Swinging Garment Pivot */}
      <group ref={pivotRef} position={[0, -0.05, 0]}>
        {/* Hook stem */}
        <mesh position={[0, -0.1, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.2, 8]} />
          <meshStandardMaterial color="#E89B1C" metalness={0.82} roughness={0.22} />
        </mesh>

        {/* Wooden / Brass Hanger Arms */}
        <mesh position={[-0.22, -0.25, 0]} rotation={[0, 0, 0.42]}>
          <boxGeometry args={[0.48, 0.042, 0.04]} />
          <meshStandardMaterial color="#B97209" metalness={0.45} roughness={0.38} />
        </mesh>
        <mesh position={[0.22, -0.25, 0]} rotation={[0, 0, -0.42]}>
          <boxGeometry args={[0.48, 0.042, 0.04]} />
          <meshStandardMaterial color="#B97209" metalness={0.45} roughness={0.38} />
        </mesh>

        {/* Upper Bodice / Shoulders */}
        <mesh position={[0, -0.62, 0]}>
          <cylinderGeometry args={[0.3, 0.24, 0.62, 14]} />
          <meshStandardMaterial
            color={outfit.bodiceColor}
            emissive={outfit.bodiceColor}
            emissiveIntensity={emissiveBoost}
            roughness={0.62}
            metalness={0.1}
          />
        </mesh>

        {/* Sleeves */}
        <mesh position={[-0.36, -0.58, 0]} rotation={[0, 0, 0.24]}>
          <cylinderGeometry args={[0.095, 0.08, 0.46, 10]} />
          <meshStandardMaterial
            color={outfit.bodiceColor}
            emissive={outfit.bodiceColor}
            emissiveIntensity={emissiveBoost}
            roughness={0.65}
          />
        </mesh>
        <mesh position={[0.36, -0.58, 0]} rotation={[0, 0, -0.24]}>
          <cylinderGeometry args={[0.095, 0.08, 0.46, 10]} />
          <meshStandardMaterial
            color={outfit.bodiceColor}
            emissive={outfit.bodiceColor}
            emissiveIntensity={emissiveBoost}
            roughness={0.65}
          />
        </mesh>

        {/* Lower Silhouette: Lehenga flare, Dhoti, Kurta, Sherwani, or Flight Suit */}
        {outfit.silhouette === "lehenga" ? (
          <>
            <mesh position={[0, -1.42, 0]}>
              <cylinderGeometry args={[0.25, 0.62, 1.02, 20]} />
              <meshStandardMaterial
                color={outfit.skirtColor}
                emissive={outfit.skirtColor}
                emissiveIntensity={emissiveBoost}
                roughness={0.55}
                metalness={0.14}
              />
            </mesh>
            {/* Gold Zari Hem Band */}
            <mesh position={[0, -1.89, 0]}>
              <cylinderGeometry args={[0.59, 0.63, 0.1, 20]} />
              <meshStandardMaterial
                color={outfit.trimColor}
                metalness={0.72}
                roughness={0.25}
              />
            </mesh>
            {/* Diagonal Silk Dupatta Drape */}
            <mesh position={[0.05, -0.82, 0.24]} rotation={[0, 0, -0.45]}>
              <boxGeometry args={[0.16, 1.15, 0.035]} />
              <meshStandardMaterial
                color={outfit.accentColor}
                roughness={0.42}
                metalness={0.2}
              />
            </mesh>
          </>
        ) : outfit.silhouette === "dhoti" ? (
          <>
            <mesh position={[0, -1.36, 0]}>
              <cylinderGeometry args={[0.26, 0.44, 0.92, 16]} />
              <meshStandardMaterial
                color={outfit.skirtColor}
                emissive={outfit.skirtColor}
                emissiveIntensity={emissiveBoost}
                roughness={0.48}
                metalness={0.16}
              />
            </mesh>
            {/* Pitambar Gold Waist Sash */}
            <mesh position={[0, -0.92, 0]}>
              <torusGeometry args={[0.26, 0.055, 10, 20]} />
              <meshStandardMaterial color={outfit.trimColor} metalness={0.7} roughness={0.25} />
            </mesh>
            {/* Peacock Feather Crest Accent */}
            <mesh position={[0, -0.42, 0.28]}>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshStandardMaterial color={outfit.accentColor} metalness={0.5} roughness={0.2} />
            </mesh>
          </>
        ) : outfit.silhouette === "sherwani" ? (
          <>
            <mesh position={[0, -1.34, 0]}>
              <cylinderGeometry args={[0.24, 0.46, 0.96, 16]} />
              <meshStandardMaterial
                color={outfit.bodiceColor}
                emissive={outfit.bodiceColor}
                emissiveIntensity={emissiveBoost}
                roughness={0.58}
                metalness={0.14}
              />
            </mesh>
            {/* Gold Brocade Placket */}
            <mesh position={[0, -0.95, 0.27]}>
              <boxGeometry args={[0.06, 1.05, 0.025]} />
              <meshStandardMaterial color={outfit.trimColor} metalness={0.8} roughness={0.2} />
            </mesh>
            {/* Ivory Royal Dupatta */}
            <mesh position={[-0.14, -0.84, 0.25]} rotation={[0, 0, 0.22]}>
              <boxGeometry args={[0.14, 1.08, 0.03]} />
              <meshStandardMaterial color={outfit.skirtColor} roughness={0.5} />
            </mesh>
          </>
        ) : (
          <>
            {/* Kurta / Suit Trousers */}
            <mesh position={[-0.13, -1.36, 0]}>
              <cylinderGeometry args={[0.125, 0.11, 0.92, 12]} />
              <meshStandardMaterial
                color={outfit.skirtColor}
                emissive={outfit.skirtColor}
                emissiveIntensity={emissiveBoost * 0.6}
                roughness={0.62}
              />
            </mesh>
            <mesh position={[0.13, -1.36, 0]}>
              <cylinderGeometry args={[0.125, 0.11, 0.92, 12]} />
              <meshStandardMaterial
                color={outfit.skirtColor}
                emissive={outfit.skirtColor}
                emissiveIntensity={emissiveBoost * 0.6}
                roughness={0.62}
              />
            </mesh>
            {/* Sash / Mission Harness */}
            <mesh position={[0, -0.66, 0.26]} rotation={[0, 0, 0.52]}>
              <boxGeometry args={[0.1, 0.72, 0.025]} />
              <meshStandardMaterial color={outfit.trimColor} metalness={0.45} roughness={0.35} />
            </mesh>
          </>
        )}

        {/* Golden Collar Necklace / Trim */}
        <mesh position={[0, -0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.16, 0.024, 8, 18]} />
          <meshStandardMaterial color="#F5B731" metalness={0.82} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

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
  const currentShiftRef = useRef(0.95);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    // Scroll slides the entire rolling costume rack smoothly across the theatre stage
    const targetX = THREE.MathUtils.lerp(1.15, -1.85, scrollProgressRef.current);
    currentShiftRef.current = THREE.MathUtils.lerp(
      currentShiftRef.current,
      targetX,
      1 - Math.exp(-6.5 * dt)
    );

    if (railGroupRef.current) {
      railGroupRef.current.position.x = currentShiftRef.current;
      railGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        railGroupRef.current.rotation.y,
        THREE.MathUtils.lerp(0.08, -0.1, scrollProgressRef.current),
        dt * 4
      );
    }

    // Subtle footlight breathing
    state.camera.position.y = 0.22 + Math.sin(state.clock.elapsedTime * 0.45) * 0.04;
    state.camera.lookAt(0, 0.05, 0);
  });

  return (
    <group>
      {/* Dark Stage Floor Reflection Disc */}
      <mesh position={[0, -1.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[7.5, 48]} />
        <meshStandardMaterial
          color="#061920"
          roughness={0.55}
          metalness={0.25}
        />
      </mesh>

      {/* Warm Marigold Footlight Floor Ring */}
      <mesh position={[0, -1.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.2, 4.9, 48]} />
        <meshBasicMaterial color="#E89B1C" transparent opacity={0.07} />
      </mesh>

      {/* Sliding Rolling Brass Wardrobe Rack */}
      <group ref={railGroupRef} position={[1.15, 0, 0]}>
        {/* Main Horizontal Brass Garment Bar */}
        <mesh position={[0, 1.55, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.048, 0.048, 9.2, 24]} />
          <meshStandardMaterial color="#E89B1C" metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Left & Right Upright Brass Poles */}
        {[-4.5, 4.5].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 0.22, 0]}>
              <cylinderGeometry args={[0.05, 0.055, 2.75, 18]} />
              <meshStandardMaterial color="#C87D10" metalness={0.82} roughness={0.24} />
            </mesh>
            {/* Top Finial Sphere */}
            <mesh position={[0, 1.62, 0]}>
              <sphereGeometry args={[0.095, 16, 16]} />
              <meshStandardMaterial color="#F5B731" metalness={0.88} roughness={0.18} />
            </mesh>
            {/* Base Cross Foot */}
            <mesh position={[0, -1.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.045, 0.045, 1.2, 14]} />
              <meshStandardMaterial color="#B97209" metalness={0.78} roughness={0.28} />
            </mesh>
            {/* Caster Wheels */}
            {[-0.52, 0.52].map((z) => (
              <mesh key={z} position={[0, -1.13, z]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.065, 0.065, 0.045, 14]} />
                <meshStandardMaterial color="#1D262B" roughness={0.6} metalness={0.4} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Bottom Support Bar */}
        <mesh position={[0, -1.02, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 9.0, 16]} />
          <meshStandardMaterial color="#B97209" metalness={0.75} roughness={0.3} />
        </mesh>

        {/* 6 Hanging Outfits */}
        {RAIL_OUTFITS.map((outfit, idx) => (
          <HangingOutfit
            key={outfit.id}
            outfit={outfit}
            index={idx}
            isHovered={hoveredId === outfit.id}
            onHover={onHover}
          />
        ))}
      </group>
    </group>
  );
}

export function CostumeRail3D({
  scrollProgressRef,
  inView,
  onSelectHover,
}: {
  scrollProgressRef: MutableRefObject<number>;
  inView: boolean;
  onSelectHover: (outfit: RailOutfitMeta | null) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const handleHover = (outfit: RailOutfitMeta | null) => {
    setHoveredId(outfit?.id ?? null);
    onSelectHover(outfit);
  };

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={inView ? "always" : "never"}
      camera={{ position: [0, 0.22, 6.7], fov: 37 }}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
    >
      <ambientLight intensity={0.65} color="#fff2dc" />
      <directionalLight position={[4, 6, 5]} intensity={1.7} color="#ffe0a3" />
      <pointLight position={[-4.5, 3, 3]} intensity={1.6} color="#e63983" />
      <pointLight position={[4.5, 2.2, 3]} intensity={1.4} color="#1b6b82" />
      <pointLight position={[0, -0.8, 3.2]} intensity={0.95} color="#f5b731" />
      <RollingWardrobeStage
        scrollProgressRef={scrollProgressRef}
        hoveredId={hoveredId}
        onHover={handleHover}
      />
    </Canvas>
  );
}
