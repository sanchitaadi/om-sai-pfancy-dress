"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Lock,
  MessageCircle,
  Phone,
  RotateCcw,
  Search,
  Sparkles,
  Ticket,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PwaInstallButton } from "@/components/pwa/PwaSupport";
import {
  COSTUME_CATEGORIES,
  formatINR,
  getCategoryLabel,
  getSizeLabel,
} from "@/lib/constants";
import type { ShopSettings, ShowcaseCostume } from "@/lib/types";
import { use3DCapability } from "@/lib/use3DCapability";
import type { RailOutfitMeta } from "./CostumeRail3D";
import { RAIL_OUTFITS } from "./CostumeRail3D";
import { CostumeRailFallback } from "./CostumeRailFallback";
import { VelvetCurtains } from "./VelvetCurtains";

const CostumeRail3D = dynamic(
  () => import("./CostumeRail3D").then((m) => m.CostumeRail3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-6">
        <div className="relative w-3/4 max-w-xl">
          <div className="h-1.5 w-full animate-pulse rounded-full bg-gradient-to-r from-marigold-600 via-marigold-300 to-marigold-600 opacity-75" />
          <div className="mt-5 grid grid-cols-6 gap-3 opacity-35">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl bg-gradient-to-b from-peacock-700/60 to-rani-700/40"
                style={{ animationDelay: `${i * 90}ms` }}
              />
            ))}
          </div>
        </div>
        <span className="text-xs font-medium tracking-wide text-marigold-300/85">
          Illuminating the 3D wardrobe rail...
        </span>
      </div>
    ),
  }
);

interface Props {
  settings: ShopSettings;
  showcaseCostumes: ShowcaseCostume[];
}

export function LandingClient({ settings, showcaseCostumes }: Props) {
  const router = useRouter();
  const capability = use3DCapability();
  const heroStageRef = useRef<HTMLElement>(null);
  const railViewportRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0);

  const [inView, setInView] = useState(true);
  const [hoveredOutfit, setHoveredOutfit] = useState<RailOutfitMeta | null>(null);
  const [curtainReplay, setCurtainReplay] = useState(0);
  const [trackInput, setTrackInput] = useState("");
  const [trackHint, setTrackHint] = useState<string | null>(null);

  // Pause 3D render loop when hero is scrolled out of view
  useEffect(() => {
    const el = railViewportRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => setInView(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Lenis smooth scroll + GSAP ScrollTrigger synced to 3D costume rail slide
  useEffect(() => {
    if (!capability.ready || capability.reducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const raf = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      if (heroStageRef.current) {
        ScrollTrigger.create({
          trigger: heroStageRef.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          },
        });
      }

      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.fromTo(
          el,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 86%",
              once: true,
            },
          }
        );
      });
    });

    return () => {
      ctx.revert();
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, [capability.ready, capability.reducedMotion]);

  function handleTrackSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = trackInput.trim();
    if (!raw) return;

    // Accept either a pasted full URL (.../track/<token>) or raw token
    const match = raw.match(/\/track\/([A-Za-z0-9_-]+)/);
    const token = match ? match[1] : raw;

    if (!/^[A-Za-z0-9_-]{24,128}$/.test(token)) {
      setTrackHint(
        "Please paste the private tracking link sent on WhatsApp (sequential order numbers are kept private)."
      );
      return;
    }

    setTrackHint(null);
    router.push(`/track/${token}`);
  }

  const whatsappInquiryUrl = `https://wa.me/${settings.whatsapp_number.replace(/\D/g, "")}?text=${encodeURIComponent(
    `Namaste ${settings.shop_name}! I would like to enquire about renting costumes for an upcoming event.`
  )}`;

  return (
    <div className="min-h-screen bg-ivory-100 text-[#182026]">
      {/* Opening Show-Night Velvet Curtains */}
      <VelvetCurtains
        reducedMotion={capability.reducedMotion}
        replayKey={curtainReplay}
      />

      {/* Sticky Theatrical Header */}
      <header className="sticky top-0 z-40 border-b border-marigold-400/20 bg-peacock-950/90 text-ivory-50 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marigold-500/20 ring-1 ring-marigold-400/60">
              <Sparkles className="h-4 w-4 text-marigold-400" />
            </div>
            <div>
              <span className="font-display text-lg font-semibold tracking-tight text-ivory-50">
                {settings.shop_name}
              </span>
              <span className="hidden text-[10px] uppercase tracking-[0.22em] text-marigold-400 sm:block">
                Show-Night Wardrobe
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-ivory-200/85 md:flex">
            <a href="#collections" className="transition hover:text-marigold-300">
              Collections
            </a>
            <a href="#how-it-works" className="transition hover:text-marigold-300">
              How Renting Works
            </a>
            <a href="#schools" className="transition hover:text-marigold-300">
              School Bulk Orders
            </a>
            <a href="#track-order" className="transition hover:text-marigold-300">
              Track Order
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <PwaInstallButton variant="navbar" />
            <a
              href={whatsappInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-xl bg-marigold-500 px-3.5 py-2 text-xs font-semibold text-peacock-950 transition hover:bg-marigold-400 sm:inline-flex"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Book on WhatsApp
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-semibold text-ivory-100 transition hover:border-marigold-400/50 hover:bg-white/10"
            >
              <Lock className="h-3.5 w-3.5 text-marigold-400" />
              Staff Login
            </Link>
          </div>
        </div>
      </header>

      {/* HERO STAGE: Velvet Backdrop + 3D Hanging Costume Rail */}
      <section
        ref={heroStageRef}
        className="relative overflow-hidden bg-peacock-900 pb-16 pt-10 text-ivory-50 sm:pb-24 sm:pt-14"
      >
        <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-65" />
        {/* Warm theatrical footlights */}
        <div className="pointer-events-none absolute left-1/2 top-0 h-96 w-[38rem] -translate-x-1/2 rounded-full bg-marigold-500/18 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-rani-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 top-24 h-80 w-80 rounded-full bg-peacock-600/25 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-marigold-400/40 bg-peacock-950/60 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-marigold-300">
              <Sparkles className="h-3.5 w-3.5 text-marigold-400" />
              {settings.tagline}
            </div>

            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ivory-50 sm:text-6xl">
              Every Character,{" "}
              <span className="italic text-marigold-400">Pressed & Ready</span>{" "}
              for Show Night.
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-ivory-200/85 sm:text-base">
              From Bal Krishna & Rani Lakshmibai to Garba troupes, animals, and
              ISRO astronauts — steam-sanitized costumes for school annual days,
              competitions, and festive stages.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <a
                href={whatsappInquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-2xl bg-marigold-500 px-6 py-3 text-sm font-semibold text-peacock-950 shadow-lg shadow-marigold-500/25 transition hover:bg-marigold-400"
              >
                <MessageCircle className="h-4 w-4" />
                Enquire on WhatsApp
              </a>
              <a
                href="#track-order"
                className="inline-flex items-center gap-2 rounded-2xl border border-ivory-200/25 bg-white/10 px-6 py-3 text-sm font-semibold text-ivory-50 backdrop-blur-xs transition hover:border-marigold-400/60 hover:bg-white/15"
              >
                <Ticket className="h-4 w-4 text-marigold-400" />
                Track Your Order
              </a>
            </div>
          </div>

          {/* 3D Interactive Hanging Costume Rail Stage */}
          <div
            ref={railViewportRef}
            className="relative mx-auto mt-10 h-[360px] max-w-6xl overflow-hidden rounded-3xl border border-marigold-400/35 bg-gradient-to-b from-[#041319] via-[#07202A] to-[#041117] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.75)] sm:h-[460px]"
          >
            {/* Subtle Side Velvet Proscenium Vignette */}
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-peacock-950/90 to-transparent sm:w-16" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-peacock-950/90 to-transparent sm:w-16" />
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-12 bg-gradient-to-b from-peacock-950/70 to-transparent" />

            {/* Stage Lighting Top Bar */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 py-3 text-[11px]">
              <span className="rounded-full border border-marigold-400/20 bg-peacock-950/75 px-3.5 py-1 text-ivory-200/85 backdrop-blur-md">
                {capability.canUse3D
                  ? "Hover outfits to sway · Scroll to glide the wardrobe rail"
                  : "Wardrobe Rail Showcase"}
              </span>
              {!capability.reducedMotion && (
                <button
                  type="button"
                  onClick={() => setCurtainReplay((k) => k + 1)}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-marigold-400/40 bg-peacock-950/80 px-3.5 py-1 text-marigold-300 backdrop-blur-md transition hover:bg-peacock-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  Curtain Reveal
                </button>
              )}
            </div>

            {capability.ready && capability.canUse3D ? (
              <CostumeRail3D
                scrollProgressRef={scrollProgressRef}
                inView={inView}
                activeOutfitId={hoveredOutfit?.id ?? null}
                onSelectHover={setHoveredOutfit}
              />
            ) : (
              <CostumeRailFallback
                reducedMotion={capability.reducedMotion}
                onHover={setHoveredOutfit}
              />
            )}

            {/* Hovered Garment Silk Tag Callout */}
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2">
              {hoveredOutfit ? (
                <div className="flex items-center gap-3 rounded-2xl border border-marigold-400/60 bg-peacock-950/92 px-4 py-2 text-xs shadow-2xl backdrop-blur-md">
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-2 ring-marigold-400/40"
                    style={{ backgroundColor: hoveredOutfit.skirtColor }}
                  />
                  <span className="font-display text-sm font-semibold text-ivory-50">
                    {hoveredOutfit.name}
                  </span>
                  <span className="hidden text-ivory-300/80 sm:inline">
                    · {hoveredOutfit.category}
                  </span>
                  <span className="rounded-full bg-marigold-500/20 px-2.5 py-0.5 font-mono-num font-bold text-marigold-300">
                    From {hoveredOutfit.rent}
                  </span>
                </div>
              ) : (
                <p className="rounded-full border border-white/10 bg-peacock-950/75 px-4 py-1.5 text-[11px] text-ivory-200/85 backdrop-blur-md">
                  6 Signature Stage Costumes · Hover the brass rail or tap a
                  theme below
                </p>
              )}
            </div>
          </div>

          {/* Interactive Outfit Spotlight Selector Bar */}
          <div className="mx-auto mt-3 flex max-w-4xl flex-wrap items-center justify-center gap-2">
            {RAIL_OUTFITS.map((outfit) => {
              const active = hoveredOutfit?.id === outfit.id;
              return (
                <button
                  key={outfit.id}
                  type="button"
                  onMouseEnter={() => setHoveredOutfit(outfit)}
                  onMouseLeave={() => setHoveredOutfit(null)}
                  onClick={() =>
                    setHoveredOutfit((prev) =>
                      prev?.id === outfit.id ? null : outfit
                    )
                  }
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "border-marigold-400 bg-marigold-500/20 text-marigold-200 shadow-sm"
                      : "border-white/15 bg-peacock-950/55 text-ivory-200/80 hover:border-marigold-400/45 hover:text-ivory-50"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: outfit.skirtColor }}
                  />
                  <span>{outfit.name.split(" ").slice(0, 2).join(" ")}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="gold-trim-line absolute inset-x-0 bottom-0 h-[3px]" />
      </section>

      {/* FEATURED COLLECTIONS & SHOWCASE */}
      <section id="collections" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div data-reveal className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rani-600">
              Backstage Wardrobe
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-peacock-900 sm:text-4xl">
              Curated Themes for Every Stage
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-600">
            Every set includes matched accessories, crowns, props, and fresh
            steam-sanitization before every rental.
          </p>
        </div>

        {/* Category Pills */}
        <div data-reveal className="mt-6 flex flex-wrap gap-2">
          {COSTUME_CATEGORIES.slice(0, 7).map((cat) => (
            <span
              key={cat.value}
              className="inline-flex items-center gap-2 rounded-full border border-ivory-300 bg-white px-4 py-1.5 text-xs font-semibold text-peacock-900 shadow-2xs"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: cat.accent }}
              />
              {cat.label}
            </span>
          ))}
        </div>

        {/* Featured Costumes Grid */}
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {showcaseCostumes.map((c) => (
            <article
              key={c.id}
              data-reveal
              className="group flex flex-col overflow-hidden rounded-3xl border border-ivory-300 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-marigold-500/60 hover:shadow-lg"
            >
              <div className="relative h-56 overflow-hidden bg-peacock-900">
                {c.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.photo_url}
                    alt={c.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : null}
                <span className="absolute left-3 top-3 rounded-full bg-peacock-950/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-marigold-300 backdrop-blur-xs">
                  {getCategoryLabel(c.category)}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-display text-lg font-semibold leading-snug text-peacock-900">
                  {c.name}
                </h3>
                {c.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {c.description}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between border-t border-ivory-200 pt-3 text-xs">
                  <span className="rounded-full bg-ivory-200 px-2.5 py-0.5 font-medium text-peacock-900">
                    {getSizeLabel(c.size)}
                  </span>
                  <span className="font-mono-num text-sm font-bold text-rani-700">
                    {formatINR(c.rent_amount)}
                    <span className="font-sans text-[11px] font-normal text-slate-500">
                      {" "}
                      / rental
                    </span>
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* THREE ACTS OF RENTING */}
      <section
        id="how-it-works"
        className="border-y border-ivory-300 bg-ivory-200/60 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div data-reveal className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rani-600">
              Seamless From Rehearsal To Encore
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-peacock-900 sm:text-4xl">
              Three Acts to Show Night
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                act: "Act I",
                title: "Reserve Your Exact Dates",
                desc: "We check date-range availability in real time so your child's or school troupe's sizes are locked exclusively for your event — zero double booking.",
                icon: CalendarCheck,
              },
              {
                act: "Act II",
                title: "Pressed, Packed & Tracked Live",
                desc: "Every costume is steam-cleaned, accessorized, and packed in a garment bag. Receive a private WhatsApp tracking link to watch every milestone.",
                icon: Sparkles,
              },
              {
                act: "Act III",
                title: "Perform & Hassle-Free Return",
                desc: "Drop costumes back after the curtain falls. Security deposits are refunded transparently right after quick wardrobe inspection.",
                icon: CheckCircle2,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.act}
                  data-reveal
                  className="rounded-3xl border border-ivory-300 bg-white p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold italic text-rani-600">
                      {item.act}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-peacock-900 text-marigold-400">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <h3 className="mt-4 font-display text-xl font-semibold text-peacock-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SCHOOL BULK ORDERS + TRACK ORDER LAUNCHER */}
      <section id="schools" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* School Spotlight */}
          <div
            data-reveal
            className="relative overflow-hidden rounded-3xl bg-peacock-900 p-8 text-ivory-50 lg:col-span-7"
          >
            <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-50" />
            <div className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-rani-600/30 blur-3xl" />

            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full bg-rani-600/30 px-3 py-1 text-xs font-semibold text-marigold-300 ring-1 ring-rani-500/40">
                <Building2 className="h-3.5 w-3.5" />
                For Schools & Dance Academies
              </div>
              <h2 className="mt-4 font-display text-3xl font-semibold leading-tight">
                Annual Day Troupes & Bulk Class Bookings
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ivory-200/85">
                Coordinating 15 Garba dancers or an entire Ramayana cast? We
                label every garment bag by size, lock multi-size inventory in
                advance, provide GST-ready printable invoices, and share one
                live tracking link for your school coordinator.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={whatsappInquiryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-2xl bg-marigold-500 px-5 py-3 text-sm font-semibold text-peacock-950 transition hover:bg-marigold-400"
                >
                  <MessageCircle className="h-4 w-4" />
                  Request School Quote
                </a>
                <a
                  href={`tel:${settings.public_phone.replace(/[^+\d]/g, "")}`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-ivory-50 transition hover:bg-white/15"
                >
                  <Phone className="h-4 w-4" />
                  {settings.public_phone}
                </a>
              </div>
            </div>
          </div>

          {/* Track Your Order Card */}
          <div
            id="track-order"
            data-reveal
            className="flex flex-col justify-between rounded-3xl border border-ivory-300 bg-white p-8 shadow-sm lg:col-span-5"
          >
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-marigold-100 px-3 py-1 text-xs font-semibold text-peacock-900">
                <Ticket className="h-3.5 w-3.5 text-marigold-600" />
                Private Order Tracking
              </div>
              <h2 className="mt-3 font-display text-2xl font-semibold text-peacock-900">
                Already Booked With Us?
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Paste the private tracking link or token sent to your WhatsApp
                to see live packing status, costumes, and pickup/return dates —
                no login required.
              </p>

              <form onSubmit={handleTrackSubmit} className="mt-5 space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={trackInput}
                    onChange={(e) => setTrackInput(e.target.value)}
                    placeholder="Paste your /track/... link or secret token"
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 py-3 pl-10 pr-3.5 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                  />
                </div>
                {trackHint && (
                  <p className="text-xs font-medium text-rani-700">{trackHint}</p>
                )}
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-peacock-900 px-4 py-3 text-sm font-semibold text-ivory-50 transition hover:bg-peacock-800"
                >
                  Open Live Tracker
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>

            <p className="mt-5 border-t border-ivory-200 pt-4 text-[11px] text-slate-500">
              For privacy, sequential order numbers cannot be looked up
              publicly. Tracking pages never display addresses, phone numbers,
              or student names.
            </p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-marigold-400/20 bg-peacock-950 py-10 text-ivory-200">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="font-display text-xl font-semibold text-ivory-50">
              {settings.shop_name}
            </p>
            <p className="mt-1 text-xs text-ivory-300/75">
              {settings.invoice_address}
            </p>
            <p className="mt-0.5 font-mono-num text-xs text-marigold-400">
              {settings.public_phone}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <a
              href={whatsappInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-ivory-200 hover:text-marigold-300"
            >
              WhatsApp Desk
            </a>
            <Link
              href="/login"
              className="rounded-lg border border-white/15 px-3 py-1.5 text-ivory-200 hover:border-marigold-400/50 hover:text-ivory-50"
            >
              Staff & Owner Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
