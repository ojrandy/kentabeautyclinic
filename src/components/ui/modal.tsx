"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { IconButton } from "./button";

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  /** Set to false while saving, so the work cannot be dismissed halfway. */
  dismissible?: boolean;
  className?: string;
  children?: ReactNode;
};

/**
 * Shared by Dialog and Sheet. The native element supplies the focus trap,
 * Escape, the inert page behind it and returning focus to the opener.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  dismissible = true,
  className,
  children,
}: ModalProps) {
  const t = useTranslations("ui");
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  // A layout effect opens the dialog in the same commit as the change that
  // asked for it, which a view transition's snapshot depends on.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      data-surface="light"
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(event) => {
        // File inputs inside the dialog also fire a bubbling "cancel".
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClose={(event) => {
        if (event.target !== event.currentTarget || !open) return;
        // Browsers may force a close, for example on a repeated back gesture.
        if (dismissible) onClose();
        else event.currentTarget.showModal();
      }}
      onKeyDown={(event) => {
        // Chrome ignores a cancelled "cancel" event on the second Escape.
        if (event.key === "Escape" && !dismissible) event.preventDefault();
      }}
      // Both press and release must land on the backdrop, so selecting text
      // and letting go outside does not close the dialog.
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const onBackdrop =
          pressedBackdrop.current && event.target === event.currentTarget;
        if (onBackdrop && dismissible) onClose();
      }}
      className={cn(
        "fixed m-0 max-h-none max-w-none flex-col overflow-hidden bg-paper p-0 text-ink shadow-overlay open:flex",
        "transition-[opacity,translate,display,overlay] transition-discrete duration-slow ease-enter motion-reduce:translate-none motion-reduce:duration-fast",
        "backdrop:bg-ink/60 backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-slow open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        className,
      )}
    >
      <header className="flex items-start gap-4 px-5 pt-4 pb-3 sm:px-6">
        <div className="grid flex-1 gap-1 pt-1.5">
          <h2 id={`${id}-title`} className="font-display text-xl font-semibold">
            {title}
          </h2>
          {description && (
            <p id={`${id}-description`} className="text-muted">
              {description}
            </p>
          )}
        </div>
        <IconButton
          label={t("close")}
          icon={<X aria-hidden className="size-6" />}
          disabled={!dismissible}
          onClick={onClose}
          className="-mr-2"
        />
      </header>
      {children && (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-3 sm:px-6">
          {children}
        </div>
      )}
      {footer && (
        <footer className="flex flex-col-reverse gap-3 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
          {footer}
        </footer>
      )}
    </dialog>
  );
}
