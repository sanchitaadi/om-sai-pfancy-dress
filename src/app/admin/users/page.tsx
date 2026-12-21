import { UsersAndSettingsClient } from "@/components/admin/UsersAndSettingsClient";
import { listAllUsers, requireOwner } from "@/lib/auth";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const owner = await requireOwner();
  const [users, settings] = await Promise.all([
    listAllUsers(),
    repo.getShopSettings(),
  ]);

  return (
    <UsersAndSettingsClient
      initialUsers={users}
      initialSettings={settings}
      currentOwnerId={owner.id}
    />
  );
}
