import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import { formatPhone } from "@/lib/utils/phone";
import {
  AUDIT_AREAS,
  isReorder,
  type AuditArea,
  type AuditChange,
  type AuditValue,
} from "../audit";
import type { AuditEntry } from "../server/queries";

const pill =
  "flex min-h-11 items-center rounded-full border border-line bg-white px-4 font-semibold whitespace-nowrap hover:border-leaf aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-paper";

function hrefFor(area: AuditArea | null, page = 1) {
  const query = new URLSearchParams();
  if (area) query.set("area", area);
  if (page > 1) query.set("page", String(page));
  const search = query.toString();
  return `/admin/settings/activity${search ? `?${search}` : ""}`;
}

export function AuditList({
  entries,
  area,
  page,
  pages,
  locale,
}: {
  entries: AuditEntry[];
  area: AuditArea | null;
  page: number;
  pages: number;
  locale: Locale;
}) {
  const t = useTranslations("admin.settings.activity");
  const methods = useTranslations("admin.settings.payments.methods");
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Douala",
  });

  function show(change: AuditChange, entity: AuditEntry["entity"], side: AuditValue) {
    if (side === null) return t("values.none");
    if (typeof side === "boolean") return side ? t("values.yes") : t("values.no");
    if (Array.isArray(side)) {
      return side.length ? side.map(formatPhone).join(", ") : t("values.none");
    }
    if (change.field.endsWith("_xaf") && typeof side === "number") {
      return formatXaf(side, locale);
    }
    if (change.field === "mode" && (side === "fixed" || side === "quote")) {
      return t(`values.${side}`);
    }
    if (entity === "profiles" && change.field === "role") {
      return side === "owner" ? t("values.owner") : t("values.staff");
    }
    return String(side);
  }

  function fieldName(change: AuditChange, entity: AuditEntry["entity"]) {
    const key =
      entity === "profiles" && change.field === "active"
        ? "activeProfile"
        : change.field;
    return t(`fields.${key}` as Parameters<typeof t>[0]);
  }

  function sentence(entry: AuditEntry) {
    const actor = entry.actor ?? t("system");
    const thing =
      entry.entity === "site_settings"
        ? t("clinicDetails")
        : entry.entity === "payment_accounts" && entry.method
          ? methods(entry.method as "mtn_momo" | "orange_money")
          : (entry.subject?.[locale] ?? t("anItem"));
    if (entry.action === "update" && isReorder(entry.changes)) {
      return t("moved", { actor, thing });
    }
    return t(entry.action, { actor, thing });
  }

  return (
    <div className="grid gap-5">
      <nav aria-label={t("filterLabel")} className="-mx-4 overflow-x-auto px-4">
        <ul className="flex w-max gap-2">
          {[null, ...(Object.keys(AUDIT_AREAS) as AuditArea[])].map((key) => (
            <li key={key ?? "all"}>
              <Link
                href={hrefFor(key)}
                aria-current={key === area ? "page" : undefined}
                className={pill}
              >
                {key ? t(`areas.${key}`) : t("all")}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {entries.length === 0 ? (
        <p className="rounded-panel border border-line bg-white p-5">
          {t("empty")}
        </p>
      ) : (
        <ol className="grid gap-3" data-audit-list>
          {entries.map((entry) => (
            <li
              key={entry.id}
              data-audit-entry={entry.entity}
              className="grid gap-2 rounded-panel border border-line bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-semibold">{sentence(entry)}</p>
                <time
                  dateTime={entry.createdAt}
                  className="text-sm text-muted tabular-nums"
                >
                  {when.format(new Date(entry.createdAt))}
                </time>
              </div>
              {entry.changes.length > 0 && !isReorder(entry.changes) && (
                <ul className="grid gap-1 text-sm">
                  {entry.changes.map((change) => (
                    <li key={change.field} className="break-words">
                      {entry.action === "update"
                        ? t("change", {
                            field: fieldName(change, entry.entity),
                            before: show(change, entry.entity, change.before),
                            after: show(change, entry.entity, change.after),
                          })
                        : t("value", {
                            field: fieldName(change, entry.entity),
                            value: show(
                              change,
                              entry.entity,
                              change.after ?? change.before,
                            ),
                          })}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}

      {pages > 1 && (
        <nav
          aria-label={t("page", { page, pages })}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          {page > 1 ? (
            <Link href={hrefFor(area, page - 1)} className={pill}>
              {t("newer")}
            </Link>
          ) : (
            <span />
          )}
          <p className="text-sm text-muted">{t("page", { page, pages })}</p>
          {page < pages ? (
            <Link href={hrefFor(area, page + 1)} className={pill}>
              {t("older")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
