import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";
import { Modal, type ModalProps } from "./modal";

const sheetVariants = cva(
  "motion-reduce:opacity-0 motion-reduce:open:opacity-100 motion-reduce:starting:open:opacity-0",
  {
    variants: {
      side: {
        right:
          "inset-y-0 right-0 left-auto h-dvh w-[min(100%-2rem,26rem)] translate-x-full rounded-l-panel open:translate-x-0 starting:open:translate-x-full",
        bottom:
          "inset-x-0 top-auto bottom-0 h-fit max-h-[calc(100dvh-3rem)] w-full translate-y-full rounded-t-panel open:translate-y-0 starting:open:translate-y-full",
      },
    },
    defaultVariants: { side: "right" },
  },
);

type SheetProps = ModalProps & VariantProps<typeof sheetVariants>;

/** For menus, the cart and filters: content that belongs beside the page. */
export function Sheet({ side, className, ...props }: SheetProps) {
  return (
    <Modal {...props} className={cn(sheetVariants({ side }), className)} />
  );
}
