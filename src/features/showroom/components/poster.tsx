import { getImageProps } from "next/image";
import { cn } from "@/lib/utils/cn";

/** Stills captured from the 3D view by scripts/capture-showroom.mts. */
export const POSTERS = {
  landscape: { width: 1600, height: 1000 },
  portrait: { width: 780, height: 1520 },
} as const;

type Props = { view: "wide" | "bay"; hidden: boolean };

/** The first thing anyone sees, and all the static view shows. */
export function Poster({ view, hidden }: Props) {
  const common = { alt: "", sizes: "100vw" };
  const {
    props: { srcSet: landscape },
  } = getImageProps({
    ...common,
    ...POSTERS.landscape,
    src: `/images/showroom/${view}-landscape.webp`,
  });
  const {
    props: { srcSet: portrait, ...rest },
  } = getImageProps({
    ...common,
    ...POSTERS.portrait,
    src: `/images/showroom/${view}-portrait.webp`,
  });
  return (
    <picture>
      <source media="(orientation: landscape)" srcSet={landscape} />
      <source media="(orientation: portrait)" srcSet={portrait} />
      <img
        {...rest}
        alt=""
        fetchPriority="high"
        loading="eager"
        className={cn(
          "absolute inset-0 size-full object-cover transition-opacity duration-slow",
          hidden && "opacity-0",
        )}
      />
    </picture>
  );
}
