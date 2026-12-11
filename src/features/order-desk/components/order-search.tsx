import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { controlStyles } from "@/components/ui/field";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { listHref } from "../schemas";
import type { Tab } from "../statuses";

/** A plain GET form: it works before any script loads, and the address keeps the search. */
export function OrderSearch({ q, tab }: { q: string; tab: Tab }) {
  const t = useTranslations("admin.orders.search");
  return (
    <form role="search" method="get" className="flex gap-2">
      {tab !== "todo" && tab !== "all" && (
        <input type="hidden" name="status" value={tab} />
      )}
      <label htmlFor="order-search" className="sr-only">
        {t("label")}
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted"
        />
        <input
          id="order-search"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t("placeholder")}
          autoComplete="off"
          enterKeyHint="search"
          className={cn(controlStyles, "pl-11")}
        />
      </div>
      {/* Icon only on phones, so the field keeps room for the French hint. */}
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
          href={listHref({ tab })}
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
