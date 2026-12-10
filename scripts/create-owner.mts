// Creates the first owner account in the linked Supabase project.
// Run: npm run owner -- --email owner@example.com --name "Full Name" [--locale fr]
//
// No password is chosen, stored or printed here. The script prints a one-time
// link to the set-password page, where the owner chooses their own. Send it
// to them privately: it signs in as the owner. It refuses to run once an
// active owner exists; invite everyone else from the dashboard.
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

process.loadEnvFile(join(process.cwd(), ".env.local"));

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    locale: { type: "string", default: "en" },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const email = values.email?.trim().toLowerCase();
const name = values.name?.trim();
const locale = values.locale;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  fail("Give the owner's email: --email owner@example.com");
}
if (!name) fail('Give the owner\'s full name: --name "Full Name"');
if (locale !== "en" && locale !== "fr") fail("--locale is en or fr.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
if (!url || !secret || !site) {
  fail(
    "Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and NEXT_PUBLIC_SITE_URL in .env.local.",
  );
}

const db = createClient<Database>(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: owners, error: ownersError } = await db
  .from("profiles")
  .select("id")
  .eq("role", "owner")
  .eq("active", true)
  .limit(1);
if (ownersError) fail(`Could not read profiles: ${ownersError.message}`);
if (owners.length > 0) {
  fail(
    "An owner already exists. Invite other people from Staff in the dashboard.",
  );
}

const redirectTo = `${site}/${locale}/admin/set-password`;

// A new address gets an invitation; an existing login gets a reset link.
let type: "invite" | "recovery" = "invite";
let link = await db.auth.admin.generateLink({
  type,
  email,
  options: { redirectTo },
});
if (link.error?.code === "email_exists") {
  type = "recovery";
  link = await db.auth.admin.generateLink({
    type,
    email,
    options: { redirectTo },
  });
}
if (link.error) fail(`Could not create the login: ${link.error.message}`);

const { error: profileError } = await db.from("profiles").upsert({
  id: link.data.user.id,
  full_name: name,
  role: "owner",
  active: true,
});
if (profileError) fail(`Could not save the profile: ${profileError.message}`);

const address = new URL(redirectTo);
address.searchParams.set("token_hash", link.data.properties.hashed_token);
address.searchParams.set("type", type);

console.log(`Owner profile saved for ${email}.`);
console.log(
  "\nSend this link to the owner privately. It works once, within one hour:",
);
console.log(`\n  ${address.toString()}\n`);
console.log(
  'If it expires, they can use "Forgot your password?" on the sign-in page.',
);
