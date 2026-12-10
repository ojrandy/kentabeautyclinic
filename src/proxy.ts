import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { applySession, refreshSession } from "./lib/supabase/session";

const handleLocale = createMiddleware(routing);

const ADMIN = new RegExp(`^(/(${routing.locales.join("|")}))?/admin(/|$)`);

// Locale routing, and keeping the dashboard session fresh. Access is decided
// in pages, actions and database policies, never here.
export default async function proxy(request: NextRequest) {
  if (!ADMIN.test(request.nextUrl.pathname)) return handleLocale(request);
  // Refresh first: next-intl copies the request headers, cookies included,
  // so the page renders with the refreshed session.
  const session = await refreshSession(request);
  return applySession(handleLocale(request), session);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
