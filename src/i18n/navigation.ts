import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Always import Link, redirect and useRouter from here so the locale is kept.
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
