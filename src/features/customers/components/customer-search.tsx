import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { controlStyles } from "@/components/ui/field";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { customersHref } from "../schemas";

/** A plain GET form, like the order search: it works before scripts load. */
export function CustomerSearch({ q }: { q: string }) {
  const t = useTranslations("admin.customers.search");
  return (
    <form role="search" method="get" className="flex gap-2">
      <label htmlFor="customer-search" className="sr-only">
        {t("label")}
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted"
        />
        <input
          id="customer-search"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t("placeholder")}
          autoComplete="off"
          enterKeyHint="search"
          className={cn(controlStyles, "pl-11")}
        />
      </div>
      <button
        type="submit"
        className={buttonVariants({
          variant: "primary",
          className: "max-sm:aspect-square max-sm:px-0",
        })}
      >
        <Search aria-hidden className="size-5 sm:hidden" />
        <span className="max-sm:sr-only">{t("submit")}</span>
      </button>
      {q && (
        <Link
          href={customersHref({})}
          aria-label={t("clear")}
          title={t("clear")}
          className={buttonVariants({
            variant: "secondary",
            className: "px-3",
          })}
        >
          <X aria-hidden className="size-5" />
        </Link>
      )}
    </form>
  );
}
