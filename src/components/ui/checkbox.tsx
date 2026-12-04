"use client";

import { Check } from "lucide-react";
import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";
import {
  describedBy,
  FieldError,
  FieldHint,
  OptionalMark,
  type FieldProps,
} from "./field";
import { Spinner } from "./spinner";

type CheckboxProps = Omit<ComponentProps<"input">, "type"> & FieldProps;

export function Checkbox({
  label,
  hint,
  error,
  optional,
  loading,
  id,
  className,
  onClick,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;

  return (
    <div className={cn("grid gap-1", className)}>
      <label
        htmlFor={checkboxId}
        className="group flex min-h-11 w-fit cursor-pointer items-start gap-3 py-2 has-disabled:cursor-not-allowed has-disabled:text-muted has-aria-busy:cursor-progress"
      >
        <span className="relative mt-px grid size-6 shrink-0 place-items-center">
          <input
            {...props}
            id={checkboxId}
            type="checkbox"
            // Cancelling the click keeps the value and the focus while saving.
            onClick={(event) => {
              if (loading) event.preventDefault();
              else onClick?.(event);
            }}
            aria-busy={loading || undefined}
            aria-disabled={loading || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(
              checkboxId,
              { hint, error },
              props["aria-describedby"],
            )}
            className={cn(
              "peer size-6 cursor-[inherit] appearance-none rounded-md border border-edge bg-white group-hover:border-leaf group-active:bg-mint checked:border-leaf checked:bg-leaf group-active:checked:bg-leaf-deep disabled:border-line disabled:bg-line/50 disabled:checked:bg-muted aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger forced-colors:appearance-auto",
              loading && "border-transparent! bg-transparent!",
            )}
          />
          {loading ? (
            <Spinner className="pointer-events-none absolute text-leaf" />
          ) : (
            <Check
              aria-hidden
              strokeWidth={3}
              className="pointer-events-none absolute size-4 text-paper opacity-0 peer-checked:opacity-100 forced-colors:hidden"
            />
          )}
        </span>
        <span>
          {label}
          {optional && <OptionalMark />}
        </span>
      </label>
      {(error || hint) && (
        <div className="grid gap-1 pl-9">
          {error && <FieldError id={checkboxId}>{error}</FieldError>}
          {hint && <FieldHint id={checkboxId}>{hint}</FieldHint>}
        </div>
      )}
    </div>
  );
}
