"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { LINK_MINUTES } from "../schemas";
import type { SignInLink } from "../server/actions";

/**
 * The one-time sign-in link, for the owner to pass on privately. It is shown
 * once and never stored: closing the dialog forgets it.
 */
export function LinkDialog({
  name,
  link,
  onClose,
}: {
  name: string;
  link: SignInLink | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin.staff.link");
  const message = link ? t("message", { link: link.link }) : "";
  return (
    <Dialog
      open={link !== null}
      onClose={onClose}
      title={t("title", { name })}
      description={
        link
          ? t("text", { email: link.email, minutes: LINK_MINUTES })
          : undefined
      }
      footer={<Button onClick={onClose}>{t("done")}</Button>}
    >
      {link && (
        <div className="grid gap-4" data-sign-in-link>
          <label className="grid gap-1.5">
            <span className="font-semibold">{t("label")}</span>
            <input
              readOnly
              value={link.link}
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-11 w-full rounded-control border border-edge bg-white px-3 font-mono text-sm"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={link.link} what={t("what")}>
              {t("copy")}
            </CopyButton>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <MessageCircle aria-hidden className="size-4" />
              {t("whatsapp")}
            </a>
          </div>
        </div>
      )}
    </Dialog>
  );
}
