import { z } from "zod";

export const STAFF_ROLES = ["staff", "owner"] as const;

export const inviteSchema = z.object({
  fullName: z.string().trim().min(1, "required").max(80, "tooLong"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "email")
    .refine((value) => z.email().safeParse(value).success, "email"),
  role: z.enum(STAFF_ROLES),
});

export type InviteValues = z.output<typeof inviteSchema>;

export const memberSchema = z.object({ id: z.guid() });
export const roleSchema = z.object({ id: z.guid(), role: z.enum(STAFF_ROLES) });
export const activeSchema = z.object({ id: z.guid(), active: z.boolean() });

/** Minutes a sign-in link works for: Supabase's `otp_expiry` (3600 s). */
export const LINK_MINUTES = 60;
