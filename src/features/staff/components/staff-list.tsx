"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { STAFF_ROLES } from "../schemas";
import {
  makeSignInLink,
  setStaffActive,
  setStaffRole,
  type SignInLink,
} from "../server/actions";
import type { StaffRow } from "../server/queries";
import { LinkDialog } from "./link-dialog";
import { useStaffAction } from "./use-staff-action";

export function StaffList({
  people,
  currentId,
}: {
  people: StaffRow[];
  currentId: string;
}) {
  const t = useTranslations("admin.staff.list");
  return (
    <section aria-labelledby="team-heading" className="grid content-start gap-3">
      <h2
        id="team-heading"
        className="font-display text-xl font-semibold text-forest"
      >
        {t("label")}
      </h2>
      <ul className="grid gap-3" data-staff-list>
        {people.map((person) => (
          <Person
            // Reset local state when the server sends a changed row.
            key={`${person.id}:${person.role}:${person.active}`}
            person={person}
            isYou={person.id === currentId}
          />
        ))}
      </ul>
    </section>
  );
}

function Person({ person, isYou }: { person: StaffRow; isYou: boolean }) {
  const t = useTranslations("admin.staff");
  const locale = useLocale();
  const name = person.fullName;
  const [confirming, setConfirming] = useState(false);
  const [link, setLink] = useState<SignInLink | null>(null);
  const role = useStaffAction(setStaffRole);
  const access = useStaffAction(setStaffActive);
  const newLink = useStaffAction(makeSignInLink);
  const message = role.message ?? access.message ?? newLink.message;

  const signedIn = person.lastSignInAt
    ? t("list.lastSignIn", {
        date: new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "Africa/Douala",
        }).format(new Date(person.lastSignInAt)),
      })
    : t("list.pending");

  return (
    <li
      data-staff={person.email ?? person.id}
      className="grid gap-4 rounded-panel border border-line bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {name}
            {isYou && <Badge tone="brand">{t("list.you")}</Badge>}
          </p>
          <p className="text-sm break-all text-muted">
            {person.email ?? t("list.noEmail")}
          </p>
          <p className="text-sm text-muted">{signedIn}</p>
        </div>
        <Badge tone={person.active ? "success" : "warning"}>
          {person.active ? t("list.active") : t("list.inactive")}
        </Badge>
      </div>

      {message && (
        <p
          role="alert"
          className="rounded-control bg-danger-soft p-3 font-semibold text-danger"
        >
          {message}
        </p>
      )}

      {isYou ? (
        <p className="text-sm text-muted">{t("list.ownAccount")}</p>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label={t("list.roleLabel", { name })}
            className="w-48"
            value={person.role}
            loading={role.pending}
            disabled={!person.active}
            onChange={(event) => {
              const next = event.target.value as (typeof STAFF_ROLES)[number];
              role.run(
                { id: person.id, role: next },
                {
                  success:
                    next === "owner"
                      ? t("list.roleSavedOwner", { name })
                      : t("list.roleSavedStaff", { name }),
                },
              );
            }}
          >
            {STAFF_ROLES.map((each) => (
              <option key={each} value={each}>
                {t(`roles.${each}`)}
              </option>
            ))}
          </Select>
          {person.active && (
            <Button
              variant="secondary"
              aria-label={t("list.newLinkLabel", { name })}
              loading={newLink.pending}
              onClick={() =>
                newLink.run({ id: person.id }, { onDone: setLink })
              }
            >
              {t("list.newLink")}
            </Button>
          )}
          {person.active ? (
            <Button
              variant="ghost"
              className="text-danger"
              aria-label={t("list.deactivateLabel", { name })}
              onClick={() => setConfirming(true)}
            >
              {t("list.deactivate")}
            </Button>
          ) : (
            <Button
              variant="secondary"
              aria-label={t("list.reactivateLabel", { name })}
              loading={access.pending}
              onClick={() =>
                access.run(
                  { id: person.id, active: true },
                  { success: t("list.reactivated", { name }) },
                )
              }
            >
              {t("list.reactivate")}
            </Button>
          )}
        </div>
      )}

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        dismissible={!access.pending}
        title={t("list.confirmTitle", { name })}
        description={t("list.confirmText")}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={access.pending}
              onClick={() => setConfirming(false)}
            >
              {t("list.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={access.pending}
              onClick={() =>
                access.run(
                  { id: person.id, active: false },
                  {
                    success: t("list.deactivated", { name }),
                    onDone: () => setConfirming(false),
                  },
                )
              }
            >
              {t("list.confirm")}
            </Button>
          </>
        }
      >
        {access.message && (
          <p role="alert" className="font-semibold text-danger">
            {access.message}
          </p>
        )}
      </Dialog>
      <LinkDialog name={name} link={link} onClose={() => setLink(null)} />
    </li>
  );
}
