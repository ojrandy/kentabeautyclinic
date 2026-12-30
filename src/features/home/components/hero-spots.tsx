import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { HERO_SHAPES, type HeroShape } from "../framing";

// Where each product stands in the two stills, in the image's own pixels: the
// area to press, and the dot at its shoulder. A name is wider than its product,
// so the one between the headline and the leaf goes under its product, starting
// at its edge: above it, the name would lie over the text or the leaf.
const SPOTS: Record<
  HeroShape,
  Record<
    string,
    {
      box: [number, number, number, number];
      dot: [number, number];
      nameBelow?: boolean;
    }
  >
> = {
  landscape: {
    "radiant-glow-oil": {
      box: [960, 600, 140, 270],
      dot: [1090, 640],
      nameBelow: true,
    },
    "whitening-black-soap": { box: [1590, 740, 170, 200], dot: [1768, 760] },
    "mango-body-butter": { box: [1475, 130, 165, 200], dot: [1650, 150] },
  },
  portrait: {
    "radiant-glow-oil": { box: [220, 1450, 140, 215], dot: [345, 1475] },
    "whitening-black-soap": { box: [715, 1545, 155, 180], dot: [880, 1565] },
    "mango-body-butter": { box: [645, 1045, 145, 165], dot: [800, 1065] },
  },
};

/**
 * The hero's products as links to their pages. An SVG crops its drawing just
 * as `object-fit: cover` crops the still, so the links stay on the products at
 * any size. The live hero lifts and turns the one pointed at.
 */
export function HeroSpots({
  products,
}: {
  products: { slug: string; name: string }[];
}) {
  return (Object.keys(SPOTS) as HeroShape[]).map((shape) => {
    const { width, height } = HERO_SHAPES[shape];
    const wide = shape === "landscape";
    return (
      <svg
        key={shape}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio={wide ? "xMaxYMid slice" : "xMidYMax slice"}
        className={cn(
          "pointer-events-none absolute inset-0 size-full",
          wide ? "portrait:hidden" : "landscape:hidden",
        )}
      >
        {products.map(({ slug, name }) => {
          const spot = SPOTS[shape][slug];
          if (!spot) return null;
          const [x, y, w, h] = spot.box;
          const [cx, cy] = spot.dot;
          return (
            <Link
              key={slug}
              href={`/shop/${slug}`}
              aria-label={name}
              className="group/spot pointer-events-auto outline-none"
              data-hero-spot={slug}
            >
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={24}
                strokeWidth={5}
                className="fill-transparent group-focus-visible/spot:stroke-leaf"
              />
              <circle
                cx={cx}
                cy={cy}
                r={22}
                className="fill-leaf/30"
                data-pulse
              />
              <circle
                cx={cx}
                cy={cy}
                r={11}
                strokeWidth={4}
                className="fill-leaf stroke-paper"
              />
              {wide && (
                <text
                  x={spot.nameBelow ? x : x + w / 2}
                  y={spot.nameBelow ? y + h + 40 : y - 24}
                  textAnchor={spot.nameBelow ? "start" : "middle"}
                  fontSize={25}
                  strokeWidth={8}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  className="pointer-events-none fill-forest stroke-studio font-semibold opacity-0 transition-opacity duration-base group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100"
                >
                  {name}
                </text>
              )}
            </Link>
          );
        })}
      </svg>
    );
  });
}
