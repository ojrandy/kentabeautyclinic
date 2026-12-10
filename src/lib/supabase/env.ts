import { z } from "zod";

// Empty strings, as in a fresh copy of .env.example, count as missing.
const key = (prefix: string) =>
  z
    .string("is missing")
    .min(1, "is missing")
    .startsWith(prefix, `should start with ${prefix}`);

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string("is missing")
    .min(1, "is missing")
    .pipe(z.url("is not a web address")),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key("sb_publishable_"),
});

const secretSchema = z.object({ SUPABASE_SECRET_KEY: key("sb_secret_") });

const orderLinkSchema = z.object({
  ORDER_LINK_SECRET: z
    .string("is missing")
    .min(32, "should be at least 32 characters (openssl rand -hex 32)"),
});

function parse<T>(schema: z.ZodType<T>, values: unknown): T {
  const result = schema.safeParse(values);
  if (result.success) return result.data;
  // Name the variable, never its value.
  const problems = result.error.issues
    .map((issue) => `- ${issue.path.join(".")} ${issue.message}`)
    .join("\n");
  throw new Error(
    `Supabase is not configured.\n${problems}\nCopy .env.example to .env.local and fill it in from Project Settings > API keys.`,
  );
}

// Called on first use, so pages that need no database work without keys.
export function getPublicEnv() {
  // Next.js only fills these in for the browser when they are written out in full.
  return parse(publicSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

/** Signs order links and hashes rate-limit keys. Server only. */
export function getOrderLinkSecret() {
  return parse(orderLinkSchema, {
    ORDER_LINK_SECRET: process.env.ORDER_LINK_SECRET,
  }).ORDER_LINK_SECRET;
}

export function getSecretEnv() {
  return parse(secretSchema, {
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });
}
