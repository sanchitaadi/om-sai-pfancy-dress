"use client";

import {
  AlertTriangle,
  CalendarRange,
  Edit3,
  ExternalLink,
  Layers,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  COSTUME_CATEGORIES,
  addDaysISO,
  formatINR,
  getCategoryLabel,
  getSizeLabel,
  todayISO,
} from "@/lib/constants";
import {
  QUICK_SIZE_SUGGESTIONS,
  SIZE_CATEGORIES,
  autoCategorizeSize,
  getSizeCategoryMeta,
} from "@/lib/sizing";
import type {
  CostumeCategory,
  CostumeWithAvailability,
  SizeCategory,
  StockMovementType,
} from "@/lib/types";

interface Props {
  initialCostumes: CostumeWithAvailability[];
  initialStart: string;
  initialEnd: string;
  initialLowStockOnly?: boolean;
}

const EMPTY_FORM = {
  id: "",
  name: "",
  sku: "",
  category: "mythological" as CostumeCategory,
  size_label: "26 (5–7 yrs)",
  size_category: "kids_junior" as SizeCategory,
  size_category_manual: false,
  description: "",
  photo_url: "",
  photo_path: "",
  total_quantity: 5,
  low_stock_threshold: 2,
  rent_amount: 350,
  purchase_amount: 1400,
  deposit_amount: 500,
  is_featured: false,
};

export function StockCatalogClient({
  initialCostumes,
  initialStart,
  initialEnd,
  initialLowStockOnly = false,
}: Props) {
  const [costumes, setCostumes] =
    useState<CostumeWithAvailability[]>(initialCostumes);
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [loadingRange, setLoadingRange] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sizeCategoryFilter, setSizeCategoryFilter] = useState<string>("all");
  const [groupBySize, setGroupBySize] = useState<boolean>(false);
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStockOnly);

  // Merge catalog's custom sizes with default quick suggestions
  const sizeSuggestions = useMemo(() => {
    const set = new Set<string>(QUICK_SIZE_SUGGESTIONS);
    for (const c of costumes) {
      const lbl = getSizeLabel(c.size, c.size_label);
      if (lbl) set.add(lbl);
    }
    return Array.from(set);
  }, [costumes]);

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Adjust Stock Modal
  const [adjustTarget, setAdjustTarget] =
    useState<CostumeWithAvailability | null>(null);
  const [adjustType, setAdjustType] = useState<StockMovementType>("restock");
  const [adjustQty, setAdjustQty] = useState(1);
  const [adjustNote, setAdjustNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Delete Costume Modal
  const [deleteTarget, setDeleteTarget] =
    useState<CostumeWithAvailability | null>(null);
  const [deletingCostume, setDeletingCostume] = useState(false);
  const [deleteCostumeError, setDeleteCostumeError] = useState<string | null>(
    null
  );

  async function refreshAvailability(nextStart = startDate, nextEnd = endDate) {
    if (nextEnd < nextStart) {
      setRangeError("End date must be on or after start date.");
      return;
    }
    setRangeError(null);
    setLoadingRange(true);
    try {
      const res = await fetch(
        `/api/admin/availability?start=${encodeURIComponent(nextStart)}&end=${encodeURIComponent(nextEnd)}`
      );
      const data = (await res.json()) as {
        costumes?: CostumeWithAvailability[];
        error?: string;
      };
      if (!res.ok || !data.costumes) {
        setRangeError(data.error || "Failed to load availability.");
      } else {
        setCostumes(data.costumes);
      }
    } finally {
      setLoadingRange(false);
    }
  }

  function openCreateModal() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(c: CostumeWithAvailability) {
    const label = getSizeLabel(c.size, c.size_label);
    const cat = c.size_category ?? autoCategorizeSize(label);
    setForm({
      id: c.id,
      name: c.name,
      sku: c.sku,
      category: c.category,
      size_label: label,
      size_category: cat,
      size_category_manual: false,
      description: c.description || "",
      photo_url: c.photo_url || "",
      photo_path: c.photo_path || "",
      total_quantity: c.total_quantity,
      low_stock_threshold: c.low_stock_threshold,
      rent_amount: c.rent_amount,
      purchase_amount: Number(c.purchase_amount ?? 0),
      deposit_amount: c.deposit_amount,
      is_featured: c.is_featured,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/stock/upload", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        photo_url?: string;
        photo_path?: string;
        error?: string;
      };
      if (!res.ok || !data.photo_url) {
        setFormError(data.error || "Upload failed.");
      } else {
        setForm((prev) => ({
          ...prev,
          photo_url: data.photo_url!,
          photo_path: data.photo_path || "",
        }));
      }
    } catch {
      setFormError("Network error uploading photo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveCostume(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const cleanSizeLabel = form.size_label.trim();
      if (!cleanSizeLabel) {
        setFormError("Please enter a size (e.g. 24, 5–7 yrs, M, Free Size).");
        setSaving(false);
        return;
      }
      const resolvedSizeCategory = form.size_category_manual
        ? form.size_category
        : autoCategorizeSize(cleanSizeLabel);

      const payload = {
        name: form.name,
        sku: form.sku || undefined,
        category: form.category,
        size_label: cleanSizeLabel,
        size_category: resolvedSizeCategory,
        description: form.description || null,
        photo_url: form.photo_url || null,
        photo_path: form.photo_path || null,
        total_quantity: Number(form.total_quantity),
        low_stock_threshold: Number(form.low_stock_threshold),
        rent_amount: Number(form.rent_amount),
        purchase_amount: Number(form.purchase_amount) || 0,
        deposit_amount: Number(form.deposit_amount),
        is_featured: form.is_featured,
      };
      const isEdit = Boolean(form.id);
      const res = await fetch(
        isEdit ? `/api/admin/stock/${form.id}` : "/api/admin/stock",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Failed to save costume.");
        return;
      }
      setModalOpen(false);
      await refreshAvailability();
    } catch {
      setFormError("Network error saving costume.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setAdjusting(true);
    setAdjustError(null);
    try {
      const res = await fetch(`/api/admin/stock/${adjustTarget.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movement_type: adjustType,
          quantity: Number(adjustQty),
          note: adjustNote || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAdjustError(data.error || "Could not adjust stock.");
        return;
      }
      setAdjustTarget(null);
      setAdjustNote("");
      setAdjustQty(1);
      await refreshAvailability();
    } catch {
      setAdjustError("Network error adjusting stock.");
    } finally {
      setAdjusting(false);
    }
  }

  async function handleConfirmDeleteCostume() {
    if (!deleteTarget) return;
    setDeletingCostume(true);
    setDeleteCostumeError(null);
    try {
      const res = await fetch(`/api/admin/stock/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setDeleteCostumeError(data.error || "Could not delete costume.");
        return;
      }
      setDeleteTarget(null);
      await refreshAvailability();
    } catch {
      setDeleteCostumeError("Network error deleting costume.");
    } finally {
      setDeletingCostume(false);
    }
  }

  const filtered = costumes.filter((c) => {
    const sizeLabel = getSizeLabel(c.size, c.size_label);
    const sizeCat = c.size_category ?? autoCategorizeSize(sizeLabel);
    if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
    if (sizeCategoryFilter !== "all" && sizeCat !== sizeCategoryFilter)
      return false;
    if (lowStockOnly && !c.is_low_stock) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay =
        `${c.name} ${c.sku} ${sizeLabel} ${getSizeCategoryMeta(sizeCat).label} ${c.description || ""} ${getCategoryLabel(c.category)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const groupedBySize = useMemo(() => {
    const map = new Map<SizeCategory, CostumeWithAvailability[]>();
    for (const cat of SIZE_CATEGORIES) map.set(cat.value, []);
    for (const c of filtered) {
      const cat = (c.size_category ??
        autoCategorizeSize(getSizeLabel(c.size, c.size_label))) as SizeCategory;
      const bucket = map.get(cat) ?? map.get("custom")!;
      bucket.push(c);
    }
    return SIZE_CATEGORIES.map((meta) => ({
      meta,
      items: map.get(meta.value) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  const lowStockCount = costumes.filter((c) => c.is_low_stock).length;
  const totals = costumes.reduce(
    (acc, c) => ({
      total: acc.total + c.total_quantity,
      available: acc.available + c.available_quantity,
      reserved: acc.reserved + c.reserved_quantity,
      rented: acc.rented + c.rented_quantity,
      cleaning: acc.cleaning + c.active_cleaning_quantity,
      damaged: acc.damaged + c.damaged_quantity,
      lost: acc.lost + c.lost_quantity,
    }),
    {
      total: 0,
      available: 0,
      reserved: 0,
      rented: 0,
      cleaning: 0,
      damaged: 0,
      lost: 0,
    }
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rani-600">
            Wardrobe Inventory
          </p>
          <h2 className="font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
            Costume Stock & Date-Range Availability
          </h2>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-peacock-900 px-4 py-2.5 text-sm font-semibold text-ivory-50 shadow-xs transition hover:bg-peacock-800"
        >
          <Plus className="h-4 w-4" />
          Add Costume
        </button>
      </div>

      {/* 6-Status Fleet Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
        {[
          { label: "Total Units", val: totals.total, tone: "text-peacock-900 bg-white border-ivory-300" },
          { label: "Available", val: totals.available, tone: "text-emerald-800 bg-emerald-50/70 border-emerald-200" },
          { label: "Reserved", val: totals.reserved, tone: "text-amber-800 bg-amber-50/70 border-amber-200" },
          { label: "Rented Out", val: totals.rented, tone: "text-teal-900 bg-teal-50/70 border-teal-200" },
          { label: "Cleaning", val: totals.cleaning, tone: "text-indigo-800 bg-indigo-50/70 border-indigo-200" },
          { label: "Damaged", val: totals.damaged, tone: "text-rose-800 bg-rose-50/70 border-rose-200" },
          { label: "Lost", val: totals.lost, tone: "text-slate-700 bg-slate-100 border-slate-200" },
        ].map((stat) => (
          <div
            key={stat.label}
            className={`rounded-2xl border px-3.5 py-3 ${stat.tone}`}
          >
            <p className="text-[11px] font-medium opacity-80">{stat.label}</p>
            <p className="mt-1 font-mono-num text-xl font-bold">{stat.val}</p>
          </div>
        ))}
      </div>

      {/* Date-Range Availability Checker */}
      <section className="rounded-2xl border border-peacock-700/20 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-peacock-100 text-peacock-800">
              <CalendarRange className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-peacock-900">
                Date-Range Availability Checker
              </p>
              <p className="text-xs text-slate-500">
                Inspect exact bookable stock across any pickup and return window.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Availability start date"
              value={startDate}
              onChange={(e) => {
                const v = e.target.value;
                setStartDate(v);
                const nextEnd = endDate < v ? v : endDate;
                setEndDate(nextEnd);
                refreshAvailability(v, nextEnd);
              }}
              className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs font-medium text-peacock-900"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              aria-label="Availability end date"
              value={endDate}
              min={startDate}
              onChange={(e) => {
                const v = e.target.value;
                setEndDate(v);
                refreshAvailability(startDate, v);
              }}
              className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs font-medium text-peacock-900"
            />
            <button
              type="button"
              onClick={() => {
                const t = todayISO();
                setStartDate(t);
                setEndDate(t);
                refreshAvailability(t, t);
              }}
              className="rounded-xl border border-ivory-300 px-3 py-2 text-xs font-medium text-peacock-900 hover:bg-ivory-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                const s = addDaysISO(todayISO(), 1);
                const e = addDaysISO(todayISO(), 3);
                setStartDate(s);
                setEndDate(e);
                refreshAvailability(s, e);
              }}
              className="rounded-xl border border-ivory-300 px-3 py-2 text-xs font-medium text-peacock-900 hover:bg-ivory-50"
            >
              Next 3 Days
            </button>
          </div>
        </div>
        {rangeError && (
          <p className="mt-2 text-xs font-medium text-rose-700">{rangeError}</p>
        )}
      </section>

      {/* Low Stock Banner */}
      {lowStockCount > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-300/70 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-amber-950">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>{lowStockCount}</strong> costume SKU(s) are at or below
              low-stock threshold for{" "}
              <span className="font-mono-num">
                {startDate} – {endDate}
              </span>
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className="text-xs font-semibold text-amber-900 underline"
          >
            {lowStockOnly ? "Show all costumes" : "Filter low-stock only"}
          </button>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search costume, SKU, or any size (e.g. 24, M)..."
              className="w-full rounded-xl border border-ivory-300 bg-white py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-peacock-700"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-ivory-300 bg-white px-3.5 py-2.5 text-sm text-peacock-900 lg:col-span-3"
          >
            <option value="all">All Themes</option>
            {COSTUME_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by auto size category"
            value={sizeCategoryFilter}
            onChange={(e) => setSizeCategoryFilter(e.target.value)}
            className="rounded-xl border border-ivory-300 bg-white px-3.5 py-2.5 text-sm text-peacock-900 lg:col-span-3"
          >
            <option value="all">All Size Categories</option>
            {SIZE_CATEGORIES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setGroupBySize((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition lg:col-span-2 ${
              groupBySize
                ? "border-peacock-900 bg-peacock-900 text-ivory-50"
                : "border-ivory-300 bg-white text-peacock-900 hover:bg-ivory-50"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {groupBySize ? "Grouped by Size" : "Group by Size"}
          </button>
        </div>

        {/* Auto Size Category Quick Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSizeCategoryFilter("all")}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              sizeCategoryFilter === "all"
                ? "bg-peacock-900 text-ivory-50"
                : "border border-ivory-300 bg-white text-slate-600 hover:bg-ivory-50"
            }`}
          >
            All Sizes ({costumes.length})
          </button>
          {SIZE_CATEGORIES.map((cat) => {
            const count = costumes.filter(
              (c) =>
                (c.size_category ??
                  autoCategorizeSize(getSizeLabel(c.size, c.size_label))) ===
                cat.value
            ).length;
            if (count === 0) return null;
            const active = sizeCategoryFilter === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() =>
                  setSizeCategoryFilter(active ? "all" : cat.value)
                }
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "border-peacock-900 bg-peacock-900 text-marigold-300"
                    : `${cat.badgeClass} hover:opacity-85`
                }`}
              >
                {cat.shortLabel} ({count})
              </button>
            );
          })}
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 rounded-full border border-ivory-300 bg-white px-3 py-1 text-[11px] font-semibold text-peacock-900">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="h-3.5 w-3.5 accent-peacock-900"
            />
            Low Stock Only
          </label>
        </div>
      </div>

      {/* Costume Cards Grid */}
      {loadingRange ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl border border-ivory-300 bg-white/70"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-ivory-300 bg-white p-10 text-center">
          <p className="font-display text-lg font-semibold text-peacock-900">
            No matching costumes found
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing filters or add a new costume to the wardrobe.
          </p>
        </div>
      ) : groupBySize ? (
        <div className="space-y-6">
          {groupedBySize.map(({ meta, items }) => (
            <section key={meta.value} className="space-y-3">
              <div className="flex items-center justify-between border-b border-ivory-300 pb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <span className="text-xs text-slate-500">
                    {items.length} costume SKU(s) · {meta.hint}
                  </span>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((c) => {
                  const sizeLabel = getSizeLabel(c.size, c.size_label);
                  const sizeCatMeta = getSizeCategoryMeta(
                    c.size_category ?? autoCategorizeSize(sizeLabel)
                  );
                  return (
                    <article
                      key={c.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-ivory-300 bg-white shadow-2xs transition hover:border-peacock-700/40"
                    >
                      <div className="flex gap-4 p-4">
                        <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-xl border border-ivory-200 bg-peacock-900">
                          {c.photo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={c.photo_url}
                              alt={c.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-marigold-400">
                              <Sparkles className="h-6 w-6" />
                            </div>
                          )}
                          {c.is_low_stock && (
                            <span className="absolute left-1 top-1 rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-peacock-950">
                              {c.available_quantity === 0 ? "OUT" : "LOW"}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/admin/stock/${c.id}`}
                            className="font-display text-base font-semibold leading-snug text-peacock-900 hover:text-peacock-700"
                          >
                            {c.name}
                          </Link>
                          <p className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                            {c.sku}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                            <span className="rounded-full bg-peacock-100 px-2 py-0.5 font-medium text-peacock-900">
                              {getCategoryLabel(c.category)}
                            </span>
                            <span className="rounded-full bg-ivory-200 px-2 py-0.5 font-semibold text-peacock-900">
                              Size: {sizeLabel}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sizeCatMeta.badgeClass}`}
                            >
                              {sizeCatMeta.shortLabel}
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono-num text-xs">
                            <span className="font-bold text-peacock-900">
                              Rent {formatINR(c.rent_amount)}
                            </span>
                            <span className="font-semibold text-rani-700">
                              Buy {formatINR(c.purchase_amount ?? 0)}
                            </span>
                            <span className="text-slate-500">
                              Dep {formatINR(c.deposit_amount)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-6 border-t border-ivory-200 bg-ivory-50/70 text-center text-[10px]">
                        {[
                          { k: "Avail", v: c.available_quantity, cls: c.available_quantity === 0 ? "text-rose-700 font-bold" : "text-emerald-700 font-bold" },
                          { k: "Resv", v: c.reserved_quantity, cls: "text-amber-700 font-semibold" },
                          { k: "Rent", v: c.rented_quantity, cls: "text-teal-800 font-semibold" },
                          { k: "Clean", v: c.active_cleaning_quantity, cls: "text-indigo-700 font-semibold" },
                          { k: "Dmg", v: c.damaged_quantity, cls: "text-rose-700 font-semibold" },
                          { k: "Lost", v: c.lost_quantity, cls: "text-slate-600 font-semibold" },
                        ].map((cell) => (
                          <div
                            key={cell.k}
                            className="border-r border-ivory-200 py-2 last:border-r-0"
                          >
                            <p className="text-slate-400">{cell.k}</p>
                            <p className={`mt-0.5 font-mono-num text-xs ${cell.cls}`}>
                              {cell.v}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="mt-auto flex items-center justify-between border-t border-ivory-200 px-4 py-2.5 text-xs">
                        <span className="text-slate-500">
                          Total:{" "}
                          <strong className="font-mono-num text-peacock-900">
                            {c.total_quantity}
                          </strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustTarget(c);
                              setAdjustType("restock");
                              setAdjustQty(1);
                              setAdjustNote("");
                              setAdjustError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 px-2.5 py-1 font-medium text-peacock-900 hover:bg-ivory-100"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                            Adjust
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 px-2.5 py-1 font-medium text-peacock-900 hover:bg-ivory-100"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <Link
                            href={`/admin/stock/${c.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-peacock-900 px-2.5 py-1 font-medium text-ivory-50 hover:bg-peacock-800"
                          >
                            Details
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteCostumeError(null);
                              setDeleteTarget(c);
                            }}
                            title={`Delete ${c.name}`}
                            aria-label={`Delete ${c.name}`}
                            className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const sizeLabel = getSizeLabel(c.size, c.size_label);
            const sizeCatMeta = getSizeCategoryMeta(
              c.size_category ?? autoCategorizeSize(sizeLabel)
            );
            return (
              <article
                key={c.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-ivory-300 bg-white shadow-2xs transition hover:border-peacock-700/40"
              >
                <div className="flex gap-4 p-4">
                  <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-xl border border-ivory-200 bg-peacock-900">
                    {c.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.photo_url}
                        alt={c.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-marigold-400">
                        <Sparkles className="h-6 w-6" />
                      </div>
                    )}
                    {c.is_low_stock && (
                      <span className="absolute left-1 top-1 rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-peacock-950">
                        {c.available_quantity === 0 ? "OUT" : "LOW"}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/admin/stock/${c.id}`}
                        className="font-display text-base font-semibold leading-snug text-peacock-900 hover:text-peacock-700"
                      >
                        {c.name}
                      </Link>
                    </div>
                    <p className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                      {c.sku}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-full bg-peacock-100 px-2 py-0.5 font-medium text-peacock-900">
                        {getCategoryLabel(c.category)}
                      </span>
                      <span className="rounded-full bg-ivory-200 px-2 py-0.5 font-semibold text-peacock-900">
                        Size: {sizeLabel}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sizeCatMeta.badgeClass}`}
                      >
                        {sizeCatMeta.shortLabel}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono-num text-xs">
                      <span className="font-bold text-peacock-900">
                        Rent {formatINR(c.rent_amount)}
                      </span>
                      <span className="font-semibold text-rani-700">
                        Buy {formatINR(c.purchase_amount ?? 0)}
                      </span>
                      <span className="text-slate-500">
                        Dep {formatINR(c.deposit_amount)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6-Status Unit Breakdown */}
                <div className="grid grid-cols-6 border-t border-ivory-200 bg-ivory-50/70 text-center text-[10px]">
                  {[
                    { k: "Avail", v: c.available_quantity, cls: c.available_quantity === 0 ? "text-rose-700 font-bold" : "text-emerald-700 font-bold" },
                    { k: "Resv", v: c.reserved_quantity, cls: "text-amber-700 font-semibold" },
                    { k: "Rent", v: c.rented_quantity, cls: "text-teal-800 font-semibold" },
                    { k: "Clean", v: c.active_cleaning_quantity, cls: "text-indigo-700 font-semibold" },
                    { k: "Dmg", v: c.damaged_quantity, cls: "text-rose-700 font-semibold" },
                    { k: "Lost", v: c.lost_quantity, cls: "text-slate-600 font-semibold" },
                  ].map((cell) => (
                    <div
                      key={cell.k}
                      className="border-r border-ivory-200 py-2 last:border-r-0"
                    >
                      <p className="text-slate-400">{cell.k}</p>
                      <p className={`mt-0.5 font-mono-num text-xs ${cell.cls}`}>
                        {cell.v}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-ivory-200 px-4 py-2.5 text-xs">
                  <span className="text-slate-500">
                    Total:{" "}
                    <strong className="font-mono-num text-peacock-900">
                      {c.total_quantity}
                    </strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustTarget(c);
                        setAdjustType("restock");
                        setAdjustQty(1);
                        setAdjustNote("");
                        setAdjustError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 px-2.5 py-1 font-medium text-peacock-900 hover:bg-ivory-100"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      Adjust
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 px-2.5 py-1 font-medium text-peacock-900 hover:bg-ivory-100"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                    <Link
                      href={`/admin/stock/${c.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-peacock-900 px-2.5 py-1 font-medium text-ivory-50 hover:bg-peacock-800"
                    >
                      Details
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteCostumeError(null);
                        setDeleteTarget(c);
                      }}
                      title={`Delete ${c.name}`}
                      aria-label={`Delete ${c.name}`}
                      className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Costume Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-peacock-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-ivory-300 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-peacock-900">
                {form.id ? "Edit Costume" : "Add New Costume"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-ivory-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveCostume} className="space-y-4">
              {/* Photo Upload Row */}
              <div className="flex flex-col gap-4 rounded-2xl border border-ivory-200 bg-ivory-50/70 p-4 sm:flex-row sm:items-center">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-ivory-300 bg-peacock-900">
                  {form.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.photo_url}
                      alt="Costume preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-ivory-300">
                      No Photo
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-peacock-900/20 bg-white px-3.5 py-2 text-xs font-semibold text-peacock-900 hover:bg-ivory-50">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? "Uploading..." : "Upload Costume Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-slate-500">
                    JPEG, PNG, or WebP up to 5 MB (stored in Supabase Storage).
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Costume Name *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Chhatrapati Shivaji Maharaj Set"
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as CostumeCategory,
                      })
                    }
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm"
                  >
                    {COSTUME_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 rounded-2xl border border-ivory-200 bg-ivory-50/70 p-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-peacock-900">
                        Custom Size (Type any size — auto-categorized) *
                      </label>
                      <input
                        required
                        list="osfd-size-suggestions"
                        value={form.size_label}
                        onChange={(e) => {
                          const val = e.target.value;
                          const detected = autoCategorizeSize(val);
                          setForm({
                            ...form,
                            size_label: val,
                            size_category: form.size_category_manual
                              ? form.size_category
                              : detected,
                          });
                        }}
                        placeholder="e.g. 22, 26, 4–6 yrs, Class 3, M, XL, Free Size"
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-peacock-700"
                      />
                      <datalist id="osfd-size-suggestions">
                        {sizeSuggestions.map((s) => (
                          <option key={s} value={s} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-semibold text-peacock-900">
                        <span>Auto Size Category</span>
                        {!form.size_category_manual && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                            <Tag className="h-3 w-3" />
                            Auto-detected
                          </span>
                        )}
                      </label>
                      <select
                        value={
                          form.size_category_manual
                            ? form.size_category
                            : autoCategorizeSize(form.size_label)
                        }
                        onChange={(e) =>
                          setForm({
                            ...form,
                            size_category: e.target.value as SizeCategory,
                            size_category_manual: true,
                          })
                        }
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 text-sm"
                      >
                        {SIZE_CATEGORIES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quick-tap size chips */}
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {["20", "22", "24", "26", "28", "30", "32", "34", "36", "38", "S", "M", "L", "XL", "Free Size"].map(
                      (chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              size_label: chip,
                              size_category: autoCategorizeSize(chip),
                              size_category_manual: false,
                            })
                          }
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
                            form.size_label.trim().toLowerCase() ===
                            chip.toLowerCase()
                              ? "bg-peacock-900 text-marigold-300"
                              : "border border-ivory-300 bg-white text-slate-600 hover:bg-ivory-100"
                          }`}
                        >
                          {chip}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Total Quantity *
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.total_quantity}
                    onChange={(e) =>
                      setForm({ ...form, total_quantity: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 font-mono-num text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Low-Stock Alert Threshold
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.low_stock_threshold}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        low_stock_threshold: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 font-mono-num text-sm"
                  />
                </div>

                <div className="sm:col-span-2 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-peacock-900">
                      Rental Rate (₹) *
                    </label>
                    <input
                      required
                      type="number"
                      min={0}
                      step="10"
                      value={form.rent_amount}
                      onChange={(e) =>
                        setForm({ ...form, rent_amount: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 font-mono-num text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-peacock-900">
                      Purchasing Rate (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="50"
                      value={form.purchase_amount}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          purchase_amount: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 font-mono-num text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-peacock-900">
                      Individual Deposit (₹) *
                    </label>
                    <input
                      required
                      type="number"
                      min={0}
                      step="50"
                      value={form.deposit_amount}
                      onChange={(e) =>
                        setForm({ ...form, deposit_amount: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 font-mono-num text-sm"
                    />
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Schools have ₹0 deposit automatically.
                    </p>
                  </div>
                </div>

                {!form.id && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-peacock-900">
                      SKU (Optional — auto-generated if blank)
                    </label>
                    <input
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      placeholder="OSFD-MYTH-011"
                      className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 font-mono-num text-sm"
                    />
                  </div>
                )}

                <div className="flex items-end">
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-xs font-semibold text-peacock-900">
                    <input
                      type="checkbox"
                      checked={form.is_featured}
                      onChange={(e) =>
                        setForm({ ...form, is_featured: e.target.checked })
                      }
                      className="h-4 w-4 accent-peacock-900"
                    />
                    Feature on Public Landing Page
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Included Accessories & Notes
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Crown, flute, waist sash, jewellery..."
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-ivory-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="rounded-xl bg-peacock-900 px-5 py-2 text-sm font-semibold text-ivory-50 hover:bg-peacock-800 disabled:opacity-60"
                >
                  {saving ? "Saving..." : form.id ? "Save Changes" : "Add Costume"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Stock Status Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-peacock-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-ivory-300 bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-rani-600">
                  Update Unit Status
                </p>
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  {adjustTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-ivory-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {adjustError && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {adjustError}
              </div>
            )}

            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Action
                </label>
                <select
                  value={adjustType}
                  onChange={(e) =>
                    setAdjustType(e.target.value as StockMovementType)
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-sm"
                >
                  <option value="restock">Restock (Add New Units)</option>
                  <option value="sent_to_cleaning">Send Units to Cleaning</option>
                  <option value="cleaned">Mark Cleaning Complete</option>
                  <option value="marked_damaged">Mark Units Damaged</option>
                  <option value="repaired">Mark Damaged Units Repaired</option>
                  <option value="marked_lost">Mark Units Lost</option>
                  <option value="found">Mark Lost Units Found</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Units
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(Number(e.target.value))}
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Reason / Audit Note
                </label>
                <input
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="e.g. Dry-clean batch #12"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="rounded-xl border border-ivory-300 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjusting}
                  className="rounded-xl bg-peacock-900 px-4 py-2 text-sm font-semibold text-white hover:bg-peacock-800"
                >
                  {adjusting ? "Updating..." : "Apply Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Costume Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-peacock-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                    Delete Costume
                  </p>
                  <h3 className="font-display text-lg font-semibold text-peacock-900">
                    {deleteTarget.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-ivory-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {deleteCostumeError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {deleteCostumeError}
              </div>
            )}

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Remove <strong className="text-peacock-900">{deleteTarget.name}</strong>{" "}
              ({deleteTarget.sku}) from your active costume catalog? If this
              costume is linked to past rental invoices, it will be safely
              archived so historical bills stay intact.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingCostume}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-ivory-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-ivory-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCostume}
                onClick={handleConfirmDeleteCostume}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingCostume ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
