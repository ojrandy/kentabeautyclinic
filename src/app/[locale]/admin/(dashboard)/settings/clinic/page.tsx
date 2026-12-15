import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { ClinicForm } from "@/features/settings/components/clinic-form";
import { getClinicSettings } from "@/features/settings/server/queries";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "settings.sections.clinic");

export default async function ClinicSettingsPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireOwner();
  const t = await getTranslations("admin.settings");
  const clinic = await getClinicSettings();
  return (
    <section className="grid gap-4" aria-labelledby="settings-heading">
      <h2 id="settings-heading" className="sr-only">
        {t("sections.clinic")}
      </h2>
      {/* Keyed by version, so a save shows the stored values. */}
      <ClinicForm key={clinic.updatedAt} clinic={clinic} />
    </section>
  );
}
