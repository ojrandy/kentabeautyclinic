import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

/** Products or sets, as links, and the matching "New" button. */
export function CatalogueViews({ view }: { view: "products" | "sets" }) {
  const t = useTranslations("admin.catalogue");
  const tab = cn(
    "flex min-h-11 items-center rounded-full border border-line bg-white px-4 font-semibold",
    "hover:border-leaf aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-paper",
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label={t("views.label")}>
        <ul className="flex gap-2">
          <li>
            <Link
              href="/admin/products"
              aria-current={view === "products" ? "page" : undefined}
              className={tab}
            >
              {t("views.products")}
            </Link>
          </li>
          <li>
            <Link
              href="/admin/products?view=sets"
              aria-current={view === "sets" ? "page" : undefined}
              className={tab}
            >
              {t("views.sets")}
            </Link>
          </li>
        </ul>
      </nav>
      <Link
        href={
          view === "sets" ? "/admin/products/sets/new" : "/admin/products/new"
        }
        className={buttonVariants({ variant: "primary" })}
      >
        <Plus aria-hidden className="size-5" />
        {view === "sets" ? t("newSet") : t("newProduct")}
      </Link>
    </div>
  );
}
