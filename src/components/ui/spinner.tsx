import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils/cn";

// Decorative. The control around it announces the loading state.
export function Spinner({ className }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden
      className={cn(
        "size-5 animate-spin motion-reduce:animate-pulse",
        className,
      )}
    />
  );
}
