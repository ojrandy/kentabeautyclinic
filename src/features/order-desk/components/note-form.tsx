"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addOrderNote } from "../server/actions";
import { DeskFailure } from "./desk-failure";
import { useDeskAction } from "./use-desk-action";

export function NoteForm({ orderId }: { orderId: string }) {
  const t = useTranslations("admin.orders.history");
  const [note, setNote] = useState("");
  const { run, pending, failure, fieldErrors } = useDeskAction(addOrderNote);

  function submit(event: FormEvent) {
    event.preventDefault();
    run({ orderId, note }, t("added"), () => setNote(""));
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3">
      <DeskFailure message={failure} />
      <Textarea
        label={t("note")}
        hint={t("noteHint")}
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        error={fieldErrors.note}
      />
      <Button
        type="submit"
        variant="secondary"
        loading={pending}
        className="w-full sm:w-fit"
      >
        {t("add")}
      </Button>
    </form>
  );
}
