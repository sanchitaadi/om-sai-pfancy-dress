import { LandingClient } from "@/components/landing/LandingClient";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, showcaseCostumes] = await Promise.all([
    repo.getShopSettings(),
    repo.getPublicShowcaseCostumes(),
  ]);

  return (
    <LandingClient settings={settings} showcaseCostumes={showcaseCostumes} />
  );
}
