import Image from "next/image";
import { CLINIC_PHOTOS, type ClinicPhotoKey } from "@/config/clinic-photos";
import { cn } from "@/lib/utils/cn";

/**
 * A clinic photo on the service pages. Decorative: the service category's
 * name, or the page's heading, is always beside it.
 */
export function ServiceArt({
  photo: key,
  sizes,
  className,
  priority = false,
}: {
  photo: ClinicPhotoKey;
  sizes: string;
  className?: string;
  /** The page's main picture, loaded first. */
  priority?: boolean;
}) {
  const photo = CLINIC_PHOTOS[key];
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-panel bg-mint",
        className,
      )}
    >
      <Image
        src={photo.src}
        alt=""
        fill
        preload={priority}
        sizes={sizes}
        className="object-cover"
        style={{ objectPosition: photo.position }}
      />
    </div>
  );
}
