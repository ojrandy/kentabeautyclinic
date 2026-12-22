import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getStaffMember } from "@/features/admin/server/auth";
import { parseRange } from "@/features/sales/range";
import {
  exportOrdersCsv,
  ExportTooLarge,
} from "@/features/sales/server/export";

export const dynamic = "force-dynamic";

const PRIVATE = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

/** Orders placed in the overview's period, as a CSV file. Staff only. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ locale: string }> },
) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return new Response(null, { status: 404, headers: PRIVATE });
  }
  // Layouts do not run for route handlers, so the check is made here.
  if (!(await getStaffMember())) {
    return new Response(null, { status: 401, headers: PRIVATE });
  }

  const search = Object.fromEntries(new URL(request.url).searchParams);
  try {
    const { filename, body } = await exportOrdersCsv(
      parseRange(search),
      locale,
    );
    return new Response(body, {
      headers: {
        ...PRIVATE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof ExportTooLarge) {
      return new Response(null, { status: 413, headers: PRIVATE });
    }
    throw error;
  }
}
