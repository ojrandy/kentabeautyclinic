import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";
import { PAGE_CLASS } from "./page-class";

function Busy({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations("shop");
  return (
    // Not a <main>: for a moment while streaming it sits beside the page's own.
    <div
      aria-busy
      data-shop-loading
      className={cn(PAGE_CLASS, "flex-1", className)}
    >
      <p className="sr-only" role="status">
        {t("loading")}
      </p>
      {children}
    </div>
  );
}

/** The shop grid while the catalogue loads. */
export function ShopSkeleton() {
  return (
    <Busy className="grid grid-cols-1 gap-6 py-8 lg:py-12">
      <Skeleton className="h-10 w-40 md:h-14" />
      <Skeleton className="h-5 w-72 max-w-full" />
      <div className="flex gap-2 overflow-hidden">
        {["w-36", "w-32", "w-32", "w-40", "w-28", "w-24"].map(
          (width, index) => (
            <Skeleton
              key={index}
              className={cn("h-11 shrink-0 rounded-full", width)}
            />
          ),
        )}
      </div>
      <Skeleton className="h-11 w-full" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="grid gap-2">
            <Skeleton className="aspect-[4/5] rounded-panel" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        ))}
      </div>
    </Busy>
  );
}
