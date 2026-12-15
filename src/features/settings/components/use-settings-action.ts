"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { showToast } from "@/components/ui/toast";
import type { SettingsResult } from "../server/actions";

type Failure = Extract<SettingsResult, { ok: false }>;

/**
 * Runs one settings action: blocks repeats, turns a refusal into words, and
 * confirms success with a short notice. Field errors go to `onFields`.
 */
export function useSettingsAction<I, T>(
  action: (input: I) => Promise<SettingsResult<T>>,
) {
  const t = useTranslations("admin.settings.errors");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<Failure | null>(null);

  function run(
    input: I,
    {
      success,
      onDone,
      onFields,
    }: {
      success?: string | ((data: T) => string);
      onDone?: (data: T) => void;
      onFields?: (fields: Record<string, string>) => void;
    } = {},
  ) {
    setFailure(null);
    startTransition(async () => {
      let result: SettingsResult<T>;
      try {
        result = await action(input);
      } catch {
        setFailure({ ok: false, code: "server_error" });
        return;
      }
      if (result.ok) {
        const title =
          typeof success === "function" ? success(result.data) : success;
        if (title) showToast({ tone: "success", title });
        onDone?.(result.data);
        return;
      }
      onFields?.(result.fieldErrors ?? {});
      setFailure(result);
    });
  }

  const message = failure ? t(failure.code) : null;
  return { run, pending, failure, message, clear: () => setFailure(null) };
}

const FIELD_KEYS = [
  "required",
  "tooLong",
  "momoNumber",
  "fee",
  "email",
  "phone",
  "duplicatePhone",
  "tooMany",
  "announcementBoth",
  "password",
  "wrongPassword",
] as const;

/** A field's error key, from the browser's check or the server's, in words. */
export function useFieldError(fields: Record<string, string>) {
  const t = useTranslations("admin.settings.errors");
  return (path: string) => {
    const key = fields[path];
    if (!key) return undefined;
    return t(
      FIELD_KEYS.includes(key as (typeof FIELD_KEYS)[number])
        ? (key as (typeof FIELD_KEYS)[number])
        : "invalid_input",
    );
  };
}
