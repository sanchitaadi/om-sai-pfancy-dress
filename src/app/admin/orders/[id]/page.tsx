import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { OrderDetailClient } from "@/components/admin/OrderDetailClient";
import { requireAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";
import { getAppBaseUrl } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireAuth();
  const { id } = await params;
  const [order, shopSettings, reqHeaders] = await Promise.all([
    repo.getOrderDetail(id),
    repo.getShopSettings(),
    headers(),
  ]);

  if (!order) notFound();

  return (
    <OrderDetailClient
      initialOrder={order}
      userRole={profile.role}
      appBaseUrl={getAppBaseUrl(reqHeaders)}
      shopSettings={shopSettings}
    />
  );
}
