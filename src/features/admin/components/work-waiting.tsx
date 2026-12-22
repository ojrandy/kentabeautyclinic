import {
  ChevronRight,
  CircleCheck,
  FileCheck2,
  PackageOpen,
  ReceiptText,
  Truck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

export type WorkCounts = {
  payments: number;
  confirm: number;
  quotes: number;
  lowStock: number;
};

type Item = {
  key: keyof WorkCounts;
  href: string;
  icon: ReactNode;
};

// Most urgent first: money a customer says they sent, then orders to accept.
const ITEMS: readonly Item[] = [
  {
    key: "payments",
    href: "/admin/orders?status=payment_review",
    icon: <FileCheck2 />,
  },
  { key: "confirm", href: "/admin/orders?status=new", icon: <ReceiptText /> },
  {
    key: "quotes",
    href: "/admin/orders?status=awaiting_quote",
    icon: <Truck />,
  },
  { key: "lowStock", href: "#low-stock", icon: <PackageOpen /> },
];

/** The dashboard's first answer: what needs someone now. */
export function WorkWaiting({ counts }: { counts: WorkCounts }) {
  const t = useTranslations("admin.overview.work");
  const total = ITEMS.reduce((sum, item) => sum + counts[item.key], 0);

  return (
    <section aria-labelledby="work-title" className="grid gap-3">
      <h2
        id="work-title"
        className="font-display text-xl font-semibold text-forest"
      >
        {t("title")}
      </h2>
      {total === 0 && (
        <p className="flex items-start gap-3 rounded-panel bg-mint p-4 text-leaf-deep">
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
          {t("none")}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ITEMS.map((item) => {
          const count = counts[item.key];
          const waiting = count > 0;
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  "flex size-10 items-center justify-center rounded-full [&_svg]:size-5",
                  waiting
                    ? "bg-warning-soft text-warning"
                    : "bg-mint text-leaf",
                )}
              >
                {waiting ? item.icon : <CircleCheck />}
              </span>
              <span className="text-3xl font-semibold text-ink">{count}</span>
              <span className="font-semibold text-ink">
                {t(`${item.key}.label`)}
              </span>
              <span className="text-sm text-muted">
                {waiting ? t(`${item.key}.hint`) : t("clear")}
              </span>
            </>
          );
          const box =
            "grid h-full content-start gap-1.5 rounded-panel border p-4";
          return (
            <li key={item.key} data-work={item.key} data-count={count}>
              {waiting ? (
                <WorkLink href={item.href} className={box}>
                  {body}
                </WorkLink>
              ) : (
                <div className={cn(box, "border-line bg-paper")}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function WorkLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  const style = cn(
    className,
    "relative border-warning/40 bg-white pr-9 hover:border-leaf active:bg-mint",
  );
  const arrow = (
    <ChevronRight
      aria-hidden
      className="absolute top-4 right-3 size-5 text-muted"
    />
  );
  // A place on this page: the localised Link would add the language and leave.
  if (href.startsWith("#")) {
    return (
      <a href={href} className={style}>
        {children}
        {arrow}
      </a>
    );
  }
  return (
    <Link href={href} className={style}>
      {children}
      {arrow}
    </Link>
  );
}
