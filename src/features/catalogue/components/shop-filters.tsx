"use client";

import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { shopQuery, SORTS, type ShopParams, type Sort } from "../shop";

const TYPING_PAUSE_MS = 350;

/**
 * Search and sort. A plain GET form, so it works before JavaScript loads; with
 * it, the address updates as the visitor types or picks a sort, and Back
 * steps through earlier filters only for deliberate changes.
 */
export function ShopFilters({ params }: { params: ShopParams }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.query);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Follow the address when it changes from outside, such as a category link.
  const [sort, setSort] = useState(params.sort);
  const [seen, setSeen] = useState(params);
  if (params.query !== seen.query || params.sort !== seen.sort) {
    setSeen(params);
    setQuery(params.query);
    setSort(params.sort);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (next: Partial<ShopParams>, mode: "push" | "replace") => {
    clearTimeout(timer.current);
    startTransition(() => {
      router[mode](
        { pathname: "/shop", query: shopQuery({ ...params, ...next }) },
        { scroll: false },
      );
    });
  };

  return (
    <form
      role="search"
      method="get"
      aria-busy={pending || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        go({ query: query.trim() }, "push");
      }}
      className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
    >
      {params.category && (
        <input type="hidden" name="category" value={params.category} />
      )}
      <div className="grid gap-1.5">
        <label htmlFor="shop-search" className="font-semibold">
          {t("search")}
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-3 left-4 size-5 text-muted"
            />
            <input
              id="shop-search"
              name="q"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              maxLength={80}
              value={query}
              placeholder={t("searchPlaceholder")}
              onChange={(event) => {
                const value = event.target.value;
                setQuery(value);
                clearTimeout(timer.current);
                timer.current = setTimeout(
                  () => go({ query: value.trim() }, "replace"),
                  TYPING_PAUSE_MS,
                );
              }}
              className={cn(
                "block min-h-11 w-full rounded-control border border-edge bg-white py-2.5 pr-12 pl-12 text-base text-ink placeholder:text-muted hover:border-leaf",
                "[&::-webkit-search-cancel-button]:hidden",
              )}
            />
            {query && (
              <IconButton
                label={t("clearSearch")}
                icon={<X aria-hidden className="size-5" />}
                variant="ghost"
                className="absolute top-0 right-0"
                onClick={() => {
                  setQuery("");
                  go({ query: "" }, "push");
                }}
              />
            )}
          </div>
          <Button type="submit" variant="secondary" loading={pending}>
            {t("searchSubmit")}
          </Button>
        </div>
      </div>
      <Select
        label={t("sort")}
        name="sort"
        value={sort}
        onChange={(event) => {
          const next = event.target.value as Sort;
          setSort(next);
          go({ query: query.trim(), sort: next }, "push");
        }}
        className="sm:w-60"
      >
        {SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {t(`sorts.${sort}`)}
          </option>
        ))}
      </Select>
    </form>
  );
}
