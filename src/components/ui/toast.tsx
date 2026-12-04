"use client";

import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { toast as sonner, Toaster as Sonner } from "sonner";
import { cn } from "@/lib/utils/cn";
import { Button, IconButton } from "./button";
import { Spinner } from "./spinner";

type Tone = "info" | "success" | "error" | "loading";

type ToastOptions = {
  /** Reuse an id to replace a message, for example loading with success. */
  id?: string | number;
  tone?: Tone;
  title: ReactNode;
  description?: ReactNode;
  action?: { label: string; onClick: () => void };
};

const icons: Record<Tone, ReactNode> = {
  info: <Info aria-hidden className="size-5 text-muted" />,
  success: <CircleCheck aria-hidden className="size-5 text-leaf" />,
  error: <CircleAlert aria-hidden className="size-5 text-danger" />,
  loading: <Spinner className="text-leaf" />,
};

function ToastCard({
  id,
  tone = "info",
  title,
  description,
  action,
}: ToastOptions & { id: string | number }) {
  const t = useTranslations("ui");
  return (
    <div
      className={cn(
        "flex w-full items-start gap-3 rounded-control border bg-white py-2 pr-2 pl-4 font-sans text-base text-ink shadow-raised",
        tone === "error" ? "border-danger" : "border-line",
      )}
    >
      <span className="mt-3 shrink-0">{icons[tone]}</span>
      <div className="grid min-w-0 flex-1 gap-0.5 py-2.5">
        <p className="font-semibold">{title}</p>
        {description && <p className="text-sm text-muted">{description}</p>}
        {action && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-2 w-fit"
            onClick={() => {
              action.onClick();
              sonner.dismiss(id);
            }}
          >
            {action.label}
          </Button>
        )}
      </div>
      <IconButton
        label={t("dismiss")}
        icon={<X aria-hidden className="size-5" />}
        onClick={() => sonner.dismiss(id)}
      />
    </div>
  );
}

/** Errors and loading stay until dismissed or replaced. */
export function showToast({ id, ...options }: ToastOptions) {
  const persistent = options.tone === "error" || options.tone === "loading";
  return sonner.custom((toastId) => <ToastCard id={toastId} {...options} />, {
    id,
    duration: persistent ? Infinity : options.action ? 10_000 : 5_000,
  });
}

export function Toaster() {
  const t = useTranslations("ui");
  return (
    <Sonner
      position="bottom-right"
      containerAriaLabel={t("notifications")}
      toastOptions={{ unstyled: true, className: "w-full" }}
    />
  );
}
