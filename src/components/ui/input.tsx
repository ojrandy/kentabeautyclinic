import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";
import { controlStyles, describedBy, Field, type FieldProps } from "./field";
import { Spinner } from "./spinner";

type InputProps = ComponentProps<"input"> & FieldProps;

export function Input({
  label,
  hint,
  error,
  optional,
  loading,
  id,
  className,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <Field
      id={inputId}
      label={label}
      hint={hint}
      error={error}
      optional={optional}
      className={className}
    >
      <div className="relative">
        <input
          {...props}
          id={inputId}
          readOnly={loading || props.readOnly}
          aria-busy={loading || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(
            inputId,
            { hint, error },
            props["aria-describedby"],
          )}
          className={cn(
            controlStyles,
            "read-only:bg-mint/60",
            loading && "pr-12",
          )}
        />
        {loading && <Spinner className="absolute top-3 right-4 text-leaf" />}
      </div>
    </Field>
  );
}
