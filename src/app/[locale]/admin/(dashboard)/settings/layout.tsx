import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/features/admin/server/auth";
import { adminLocale, type AdminPageProps } from "@/features/admin/server/page";
import { SettingsNav } from "@/features/settings/components/settings-nav";

// A page's 404 renders inside this layout, so it checks the owner too:
// staff must not see the settings menu around it. Each page checks again,
// because layouts do not re-run on every navigation.
export default async function SettingsLayout({
  children,
  params,
}: AdminPageProps & { children: React.ReactNode }) {
  await adminLocale(params);
  await requireOwner();
  const t = await getTranslations("admin.nav");
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
        {t("settings")}
      </h1>
      <SettingsNav />
      {children}
    </div>
  );
}
