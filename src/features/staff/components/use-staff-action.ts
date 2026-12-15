"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { showToast } from "@/components/ui/toast";
import type { StaffResult } from "../server/actions";

type Failure = Extract<StaffResult, { ok: false }>;

/** Runs one staff action, with its refusal in words and a notice on success. */
export function useStaffAction<I, T>(
  action: (input: I) => Promise<StaffResult<T>>,
) {
  const t = useTranslations("admin.staff.errors");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<Failure | null>(null);

  function run(
    input: I,
    {
      success,
      onDone,
    }: { success?: string; onDone?: (data: T) => void } = {},
  ) {
    setFailure(null);
    startTransition(async () => {
      let result: StaffResult<T>;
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
      setFailure(result);
    });
  }

  const message = failure ? t(failure.code) : null;
  const fieldError = (field: string) => {
    const key = failure?.fieldErrors?.[field];
    if (!key) return undefined;
    return t(
      (["required", "tooLong", "email", "alreadyStaff"] as const).find(
        (known) => known === key,
      ) ?? "invalid_input",
    );
  };
  return { run, pending, message, fieldError, clear: () => setFailure(null) };
}
