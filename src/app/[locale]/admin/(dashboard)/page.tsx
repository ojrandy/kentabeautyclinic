import { getTranslations } from "next-intl/server";
import { PendingSection } from "@/features/admin/components/pending-section";
import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.overview");

export default async function OverviewPage({ params }: AdminPageProps) {
  await adminLocale(params);
  const member = await requireStaff();
  const t = await getTranslations("admin");

  return (
    <div className="grid gap-6">
      <p className="text-lg text-muted">
        {t("welcome", { name: member.fullName })}
      </p>
      <PendingSection section="overview" />
    </div>
  );
}
