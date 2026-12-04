import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type FieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  /** Say how to fix the problem, not only that there is one. */
  error?: ReactNode;
  /** Adds "(optional)" to the label. */
  optional?: boolean;
  loading?: boolean;
};

export const controlStyles =
  "block w-full min-h-11 rounded-control border border-edge bg-white px-4 py-2.5 text-base text-ink placeholder:text-muted hover:border-leaf active:border-leaf-deep aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger disabled:cursor-not-allowed disabled:border-line disabled:bg-line/50 disabled:text-muted";

export function describedBy(
  id: string,
  { hint, error }: Pick<FieldProps, "hint" | "error">,
  extra?: string,
) {
  return (
    [extra, error && `${id}-error`, hint && `${id}-hint`]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

export function FieldError({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <p
      id={`${id}-error`}
      className="flex items-start gap-1.5 text-sm font-medium text-danger"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function FieldHint({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <p id={`${id}-hint`} className="text-sm text-muted">
      {children}
    </p>
  );
}

export function OptionalMark() {
  const t = useTranslations("ui");
  return <span className="font-normal text-muted"> ({t("optional")})</span>;
}

type FieldShellProps = FieldProps & {
  id: string;
  className?: string;
  children: ReactNode;
};

export function Field({
  id,
  label,
  hint,
  error,
  optional,
  className,
  children,
}: FieldShellProps) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
        {optional && <OptionalMark />}
      </label>
      {children}
      {error && <FieldError id={id}>{error}</FieldError>}
      {hint && <FieldHint id={id}>{hint}</FieldHint>}
    </div>
  );
}
