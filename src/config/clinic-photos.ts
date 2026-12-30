import type { ServiceCategory } from "./services";

/**
 * Free photos (Unsplash licence, approved by the user on 30 December 2026)
 * that show what each service is until the client sends photos of their own
 * work. Sources are in docs/CONTENT.md, "Photos". To replace one, save the
 * new file under the same name. `position` keeps its subject in every crop.
 */
export type ClinicPhoto = { src: string; position: string };
export type ClinicPhotoKey = "skincare" | ServiceCategory | "welcome";

export const CLINIC_PHOTOS: Record<ClinicPhotoKey, ClinicPhoto> = {
  skincare: { src: "/images/clinic/skincare.webp", position: "50% 40%" },
  makeup: { src: "/images/clinic/makeup.webp", position: "50% 40%" },
  "spa-massage": {
    src: "/images/clinic/spa-massage.webp",
    position: "50% 50%",
  },
  hair: { src: "/images/clinic/hair.webp", position: "50% 100%" },
  nails: { src: "/images/clinic/nails.webp", position: "50% 60%" },
  welcome: { src: "/images/clinic/welcome.webp", position: "50% 25%" },
};

/**
 * One free photo per service in the seed, by its slug, until staff add the
 * service's own photo in the dashboard. Each has a line of copy under
 * `services.about` in the messages, used while it has no description.
 */
export const SERVICE_PHOTO_SLUGS = [
  "makeup",
  "spa",
  "massage",
  "hair-styling",
  "braiding",
  "wig-installation-and-revamping",
  "dreadlocks",
  "gel-nails",
  "manicure-and-pedicure",
] as const;
export type ServicePhotoSlug = (typeof SERVICE_PHOTO_SLUGS)[number];

export function hasServicePhoto(slug: string): slug is ServicePhotoSlug {
  return (SERVICE_PHOTO_SLUGS as readonly string[]).includes(slug);
}

export const servicePhoto = (slug: ServicePhotoSlug) =>
  `/images/clinic/services/${slug}.webp`;
