import { StockCatalogClient } from "@/components/admin/StockCatalogClient";
import { requireAuth } from "@/lib/auth";
import { todayISO } from "@/lib/constants";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminStockPage({
  searchParams,
}: {
  searchParams: Promise<{ lowStock?: string }>;
}) {
  await requireAuth();
  const params = await searchParams;
  const today = todayISO();
  const costumes = await repo.listCostumesWithAvailability(today, today);

  return (
    <StockCatalogClient
      initialCostumes={costumes}
      initialStart={today}
      initialEnd={today}
      initialLowStockOnly={params.lowStock === "1"}
    />
  );
}
