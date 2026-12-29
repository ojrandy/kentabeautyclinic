"use client";

import { CircleCheck, CircleDashed } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import type { ProductProblem, ServiceProblem, SetProblem } from "../schemas";
import {
  deleteProduct,
  deleteService,
  deleteSet,
  setProductStatus,
  setServiceStatus,
  setSetStatus,
} from "../server/actions";
import { statusTone } from "../status-tone";
import type { PublishStatus } from "../types";
import { CatalogueFailure } from "./catalogue-failure";
import { useCatalogueAction } from "./use-catalogue-action";

type Props = {
  kind: "product" | "set" | "service";
  id: string;
  name: string;
  status: PublishStatus;
  ordered: boolean;
  /** Status changes wait for a save, so nothing unsaved is published by surprise. */
  dirty: boolean;
  /** What the saved version still needs before it can go on sale. */
  problems: (ProductProblem | SetProblem | ServiceProblem)[];
};

const ACTIONS = {
  product: {
    status: setProductStatus,
    remove: deleteProduct,
    list: "/admin/products",
  },
  set: {
    status: setSetStatus,
    remove: deleteSet,
    list: "/admin/products?view=sets",
  },
  service: {
    status: setServiceStatus,
    remove: deleteService,
    list: "/admin/services",
  },
} as const;

export function StatusPanel({
  kind,
  id,
  name,
  status,
  ordered,
  dirty,
  problems,
}: Props) {
  const catalogue = useTranslations("admin.catalogue");
  const services = useTranslations("admin.services");
  // Services are published, not put on sale, so they have their own words.
  // Only keys both namespaces hold can be asked for.
  const t = (
    key: Parameters<typeof catalogue>[0] & Parameters<typeof services>[0],
    values?: Record<string, string>,
  ) => (kind === "service" ? services(key, values) : catalogue(key, values));
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const change = useCatalogueAction(ACTIONS[kind].status);
  const remove = useCatalogueAction(ACTIONS[kind].remove);
  const list = ACTIONS[kind].list;

  const move = (to: PublishStatus, success: string) =>
    change.run({ id, status: to }, { success });

  const busy = change.pending || remove.pending;
  const canDelete = !ordered && status !== "active";

  return (
    <section
      aria-labelledby="status-title"
      className="grid gap-4 rounded-panel border border-line bg-white p-5"
      data-status-panel={status}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="status-title"
          className="font-display text-lg font-semibold text-forest"
        >
          {t("status.title")}
        </h2>
        <Badge tone={statusTone(status)}>{t(`statuses.${status}`)}</Badge>
      </div>

      {status !== "active" && problems.length > 0 && (
        <div className="grid gap-2">
          <p className="font-semibold">{t("status.missing")}</p>
          <ul className="grid gap-1.5" data-problems>
            {problems.map((problem) => (
              <li key={problem} className="flex gap-2 text-warning">
                <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0" />
                {catalogue(`status.problems.${problem}`)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {status === "draft" && problems.length === 0 && (
        <p className="flex gap-2 text-leaf-deep">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t("status.problems.ready")}
        </p>
      )}

      <CatalogueFailure
        message={change.message}
        problems={change.failure?.problems}
      />
      <CatalogueFailure message={remove.message} />
      {dirty && <p className="text-sm text-muted">{t("status.saveFirst")}</p>}

      <div className="flex flex-wrap gap-2">
        {status === "draft" && (
          <Button
            loading={change.pending}
            aria-disabled={dirty || busy || undefined}
            onClick={() =>
              !dirty && !busy && move("active", t("status.published"))
            }
          >
            {t("status.publish")}
          </Button>
        )}
        {status === "active" && (
          <Button
            variant="secondary"
            loading={change.pending}
            aria-disabled={dirty || busy || undefined}
            onClick={() =>
              !dirty && !busy && move("draft", t("status.unpublished"))
            }
          >
            {t("status.unpublish")}
          </Button>
        )}
        {status !== "archived" && (
          <Button
            variant="secondary"
            aria-disabled={dirty || busy || undefined}
            onClick={() =>
              !dirty && !busy && move("archived", t("status.archivedDone"))
            }
          >
            {t("status.archive")}
          </Button>
        )}
        {status === "archived" && (
          <Button
            variant="secondary"
            loading={change.pending}
            aria-disabled={busy || undefined}
            onClick={() => !busy && move("draft", t("status.restored"))}
          >
            {t("status.restore")}
          </Button>
        )}
        {canDelete && (
          <Button
            variant="ghost"
            className="text-danger"
            aria-disabled={busy || undefined}
            onClick={() => !busy && setConfirming(true)}
          >
            {t("status.delete")}
          </Button>
        )}
      </div>
      {ordered && <p className="text-sm text-muted">{t("status.ordered")}</p>}

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        dismissible={!remove.pending}
        title={t("status.deleteTitle", { name })}
        description={t("status.deleteBody")}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={remove.pending}
              onClick={() => setConfirming(false)}
            >
              {t("status.keep")}
            </Button>
            <Button
              variant="danger"
              loading={remove.pending}
              onClick={() =>
                remove.run(
                  { id },
                  {
                    success: t("status.deleted"),
                    onDone: () => {
                      setConfirming(false);
                      router.push(list);
                    },
                  },
                )
              }
            >
              {t("status.deleteConfirm")}
            </Button>
          </>
        }
      >
        <CatalogueFailure message={remove.message} />
      </Dialog>
    </section>
  );
}
