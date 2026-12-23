import { OrdersListClient } from "@/components/admin/OrdersListClient";
import { requireAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const profile = await requireAuth();
  const params = await searchParams;
  const orders = await repo.listOrders();

  return (
    <OrdersListClient
      initialOrders={orders}
      initialFilter={params.filter || "all"}
      userRole={profile.role}
    />
  );
}
