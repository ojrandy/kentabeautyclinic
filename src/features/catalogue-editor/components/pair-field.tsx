"use client";

import type { ReactNode } from "react";

/**
 * English and French side by side on wide screens, one above the other on
 * phones. Each field keeps its own label, so screen readers hear the language.
 */
export function PairField({
  legend,
  hint,
  children,
}: {
  legend: string;
  hint?: string;
  children: [ReactNode, ReactNode];
}) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 font-display text-base font-semibold text-forest">
        {legend}
      </legend>
      {hint && <p className="-mt-1 text-sm text-muted">{hint}</p>}
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}
