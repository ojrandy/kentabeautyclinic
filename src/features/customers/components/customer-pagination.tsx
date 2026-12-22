import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { customersHref, PAGE_SIZE, type CustomerParams } from "../schemas";

export function CustomerPagination({
  params,
  total,
}: {
  params: CustomerParams;
  total: number;
}) {
  const t = useTranslations("admin.customers.list");
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(params.page, pages);
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  const link = buttonVariants({ variant: "secondary", size: "sm" });

  return (
    <nav
      aria-label={t("pages")}
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-sm text-muted tabular-nums">
        {t("showing", { from, to, total })}
      </p>
      {pages > 1 && (
        <div className="flex gap-2">
          {page > 1 && (
            <Link
              href={customersHref({ ...params, page: page - 1 })}
              className={link}
            >
              <ChevronLeft aria-hidden className="size-4" />
              {t("previous")}
            </Link>
          )}
          {page < pages && (
            <Link
              href={customersHref({ ...params, page: page + 1 })}
              className={link}
            >
              {t("next")}
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
