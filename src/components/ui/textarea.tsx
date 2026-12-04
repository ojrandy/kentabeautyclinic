import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";
import { controlStyles, describedBy, Field, type FieldProps } from "./field";
import { Spinner } from "./spinner";

type TextareaProps = ComponentProps<"textarea"> & FieldProps;

export function Textarea({
  label,
  hint,
  error,
  optional,
  loading,
  id,
  rows = 4,
  className,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;

  return (
    <Field
      id={textareaId}
      label={label}
      hint={hint}
      error={error}
      optional={optional}
      className={className}
    >
      <div className="relative">
        <textarea
          {...props}
          id={textareaId}
          rows={rows}
          readOnly={loading || props.readOnly}
          aria-busy={loading || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(
            textareaId,
            { hint, error },
            props["aria-describedby"],
          )}
          className={cn(
            controlStyles,
            "resize-y read-only:bg-mint/60",
            loading && "pr-12",
          )}
        />
        {loading && <Spinner className="absolute top-3 right-4 text-leaf" />}
      </div>
    </Field>
  );
}
