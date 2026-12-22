import type { Metadata } from "next";
import { headers } from "next/headers";
import { GarmentBagStage } from "@/components/tracking/GarmentBagStage";
import { TrackingPageClient } from "@/components/tracking/TrackingPageClient";
import { repo } from "@/lib/repository";
import {
  extractClientIp,
  hashIp,
  isValidTrackingTokenFormat,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Tracking — Om Sai Fancy Dress",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default async function PublicTrackingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const reqHeaders = await headers();
  const ipHash = hashIp(extractClientIp(reqHeaders));

  // Rate limit public tracking page loads (30 / minute per IP)
  const rate = await repo.checkRateLimit(`track_page:${ipHash}`, 30, 60);
  if (!rate.allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-peacock-900 px-4 text-center text-ivory-50">
        <div className="max-w-md rounded-3xl border border-marigold-400/30 bg-ivory-50 p-8 text-peacock-900">
          <h1 className="font-display text-2xl font-semibold">
            Too Many Requests
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Please wait {rate.retry_after} seconds before refreshing your order
            tracking link.
          </p>
        </div>
      </div>
    );
  }

  // Never allow sequential IDs or short strings
  if (!isValidTrackingTokenFormat(token)) {
    const shop = await repo.getShopSettings();
    return (
      <TrackingPageClient
        token={token}
        data={{
          state: "not_found",
          shop_name: shop.shop_name,
          shop_phone: shop.public_phone,
          shop_whatsapp: shop.whatsapp_number,
        }}
      />
    );
  }

  const rawData = await repo.getPublicTrackingByToken(token);
  const {
    total_rent: _r,
    deposit_required: _d,
    balance_due: _b,
    refundable_deposit: _ref,
    ...data
  } = rawData;
  void _r;
  void _d;
  void _b;
  void _ref;
  return (
    <TrackingPageClient
      token={token}
      data={data}
      stageSlot={
        data.state === "ok" && data.status ? (
          <GarmentBagStage status={data.status} />
        ) : undefined
      }
    />
  );
}
