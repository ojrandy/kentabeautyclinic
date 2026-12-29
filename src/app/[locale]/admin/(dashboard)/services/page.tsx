import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button-variants";
import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { AdminServiceList } from "@/features/catalogue-editor/components/service-table";
import { listAdminServices } from "@/features/catalogue-editor/server/queries";
import { Link } from "@/i18n/navigation";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.services");

export default async function ServicesPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireStaff();
  const t = await getTranslations("admin");
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
            {t("nav.services")}
          </h1>
          <p className="max-w-prose text-muted">{t("services.intro")}</p>
        </div>
        <Link href="/admin/services/new" className={buttonVariants()}>
          <Plus aria-hidden className="size-5" />
          {t("services.new")}
        </Link>
      </div>
      <AdminServiceList rows={await listAdminServices()} />
    </div>
  );
}
