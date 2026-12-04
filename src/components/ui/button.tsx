"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { buttonVariants, type ButtonVariants } from "./button-variants";
import { Spinner } from "./spinner";

type BaseProps = ComponentProps<"button"> &
  ButtonVariants & { loading?: boolean };

function BaseButton({
  variant,
  size,
  shape,
  loading = false,
  className,
  children,
  onClick,
  type = "button",
  ...props
}: BaseProps & { shape: "text" | "icon" }) {
  const t = useTranslations("ui");

  // aria-disabled rather than disabled: the button keeps keyboard focus while it works.
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      {...props}
      type={type}
      onClick={handleClick}
      aria-busy={loading || undefined}
      aria-disabled={loading || props["aria-disabled"]}
      className={cn(buttonVariants({ variant, size, shape }), className)}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center gap-2",
          loading && "opacity-0",
        )}
      >
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner />
          <span className="sr-only">{t("loading")}</span>
        </span>
      )}
    </button>
  );
}

export function Button(props: BaseProps) {
  return <BaseButton {...props} shape="text" />;
}

type IconButtonProps = Omit<BaseProps, "children" | "aria-label"> & {
  /** Read by screen readers and shown as a tooltip. */
  label: string;
  icon: ReactNode;
};

export function IconButton({
  label,
  icon,
  variant = "ghost",
  ...props
}: IconButtonProps) {
  return (
    <BaseButton title={label} {...props} variant={variant} shape="icon">
      {icon}
      <span className="sr-only">{label}</span>
    </BaseButton>
  );
}
