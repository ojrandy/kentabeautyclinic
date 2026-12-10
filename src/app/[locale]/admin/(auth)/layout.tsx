import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { Logo } from "@/components/layout/logo";
import { adminLocale, type AdminPageProps } from "@/features/admin/server/page";
import { Link } from "@/i18n/navigation";

export default async function AuthLayout({
  children,
  params,
}: AdminPageProps & { children: React.ReactNode }) {
  await adminLocale(params);
  const t = await getTranslations("admin.auth");

  return (
    <div className="flex min-h-dvh flex-col bg-mint">
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-4 px-4 pt-6">
        <Link href="/" aria-label={t("home")} className="rounded-control py-1">
          <Logo on="light" className="h-11" />
        </Link>
        <LanguageSwitch />
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-md flex-1 px-4 py-8 outline-none sm:py-12"
      >
        <div className="grid gap-6 rounded-panel bg-paper p-6 shadow-soft sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
