"use client";

import { CircleAlert } from "lucide-react";
import { useEffect, useRef } from "react";

/** A refused save in words. Takes focus, so screen readers hear it. */
export function FormFailure({ message }: { message: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), [message]);
  if (!message) return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      data-settings-failure
      className="flex gap-2 rounded-control bg-danger-soft p-4 font-semibold text-danger outline-none"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      {message}
    </div>
  );
}
