import { AdminShell } from "@/components/admin/AdminShell";
import { requireAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";
import { isLocalPreviewMode } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireAuth();
  const notifications = await repo.listNotifications(25);

  return (
    <AdminShell
      profile={profile}
      initialNotifications={notifications}
      isLocalPreview={isLocalPreviewMode()}
    >
      {children}
    </AdminShell>
  );
}
