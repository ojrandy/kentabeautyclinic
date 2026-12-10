import { z } from "zod";

// Supabase Auth hashes with bcrypt, which reads only the first 72 bytes.
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 72;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "email")
  .refine((value) => z.email().safeParse(value).success, "email");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "passwordRequired").max(200, "passwordRequired"),
});

export const resetRequestSchema = z.object({ email });

/** The two kinds of email link that lead to the set-password page. */
export const linkTypes = ["invite", "recovery"] as const;
export type LinkType = (typeof linkTypes)[number];

const linkToken = z.string().regex(/^[A-Za-z0-9_-]{8,200}$/);

/**
 * What an email link brings to the set-password page. Our own templates send
 * a token hash and its type. Supabase's default reset email, used until the
 * custom sender exists, goes through Supabase and arrives with a one-time
 * `code` instead, which works only in the browser that asked for the reset.
 */
export type EmailLink =
  { tokenHash: string; type: LinkType } | { code: string };

export function emailLinkFrom(params: {
  token_hash?: unknown;
  type?: unknown;
  code?: unknown;
}): EmailLink | null {
  const type = linkTypes.find((value) => value === params.type);
  if (linkToken.safeParse(params.token_hash).success && type) {
    return { tokenHash: params.token_hash as string, type };
  }
  if (linkToken.safeParse(params.code).success) {
    return { code: params.code as string };
  }
  return null;
}

export const setPasswordSchema = z
  .object({
    password: z
      .string()
      .min(PASSWORD_MIN, "passwordShort")
      .refine(
        (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX,
        "passwordLong",
      ),
    confirm: z.string(),
    // Present when arriving from an email; absent when already signed in.
    tokenHash: linkToken.optional(),
    type: z.enum(linkTypes).optional(),
    code: linkToken.optional(),
  })
  .refine((value) => value.password === value.confirm, {
    message: "mismatch",
    path: ["confirm"],
  })
  .refine((value) => !value.tokenHash || value.type, {
    message: "linkExpired",
    path: ["tokenHash"],
  })
  .refine((value) => !(value.code && value.tokenHash), {
    message: "linkExpired",
    path: ["tokenHash"],
  });

/** Field errors as message keys, first problem per field. */
export function fieldErrorsOf(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !(field in fieldErrors)) fieldErrors[field] = issue.message;
  }
  return fieldErrors;
}
