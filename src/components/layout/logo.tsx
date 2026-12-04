import Image from "next/image";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils/cn";

type LogoProps = {
  /** The background the logo sits on. */
  on: "light" | "dark";
  className?: string;
};

/** Set the height with `className`. The width follows. */
export function Logo({ on, className }: LogoProps) {
  return (
    <Image
      src={`/images/logo/logo-on-${on}.svg`}
      alt={siteConfig.name}
      width={383}
      height={131}
      loading="eager"
      className={cn("h-12 w-auto", className)}
    />
  );
}
