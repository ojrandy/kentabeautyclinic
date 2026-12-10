import type { Database } from "@/types/database";

export type StaffRole = Database["public"]["Enums"]["staff_role"];

export type StaffMember = {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
};
