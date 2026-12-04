import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type EmptyStateProps = {
  icon?: ReactNode;
  title: ReactNode;
  /** Say what to do next. */
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "grid content-center justify-items-center gap-2 rounded-panel bg-mint px-6 py-12 text-center",
        className,
      )}
    >
      {icon && (
        <span aria-hidden className="mb-2 text-leaf [&_svg]:size-10">
          {icon}
        </span>
      )}
      <p className="font-display text-xl font-semibold text-forest">{title}</p>
      {description && <p className="max-w-prose text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
