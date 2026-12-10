import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button-variants";
import { SetPasswordForm } from "@/features/admin/components/auth-forms";
import { AuthHeading } from "@/features/admin/components/auth-heading";
import { emailLinkFrom } from "@/features/admin/schemas";
import { getStaffMember } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { Link } from "@/i18n/navigation";

type Props = AdminPageProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "auth.setPassword.metaTitle");

/**
 * Where invitation and reset emails land. The token or code is only used when
 * the form is sent, so a mail scanner opening our link does not spend it. The
 * admin layout sends no referrer, so the token never leaves in a Referer.
 */
export default async function SetPasswordPage({ params, searchParams }: Props) {
  await adminLocale(params);
  const t = await getTranslations("admin.auth.setPassword");
  const link = emailLinkFrom(await searchParams);

  if (link) {
    const invited = "type" in link && link.type === "invite";
    return (
      <>
        <AuthHeading title={t(invited ? "inviteTitle" : "recoveryTitle")} />
        <SetPasswordForm link={link} />
      </>
    );
  }

  if (await getStaffMember()) {
    return (
      <>
        <AuthHeading title={t("changeTitle")} />
        <SetPasswordForm />
        <Link
          href="/admin"
          className={buttonVariants({ variant: "ghost", className: "-mt-2" })}
        >
          {t("cancel")}
        </Link>
      </>
    );
  }

  return (
    <>
      <AuthHeading title={t("metaTitle")} intro={t("noLink")} />
      <Link
        href="/admin/forgot-password"
        className={buttonVariants({ variant: "primary" })}
      >
        {t("requestNew")}
      </Link>
    </>
  );
}
