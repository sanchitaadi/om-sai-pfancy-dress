import { ReportsClient } from "@/components/admin/ReportsClient";
import { requireOwner } from "@/lib/auth";
import { addDaysISO, todayISO } from "@/lib/constants";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireOwner();
  const start = addDaysISO(todayISO(), -30);
  const end = addDaysISO(todayISO(), 30);
  const report = await repo.getOwnerReport(start, end);

  return <ReportsClient initialReport={report} />;
}
