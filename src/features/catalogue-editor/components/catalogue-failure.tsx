"use client";

import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import type { ProductProblem, SetProblem } from "../schemas";

/** A refused action in words, with what is missing when it was publishing. */
export function CatalogueFailure({
  message,
  problems,
}: {
  message: string | null;
  problems?: (ProductProblem | SetProblem)[];
}) {
  const t = useTranslations("admin.catalogue.status");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), [message]);
  if (!message) return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      data-catalogue-failure
      className="grid gap-2 rounded-control bg-danger-soft p-4 text-danger outline-none"
    >
      <p className="flex gap-2 font-semibold">
        <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
        {message}
      </p>
      {problems && problems.length > 0 && (
        <ul className="ml-7 list-disc">
          {problems.map((problem) => (
            <li key={problem}>{t(`problems.${problem}`)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
