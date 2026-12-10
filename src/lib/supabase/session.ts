import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { getPublicEnv } from "./env";

type Pending = {
  cookies: { name: string; value: string; options: CookieOptions }[];
  headers: Record<string, string>;
};

/**
 * Refreshes an expiring dashboard session before the page renders. Server
 * Components cannot save cookies, so without this the session rotates on the
 * server, the browser keeps the old refresh token, and staff are signed out.
 *
 * It changes the request's cookies so the page sees the new session at once,
 * and returns what the response must carry. It never decides access: pages
 * and actions do, with `requireStaff` and `requireOwner`.
 */
export async function refreshSession(request: NextRequest): Promise<Pending> {
  const pending: Pending = { cookies: [], headers: {} };
  const hasSession = request.cookies
    .getAll()
    .some(({ name }) => name.startsWith("sb-"));
  if (!hasSession) return pending;

  const env = getPublicEnv();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies, headers) {
          for (const { name, value } of cookies) {
            request.cookies.set(name, value);
          }
          pending.cookies = cookies;
          pending.headers = headers;
        },
      },
    },
  );
  await supabase.auth.getClaims();
  return pending;
}

export function applySession(response: NextResponse, pending: Pending) {
  for (const { name, value, options } of pending.cookies) {
    response.cookies.set(name, value, options);
  }
  // Supabase asks for no-store whenever it sets a session cookie, so no
  // shared cache can hand one person's session to another.
  for (const [name, value] of Object.entries(pending.headers)) {
    response.headers.set(name, value);
  }
  return response;
}
