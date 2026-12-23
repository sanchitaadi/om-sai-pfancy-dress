import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NewOrderFormClient } from "@/components/admin/NewOrderFormClient";
import { requireAuth } from "@/lib/auth";
import { ORDER_STATUS_META } from "@/lib/constants";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function EditOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAuth();
  const { id } = await params;
  const order = await repo.getOrderDetail(id);
  if (!order) notFound();

  const locked = ["returned", "cleaned", "closed", "cancelled"].includes(
    order.status
  );

  if (locked) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Link
          href={`/admin/orders/${order.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-peacock-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Order {order.order_number}
        </Link>

        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-700" />
            <h2 className="font-display text-xl font-semibold">
              Order Cannot Be Edited
            </h2>
          </div>
          <p className="mt-2 text-sm">
            Order <strong className="font-mono-num">{order.order_number}</strong>{" "}
            is currently marked{" "}
            <strong>{ORDER_STATUS_META[order.status].label}</strong>. Orders can
            be edited while in Booked, Packed, or Delivered status.
          </p>
        </div>
      </div>
    );
  }

  const costumes = await repo.listCostumesWithAvailability(
    order.pickup_date,
    order.return_date,
    order.id
  );

  return (
    <NewOrderFormClient
      initialCostumes={costumes}
      initialPickup={order.pickup_date}
      initialReturn={order.return_date}
      existingOrder={order}
    />
  );
}
