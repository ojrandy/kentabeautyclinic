import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { SignInForm } from "@/features/admin/components/auth-forms";
import { AuthHeading } from "@/features/admin/components/auth-heading";
import { signOut } from "@/features/admin/server/auth-actions";
import { getSignedInEmail, getStaffMember } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { redirect } from "@/i18n/navigation";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "auth.signIn.metaTitle");

export default async function SignInPage({ params }: AdminPageProps) {
  const locale = await adminLocale(params);
  if (await getStaffMember()) redirect({ href: "/admin", locale });
  const t = await getTranslations("admin.auth.signIn");
  // A session without access: deactivated, or never given a profile.
  const strandedEmail = await getSignedInEmail();

  return (
    <>
      <AuthHeading title={t("title")} intro={t("intro")} />
      {strandedEmail ? (
        <div className="grid gap-5">
          <p
            role="alert"
            data-auth-failure="unauthorised"
            className="rounded-control bg-warning-soft p-4 font-semibold text-warning"
          >
            {t("noAccess", { email: strandedEmail })}
          </p>
          <form action={signOut}>
            <Button type="submit" variant="secondary" className="w-full">
              {t("signOut")}
            </Button>
          </form>
        </div>
      ) : (
        <SignInForm />
      )}
    </>
  );
}
