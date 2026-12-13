"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { showToast } from "@/components/ui/toast";
import type { CatalogueResult } from "../server/actions";

type Failure = Extract<CatalogueResult, { ok: false }>;

/**
 * Runs one catalogue action: blocks repeats, turns a refusal into words, and
 * confirms success with a short notice. Field errors go to `onFields`.
 */
export function useCatalogueAction<I, T>(
  action: (input: I) => Promise<CatalogueResult<T>>,
) {
  const t = useTranslations("admin.catalogue.errors");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<Failure | null>(null);

  function run(
    input: I,
    {
      success,
      onDone,
      onFields,
    }: {
      success?: string;
      onDone?: (data: T) => void;
      onFields?: (fields: Record<string, string>) => void;
    } = {},
  ) {
    setFailure(null);
    startTransition(async () => {
      let result: CatalogueResult<T>;
      try {
        result = await action(input);
      } catch {
        setFailure({ ok: false, code: "server_error" });
        return;
      }
      if (result.ok) {
        if (success) showToast({ tone: "success", title: success });
        onDone?.(result.data);
        return;
      }
      if (result.fieldErrors && onFields) onFields(result.fieldErrors);
      setFailure(result);
    });
  }

  const message = failure ? t(failure.code) : null;
  return { run, pending, failure, message, clear: () => setFailure(null) };
}
