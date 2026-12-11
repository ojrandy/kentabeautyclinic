"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { showToast } from "@/components/ui/toast";
import { markOwnChange } from "../own-change";
import type { DeskResult } from "../server/actions";

const FIELD_KEYS = [
  "seen",
  "reason",
  "reasonLong",
  "fee",
  "note",
  "cancelReason",
] as const;
type FieldKey = (typeof FIELD_KEYS)[number];

/**
 * Runs one desk action: blocks repeats while it works, says what went wrong
 * in words staff can act on, and confirms success with a short notice.
 */
export function useDeskAction<I, T>(
  action: (input: I) => Promise<DeskResult<T>>,
) {
  const t = useTranslations("admin.orders.errors");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function run(input: I, success?: string, onDone?: (data: T) => void) {
    setFailure(null);
    setFieldErrors({});
    markOwnChange();
    startTransition(async () => {
      let result: DeskResult<T>;
      try {
        result = await action(input);
      } catch {
        setFailure(t("server_error"));
        return;
      }
      if (result.ok) {
        if (success) showToast({ tone: "success", title: success });
        onDone?.(result.data);
        return;
      }
      const fields: Record<string, string> = {};
      for (const [field, key] of Object.entries(result.fieldErrors ?? {})) {
        fields[field] = FIELD_KEYS.includes(key as FieldKey)
          ? t(key as FieldKey)
          : t("invalid_input");
      }
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setFailure(t(result.code));
    });
  }

  return { run, pending, failure, fieldErrors };
}
