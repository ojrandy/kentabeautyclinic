import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { ZoneList } from "@/features/settings/components/zone-list";
import { listZones } from "@/features/settings/server/queries";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "settings.sections.delivery");

export default async function DeliverySettingsPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireOwner();
  const t = await getTranslations("admin.settings");
  return (
    <section className="grid gap-4" aria-labelledby="settings-heading">
      <h2 id="settings-heading" className="sr-only">
        {t("sections.delivery")}
      </h2>
      <p className="max-w-3xl">{t("delivery.intro")}</p>
      <ZoneList zones={await listZones()} />
    </section>
  );
}
