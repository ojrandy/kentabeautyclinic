"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import {
  describedBy,
  FieldError,
  FieldHint,
  OptionalMark,
  type FieldProps,
} from "./field";
import { Spinner } from "./spinner";

type RadioCardGroupProps = Omit<FieldProps, "loading" | "label"> & {
  legend: ReactNode;
  className?: string;
  children: ReactNode;
};

/** Give every card in a group the same `name`. */
export function RadioCardGroup({
  legend,
  hint,
  error,
  optional,
  className,
  children,
}: RadioCardGroupProps) {
  const id = useId();
  return (
    <fieldset
      aria-describedby={describedBy(id, { hint, error })}
      data-invalid={error ? true : undefined}
      className="group/cards min-w-0"
    >
      <legend className="mb-2 font-semibold">
        {legend}
        {optional && <OptionalMark />}
      </legend>
      <div className={cn("grid gap-3", className)}>{children}</div>
      {(error || hint) && (
        <div className="mt-2 grid gap-1.5">
          {error && <FieldError id={id}>{error}</FieldError>}
          {hint && <FieldHint id={id}>{hint}</FieldHint>}
        </div>
      )}
    </fieldset>
  );
}

type RadioCardProps = Omit<ComponentProps<"input">, "type"> & {
  label: ReactNode;
  description?: ReactNode;
  /** Short text on the right, such as a price. */
  aside?: ReactNode;
  loading?: boolean;
};

export function RadioCard({
  label,
  description,
  aside,
  loading,
  id,
  className,
  onClick,
  ...props
}: RadioCardProps) {
  const generatedId = useId();
  const radioId = id ?? generatedId;

  return (
    <label
      htmlFor={radioId}
      className={cn(
        "flex min-h-14 cursor-pointer items-start gap-3 rounded-control border border-edge bg-white p-4 group-data-invalid/cards:border-danger hover:border-leaf active:bg-mint has-checked:border-leaf has-checked:bg-mint has-checked:ring-1 has-checked:ring-leaf has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus-ring) has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-line/50 has-disabled:text-muted has-disabled:ring-0 has-aria-busy:cursor-progress",
        className,
      )}
    >
      <span className="relative mt-px grid size-6 shrink-0 place-items-center">
        <input
          {...props}
          id={radioId}
          type="radio"
          onClick={(event) => {
            if (loading) event.preventDefault();
            else onClick?.(event);
          }}
          aria-busy={loading || undefined}
          aria-disabled={loading || undefined}
          aria-labelledby={`${radioId}-label`}
          aria-describedby={
            [aside && `${radioId}-aside`, description && `${radioId}-text`]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={cn(
            "size-6 cursor-[inherit] appearance-none rounded-full border border-edge bg-white outline-none checked:border-7 checked:border-leaf disabled:border-line disabled:checked:border-muted forced-colors:appearance-auto",
            loading && "opacity-0",
          )}
        />
        {loading && (
          <Spinner className="pointer-events-none absolute text-leaf" />
        )}
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex flex-wrap justify-between gap-x-4">
          <span id={`${radioId}-label`} className="font-semibold">
            {label}
          </span>
          {aside && (
            <span
              id={`${radioId}-aside`}
              className="font-semibold tabular-nums"
            >
              {aside}
            </span>
          )}
        </span>
        {description && (
          <span id={`${radioId}-text`} className="text-sm text-muted">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}
