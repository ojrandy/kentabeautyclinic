import { ChevronDown } from "lucide-react";
import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";
import { controlStyles, describedBy, Field, type FieldProps } from "./field";
import { Spinner } from "./spinner";

type SelectProps = Omit<ComponentProps<"select">, "multiple" | "size"> &
  FieldProps;

/** Native select. Pass `<option>` elements as children. */
export function Select({
  label,
  hint,
  error,
  optional,
  loading,
  id,
  className,
  disabled,
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <Field
      id={selectId}
      label={label}
      hint={hint}
      error={error}
      optional={optional}
      className={className}
    >
      <div className="relative">
        <select
          {...props}
          id={selectId}
          // A select has no read-only mode, and its options are usually what is loading.
          disabled={loading || disabled}
          aria-busy={loading || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(
            selectId,
            { hint, error },
            props["aria-describedby"],
          )}
          className={cn(controlStyles, "appearance-none truncate pr-12")}
        >
          {children}
        </select>
        {loading ? (
          <Spinner className="absolute top-3 right-4 text-leaf" />
        ) : (
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute top-3 right-4 size-5 text-muted"
          />
        )}
      </div>
    </Field>
  );
}
