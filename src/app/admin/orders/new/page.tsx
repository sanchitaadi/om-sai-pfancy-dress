import { NewOrderFormClient } from "@/components/admin/NewOrderFormClient";
import { requireAuth } from "@/lib/auth";
import { addDaysISO, todayISO } from "@/lib/constants";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  await requireAuth();
  const pickup = addDaysISO(todayISO(), 1);
  const ret = addDaysISO(todayISO(), 3);
  const costumes = await repo.listCostumesWithAvailability(pickup, ret);

  return (
    <NewOrderFormClient
      initialCostumes={costumes}
      initialPickup={pickup}
      initialReturn={ret}
    />
  );
}
