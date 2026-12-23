import { NewOrderFormClient } from "@/components/admin/NewOrderFormClient";
import { requireAuth } from "@/lib/auth";
import { addDaysISO, todayISO } from "@/lib/constants";
import { repo } from "@/lib/repository";
import type { OrderRateType } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  await requireAuth();
  const params = await searchParams;
  const pickup = addDaysISO(todayISO(), 1);
  const ret = addDaysISO(todayISO(), 3);
  const costumes = await repo.listCostumesWithAvailability(pickup, ret);
  const defaultRateMode: OrderRateType =
    params.mode === "purchase" ? "purchase" : "rental";

  return (
    <NewOrderFormClient
      initialCostumes={costumes}
      initialPickup={pickup}
      initialReturn={ret}
      defaultRateMode={defaultRateMode}
    />
  );
}
