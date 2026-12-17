import { notFound } from "next/navigation";

/**
 * Any address no page matches. The root layout is under `[locale]`, so
 * without this an unknown address would get Next.js's plain 404 instead of
 * the site's own, with the header and footer.
 */
export default function UnknownPage() {
  notFound();
}
