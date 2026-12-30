import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";

/** The width and gutters of the about, services, contact and help pages. */
export const INFO_PAGE_CLASS = "mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8";

/** A page's heading block and body, inside the `<main>` the skip link targets. */
export function InfoPage({
  eyebrow,
  title,
  intro,
  meta,
  above,
  actions,
  media,
  wide = false,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  /** A line under the intro, such as the date a policy was last changed. */
  meta?: ReactNode;
  /** Over the heading, such as a breadcrumb. */
  above?: ReactNode;
  /** Buttons under the intro. */
  actions?: ReactNode;
  /** A picture beside the heading. */
  media?: ReactNode;
  /** As wide as the shop and home page, for pages led by pictures. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex-1 pt-10 pb-24 outline-none md:pt-16 md:pb-32"
    >
      <div
        className={cn(
          INFO_PAGE_CLASS,
          "grid gap-12 md:gap-16",
          wide && "max-w-7xl md:gap-24",
        )}
      >
        <header
          className={
            media
              ? "grid gap-8 md:grid-cols-2 md:items-center md:gap-12"
              : "max-w-3xl"
          }
        >
          <div className="grid gap-4">
            {above}
            <p className="text-sm font-semibold tracking-wide text-leaf-deep uppercase">
              {eyebrow}
            </p>
            <h1 className="font-display text-4xl leading-tight font-semibold text-balance text-forest md:text-5xl">
              {title}
            </h1>
            <p className="text-lg text-pretty md:text-xl">{intro}</p>
            {meta && <p className="text-sm text-muted">{meta}</p>}
            {actions}
          </div>
          {media}
        </header>
        {children}
      </div>
    </main>
  );
}

/** A titled part of a page. `id` names it for screen readers. */
export function InfoSection({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("grid max-w-3xl content-start gap-4", className)}
    >
      <h2
        id={id}
        className="font-display text-2xl font-semibold text-balance text-forest md:text-3xl"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Plain paragraphs and, or, a bulleted or numbered list. */
export function TextBlock({
  body = [],
  list = [],
  numbered = false,
}: {
  body?: string[];
  list?: string[];
  numbered?: boolean;
}) {
  const List = numbered ? "ol" : "ul";
  return (
    <div className="grid gap-4 text-pretty">
      {body.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {list.length > 0 && (
        <List
          className={cn(
            "grid gap-2 pl-6",
            numbered ? "list-decimal" : "list-disc marker:text-leaf",
          )}
        >
          {list.map((item) => (
            <li key={item} className="pl-1">
              {item}
            </li>
          ))}
        </List>
      )}
    </div>
  );
}

/** "Last updated 17 December 2026", in the page's language. */
export function UpdatedOn({ date, locale }: { date: string; locale: Locale }) {
  const t = useTranslations("pages");
  const formatted = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "Africa/Douala",
  }).format(new Date(`${date}T12:00:00Z`));
  return <time dateTime={date}>{t("updated", { date: formatted })}</time>;
}
