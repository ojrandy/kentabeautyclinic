import { cn } from "@/lib/utils/cn";
import { Modal, type ModalProps } from "./modal";

/** For a short decision or form that interrupts the page. */
export function Dialog({ className, ...props }: ModalProps) {
  return (
    <Modal
      {...props}
      className={cn(
        "inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg rounded-panel",
        "translate-y-4 opacity-0 open:translate-y-0 open:opacity-100 starting:open:translate-y-4 starting:open:opacity-0",
        className,
      )}
    />
  );
}
