import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";

// Also what staff see on an owner page: it names nothing it hides.
export default function AdminNotFound() {
  const t = useTranslations("admin.notFound");
  return (
    <div className="grid justify-items-start gap-4">
      <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
        {t("title")}
      </h1>
      <p className="max-w-prose text-muted">{t("body")}</p>
      <Link href="/admin" className={buttonVariants({ className: "mt-2" })}>
        {t("back")}
      </Link>
    </div>
  );
}
