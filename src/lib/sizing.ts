export type SizeCategory =
  | "toddler"
  | "kids_junior"
  | "kids_senior"
  | "pre_teen"
  | "adult"
  | "free_size"
  | "custom";

export const SIZE_CATEGORIES: Array<{
  value: SizeCategory;
  label: string;
  shortLabel: string;
  hint: string;
  badgeClass: string;
}> = [
  {
    value: "toddler",
    label: "Toddlers (1–4 yrs)",
    shortLabel: "Toddlers",
    hint: "Ages 1–4, Nursery, Sizes 16–22",
    badgeClass: "bg-pink-50 text-pink-800 border-pink-200",
  },
  {
    value: "kids_junior",
    label: "Kids Junior (5–7 yrs)",
    shortLabel: "Kids Junior",
    hint: "Ages 5–7, KG–Class 2, Sizes 24–26",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    value: "kids_senior",
    label: "Kids Senior (8–11 yrs)",
    shortLabel: "Kids Senior",
    hint: "Ages 8–11, Class 3–5, Sizes 28–30",
    badgeClass: "bg-teal-50 text-teal-900 border-teal-200",
  },
  {
    value: "pre_teen",
    label: "Pre-Teen & Teen (11–15 yrs)",
    shortLabel: "Pre-Teen",
    hint: "Ages 11–15, Class 6–9, XS, Sizes 32–34",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  {
    value: "adult",
    label: "Adults (S–3XL)",
    shortLabel: "Adults",
    hint: "S, M, L, XL, XXL, 3XL, Sizes 36–46",
    badgeClass: "bg-peacock-100 text-peacock-900 border-peacock-700/20",
  },
  {
    value: "free_size",
    label: "Free Size / Universal",
    shortLabel: "Free Size",
    hint: "Free Size, One Size, Adjustable",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    value: "custom",
    label: "Custom Size",
    shortLabel: "Custom",
    hint: "Any specialty or custom measurement",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
];

export const LEGACY_SIZE_LABELS: Record<string, string> = {
  kids_2_4: "Kids 2–4 yrs",
  kids_5_7: "Kids 5–7 yrs",
  kids_8_10: "Kids 8–10 yrs",
  kids_11_13: "Kids 11–13 yrs",
  free_size: "Free Size",
};

export const QUICK_SIZE_SUGGESTIONS: string[] = [
  "20",
  "22",
  "24",
  "26",
  "28",
  "30",
  "32",
  "34",
  "36",
  "38",
  "40",
  "2–4 yrs",
  "5–7 yrs",
  "8–10 yrs",
  "11–13 yrs",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "Free Size",
];

export function formatSizeDisplay(rawSize: string | null | undefined): string {
  if (!rawSize) return "—";
  const trimmed = rawSize.trim();
  return LEGACY_SIZE_LABELS[trimmed] ?? trimmed;
}

export function getSizeCategoryMeta(category: string | null | undefined) {
  return (
    SIZE_CATEGORIES.find((c) => c.value === category) ??
    SIZE_CATEGORIES[SIZE_CATEGORIES.length - 1]
  );
}

/**
 * Automatically categorizes any freely typed size (Indian garment numbers 16-46,
 * age ranges like "4-6 yrs", school classes like "Class 4", letter sizes S/M/L/XL,
 * legacy enum keys, or free size) into a clean SizeCategory bucket.
 */
export function autoCategorizeSize(rawInput: string): SizeCategory {
  const s = rawInput.trim().toLowerCase();
  if (!s) return "custom";

  // 1. Legacy enum keys
  if (s === "kids_2_4") return "toddler";
  if (s === "kids_5_7") return "kids_junior";
  if (s === "kids_8_10") return "kids_senior";
  if (s === "kids_11_13") return "pre_teen";
  if (s === "free_size") return "free_size";

  // 2. Free size / universal
  if (
    /\b(free|one\s*size|universal|adjustable|all\s*size|osfa)\b/.test(s)
  ) {
    return "free_size";
  }

  // 3. Explicit age expressions e.g. "2-4 yrs", "5 to 7 years", "8y", "3 yr", "18 months"
  if (/\b(month|months|mo|mth|infant|baby|toddler|nursery|playgroup)\b/.test(s)) {
    return "toddler";
  }
  const ageRangeMatch = s.match(
    /(\d{1,2})\s*(?:[-–—to/]+\s*(\d{1,2}))?\s*(?:yrs?|years?|y\b)/
  );
  if (ageRangeMatch) {
    const first = Number(ageRangeMatch[1]);
    const second = ageRangeMatch[2] ? Number(ageRangeMatch[2]) : first;
    const avg = (first + second) / 2;
    if (avg <= 4.5) return "toddler";
    if (avg <= 7.5) return "kids_junior";
    if (avg <= 11) return "kids_senior";
    if (avg <= 15.5) return "pre_teen";
    return "adult";
  }

  // 4. School class / std / grade e.g. "Class 3", "Std 5-6", "LKG", "UKG"
  if (/\b(lkg|ukg|kg|jr\.?\s*kg|sr\.?\s*kg|prep)\b/.test(s)) {
    return "kids_junior";
  }
  const classMatch = s.match(/\b(?:class|std|grade|cl)\.?\s*(\d{1,2})/);
  if (classMatch) {
    const cls = Number(classMatch[1]);
    if (cls <= 2) return "kids_junior";
    if (cls <= 5) return "kids_senior";
    if (cls <= 9) return "pre_teen";
    return "adult";
  }

  // 5. Kids-prefixed letter sizes e.g. "Kids S", "Kids M", "Kids L", "Junior M"
  if (/\b(kid|kids|child|children|junior|jr)\b/.test(s)) {
    if (/\b(xs|xxs|small|\bs\b)\b/.test(s)) return "kids_junior";
    if (/\b(xl|xxl)\b/.test(s)) return "pre_teen";
    if (/\b(m|med|medium|l|large)\b/.test(s)) return "kids_senior";
    return "kids_junior";
  }

  // 6. Explicit teen / youth / adult keywords
  if (/\b(teen|pre-?teen|youth|sub-?junior)\b/.test(s)) {
    return "pre_teen";
  }
  if (/\b(adult|men|mens|women|womens|ladies|gents|college|senior)\b/.test(s)) {
    return "adult";
  }

  // 7. Standard letter sizes (standalone or with small qualifier)
  if (/^(xxs|2xs|xs|extra\s*small)$/.test(s)) return "pre_teen";
  if (/^(s|small|m|med|medium|l|large|xl|xxl|2xl|3xl|4xl|5xl|xxxl)$/.test(s)) {
    return "adult";
  }

  // 8. Pure Indian garment numbers (chest/length sizes: 14–48) or hyphenated ranges like "24-26"
  const numMatch = s.match(/^(\d{1,2})(?:\s*[-–—/]\s*(\d{1,2}))?(?:\s*(?:in|inch|inches|cm|#|no\.?))?$/);
  if (numMatch) {
    const n1 = Number(numMatch[1]);
    const n2 = numMatch[2] ? Number(numMatch[2]) : n1;
    const avg = (n1 + n2) / 2;

    // Small numbers 1-13 usually represent ages in Indian costume shops (e.g. "4-6" or "8-10")
    if (avg >= 1 && avg <= 13.5) {
      if (avg <= 4.5) return "toddler";
      if (avg <= 7.5) return "kids_junior";
      if (avg <= 10.5) return "kids_senior";
      return "pre_teen";
    }
    // Indian garment chest/length sizes 14-48
    if (avg >= 14 && avg <= 22.5) return "toddler";
    if (avg > 22.5 && avg <= 26.5) return "kids_junior";
    if (avg > 26.5 && avg <= 30.5) return "kids_senior";
    if (avg > 30.5 && avg <= 34.5) return "pre_teen";
    if (avg > 34.5 && avg <= 56) return "adult";
  }

  // 9. Letter size tokens embedded in text e.g. "Size XL", "M (38)"
  if (/\b(3xl|4xl|2xl|xxl|xl)\b/.test(s)) return "adult";
  if (/\b(xs|xxs)\b/.test(s)) return "pre_teen";
  if (/\bsize\s*(s|m|l)\b/.test(s)) return "adult";

  return "custom";
}

/**
 * Maps any freely typed size + auto-detected SizeCategory to a valid legacy
 * Postgres `costume_size` enum value for backward compatibility while storing
 * the exact typed label in `size_label`.
 */
export function mapSizeToLegacyEnum(
  rawInput: string,
  category?: SizeCategory
):
  | "kids_2_4"
  | "kids_5_7"
  | "kids_8_10"
  | "kids_11_13"
  | "XS"
  | "S"
  | "M"
  | "L"
  | "XL"
  | "XXL"
  | "free_size" {
  const trimmed = rawInput.trim();
  const upper = trimmed.toUpperCase();
  if (
    trimmed === "kids_2_4" ||
    trimmed === "kids_5_7" ||
    trimmed === "kids_8_10" ||
    trimmed === "kids_11_13" ||
    trimmed === "free_size"
  ) {
    return trimmed;
  }
  if (
    upper === "XS" ||
    upper === "S" ||
    upper === "M" ||
    upper === "L" ||
    upper === "XL" ||
    upper === "XXL"
  ) {
    return upper;
  }
  if (upper === "2XL" || upper === "3XL" || upper === "4XL") return "XXL";

  const cat = category ?? autoCategorizeSize(rawInput);
  switch (cat) {
    case "toddler":
      return "kids_2_4";
    case "kids_junior":
      return "kids_5_7";
    case "kids_senior":
      return "kids_8_10";
    case "pre_teen":
      return "kids_11_13";
    case "adult":
      return "M";
    case "free_size":
    case "custom":
    default:
      return "free_size";
  }
}
