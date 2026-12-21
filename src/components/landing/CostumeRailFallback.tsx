"use client";

import type { RailOutfitMeta } from "./CostumeRail3D";
import { RAIL_OUTFITS } from "./CostumeRail3D";

export function CostumeRailFallback({
  reducedMotion,
  onHover,
}: {
  reducedMotion: boolean;
  onHover: (outfit: RailOutfitMeta | null) => void;
}) {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-4 py-6">
      {/* Brass Wardrobe Rail */}
      <div className="relative w-full max-w-4xl">
        <div className="h-2 w-full rounded-full bg-gradient-to-r from-marigold-600 via-marigold-400 to-marigold-600 shadow-lg shadow-marigold-500/20" />

        <div className="grid grid-cols-3 gap-3 pt-1 sm:grid-cols-6 sm:gap-4">
          {RAIL_OUTFITS.map((outfit) => (
            <button
              key={outfit.id}
              type="button"
              onMouseEnter={() => onHover(outfit)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(outfit)}
              onBlur={() => onHover(null)}
              className={`group flex origin-top flex-col items-center focus:outline-none ${
                reducedMotion
                  ? ""
                  : "transition-transform duration-300 hover:rotate-2"
              }`}
            >
              {/* Hanger hook */}
              <div className="h-5 w-1 bg-marigold-400" />
              {/* Illustrated Garment Silhouette */}
              <svg
                viewBox="0 0 110 155"
                className="w-20 drop-shadow-xl sm:w-24"
                aria-label={outfit.name}
              >
                <path
                  d="M22 24 Q55 4 88 24"
                  fill="none"
                  stroke="#F5B731"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M32 24 L78 24 L84 68 L26 68 Z"
                  fill={outfit.bodiceColor}
                  stroke="#F5B731"
                  strokeWidth="2"
                />
                <path
                  d={
                    outfit.silhouette === "lehenga"
                      ? "M26 68 L84 68 L100 144 Q55 154 10 144 Z"
                      : "M28 68 L82 68 L86 142 L24 142 Z"
                  }
                  fill={outfit.skirtColor}
                  stroke="#F5B731"
                  strokeWidth="2"
                />
                <line
                  x1="20"
                  y1="136"
                  x2="90"
                  y2="136"
                  stroke={outfit.trimColor}
                  strokeWidth="4"
                />
              </svg>
              <span className="mt-1.5 line-clamp-1 text-[11px] font-medium text-ivory-200/90 group-hover:text-marigold-300">
                {outfit.name.split(" ").slice(0, 2).join(" ")}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
