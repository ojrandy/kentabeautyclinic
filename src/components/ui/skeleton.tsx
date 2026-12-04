import { cn } from "@/lib/utils/cn";

/**
 * Give it the size of the content it stands for. Put `aria-busy` on the
 * container, because the skeleton itself is hidden from screen readers.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block animate-pulse rounded-control bg-line motion-reduce:animate-none",
        className,
      )}
    />
  );
}
