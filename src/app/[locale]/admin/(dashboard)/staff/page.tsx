import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { InviteForm } from "@/features/staff/components/invite-form";
import { StaffList } from "@/features/staff/components/staff-list";
import { listStaff } from "@/features/staff/server/queries";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.staff");

export default async function StaffPage({ params }: AdminPageProps) {
  await adminLocale(params);
  const member = await requireOwner();
  const t = await getTranslations("admin");
  const people = await listStaff();

  return (
    <div className="grid gap-5">
      <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
        {t("nav.staff")}
      </h1>
      <p className="max-w-3xl">{t("staff.intro")}</p>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <StaffList people={people} currentId={member.id} />
        <div className="lg:sticky lg:top-6">
          <InviteForm />
        </div>
      </div>
    </div>
  );
}
