import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { isAuditArea } from "@/features/settings/audit";
import { AuditList } from "@/features/settings/components/audit-list";
import {
  AUDIT_PAGE_SIZE,
  listAudit,
} from "@/features/settings/server/queries";

type Props = AdminPageProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "settings.sections.activity");

export default async function ActivityPage({ params, searchParams }: Props) {
  const locale = await adminLocale(params);
  await requireOwner();
  const t = await getTranslations("admin.settings");
  const query = await searchParams;
  const area = isAuditArea(query.area) ? query.area : null;
  const requested = Number(query.page);
  const page =
    Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  const { entries, total } = await listAudit({ area, page });
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));

  return (
    <section className="grid gap-4" aria-labelledby="settings-heading">
      <h2 id="settings-heading" className="sr-only">
        {t("sections.activity")}
      </h2>
      <p className="max-w-3xl">{t("activity.intro")}</p>
      <AuditList
        entries={entries}
        area={area}
        page={Math.min(page, pages)}
        pages={pages}
        locale={locale}
      />
    </section>
  );
}
