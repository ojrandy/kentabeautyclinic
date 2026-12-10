"use client";

import { ChevronUp, KeyRound, LogOut, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Spinner } from "@/components/ui/spinner";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { signOut } from "../server/auth-actions";
import type { StaffMember } from "../types";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

const itemClass =
  "flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left font-semibold";

function SignOutButton({ className }: { className: string }) {
  const t = useTranslations("admin.account");
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-disabled={pending || undefined}
      className={cn(itemClass, className)}
    >
      {pending ? <Spinner /> : <LogOut aria-hidden className="size-5" />}
      {t("signOut")}
    </button>
  );
}

type AccountMenuProps = {
  member: StaffMember;
  surface: "dark" | "light";
  onNavigate?: () => void;
};

/**
 * A disclosure, not a menu: the account details and three plain actions open
 * above the button and stay in the reading order.
 */
export function AccountMenu({ member, surface, onNavigate }: AccountMenuProps) {
  const t = useTranslations("admin.account");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(event: PointerEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (
        event instanceof PointerEvent &&
        root.current?.contains(event.target as Node)
      ) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const dark = surface === "dark";
  const hover = dark
    ? "text-paper hover:bg-paper/10 active:bg-paper/20"
    : "text-ink hover:bg-mint hover:text-leaf-deep active:bg-line";

  return (
    <div ref={root} className="flex flex-col-reverse gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex min-h-14 w-full items-center gap-3 rounded-control px-2 text-left",
          hover,
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold",
            dark ? "bg-lime text-ink" : "bg-forest text-paper",
          )}
        >
          {initials(member.fullName)}
        </span>
        <span className="grid min-w-0 flex-1">
          <span className="truncate font-semibold">{member.fullName}</span>
          <span
            className={cn("truncate text-sm", dark ? "text-fog" : "text-muted")}
          >
            {t(`roles.${member.role}`)}
          </span>
        </span>
        <ChevronUp
          aria-hidden
          className={cn(
            "size-5 shrink-0 transition-transform duration-fast motion-reduce:transition-none",
            !open && "rotate-180",
          )}
        />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className={cn(
          "grid gap-1 rounded-control p-2",
          dark ? "bg-paper/5 ring-1 ring-paper/15" : "bg-mint",
        )}
      >
        <p
          className={cn(
            "truncate px-3 pt-1 pb-2 text-sm",
            dark ? "text-fog" : "text-muted",
          )}
        >
          {member.email}
        </p>
        <Link
          href="/admin/set-password"
          onClick={onNavigate}
          className={cn(itemClass, hover)}
        >
          <KeyRound aria-hidden className="size-5" />
          {t("changePassword")}
        </Link>
        <Link href="/" className={cn(itemClass, hover)}>
          <Store aria-hidden className="size-5" />
          {t("viewShop")}
        </Link>
        <form action={signOut}>
          <SignOutButton className={hover} />
        </form>
      </div>
    </div>
  );
}
