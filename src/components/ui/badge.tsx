import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-sm leading-none font-semibold whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "bg-line text-ink",
        brand: "bg-lime text-ink",
        success: "bg-mint text-leaf-deep ring-1 ring-leaf/30 ring-inset",
        warning:
          "bg-warning-soft text-warning ring-1 ring-warning/30 ring-inset",
        danger: "bg-danger-soft text-danger ring-1 ring-danger/30 ring-inset",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

type BadgeProps = ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

/** The text must carry the meaning. Colour only supports it. */
export function Badge({ tone, className, ...props }: BadgeProps) {
  return <span {...props} className={cn(badgeVariants({ tone }), className)} />;
}
