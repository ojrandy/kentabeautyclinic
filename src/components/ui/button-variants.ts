import { cva, type VariantProps } from "class-variance-authority";

// Kept out of button.tsx so Server Components can style a link as a button.
export const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-center font-semibold select-none transition-transform duration-fast ease-enter active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:pointer-events-none aria-disabled:active:scale-100 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-leaf text-paper hover:bg-leaf-deep active:bg-forest disabled:bg-line disabled:text-muted",
        accent:
          "bg-lime text-ink hover:bg-paper active:bg-mint disabled:bg-line disabled:text-muted",
        secondary:
          "border border-edge bg-white text-ink hover:border-leaf hover:bg-mint hover:text-leaf-deep active:bg-line disabled:border-line disabled:bg-paper disabled:text-muted",
        ghost:
          "text-current hover:bg-current/10 active:bg-current/20 disabled:opacity-60",
        danger:
          "bg-danger text-paper hover:bg-danger-deep active:bg-ink disabled:bg-line disabled:text-muted",
      },
      size: {
        // 36px to look at, 44px to touch.
        sm: "min-h-9 px-3 py-1.5 text-sm after:absolute after:-inset-1 after:content-['']",
        md: "min-h-11 px-5 py-2.5 text-base",
        lg: "min-h-13 px-7 py-3 text-lg",
      },
      shape: {
        text: "",
        icon: "aspect-square p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md", shape: "text" },
  },
);

export type ButtonVariants = Omit<VariantProps<typeof buttonVariants>, "shape">;
