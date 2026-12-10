import { getTranslations } from "next-intl/server";
import { ForgotPasswordForm } from "@/features/admin/components/auth-forms";
import { AuthHeading } from "@/features/admin/components/auth-heading";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "auth.forgot.metaTitle");

export default async function ForgotPasswordPage({ params }: AdminPageProps) {
  await adminLocale(params);
  const t = await getTranslations("admin.auth.forgot");

  return (
    <>
      <AuthHeading title={t("title")} intro={t("intro")} />
      <ForgotPasswordForm />
    </>
  );
}
