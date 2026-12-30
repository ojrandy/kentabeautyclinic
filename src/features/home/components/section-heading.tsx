import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** The eyebrow, title and optional line every home section opens with. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  children,
  dark = false,
  className,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children?: ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid max-w-2xl gap-3", className)} data-reveal>
      <p
        className={cn(
          "text-sm font-semibold tracking-wide uppercase",
          dark ? "text-lime" : "text-leaf-deep",
        )}
      >
        {eyebrow}
      </p>
      <h2
        id={id}
        className={cn(
          "font-display text-3xl leading-tight font-semibold text-balance md:text-4xl",
          dark ? "text-paper" : "text-forest",
        )}
      >
        {title}
      </h2>
      {children && (
        <div className={cn("text-lg", dark ? "text-fog" : "text-muted")}>
          {children}
        </div>
      )}
    </div>
  );
}
