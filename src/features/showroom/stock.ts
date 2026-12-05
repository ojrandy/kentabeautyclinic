import layout from "./layout.json";
import type { ProductSlug } from "./types";

/** One container on the shelf. Positions are metres, the shelf front at z = 0. */
export type StockItem = {
  id: number;
  slug: ProductSlug;
  position: [number, number, number];
  turn: number;
};

// Outer sizes of each model, from the export report in docs/SHOWROOM_3D.md.
const SIZES: Record<ProductSlug, { width: number; height: number }> = {
  "whitening-black-soap": { width: 0.0733, height: 0.0946 },
  "rejuvenating-and-repair-black-soap": { width: 0.0905, height: 0.0699 },
  "radiant-glow-oil": { width: 0.0382, height: 0.152 },
};

/** Small fixed offsets, so the stock looks placed by hand but never moves. */
function jitter(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

const [top, second, third, fourth] = layout.shelf.boards as [
  number,
  number,
  number,
  number,
];

type Arrangement = {
  slug: ProductSlug;
  board: number;
  /** Rows from front to back: depth, column positions, how many high. */
  rows: { z: number; columns: number[]; high: number }[];
};

const columns = (count: number, spacing: number) =>
  Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * spacing);

const ARRANGEMENT: Arrangement[] = [
  {
    slug: "radiant-glow-oil",
    board: top,
    rows: [
      { z: -0.065, columns: columns(7, 0.098), high: 1 },
      { z: -0.16, columns: columns(6, 0.098), high: 1 },
    ],
  },
  {
    slug: "whitening-black-soap",
    board: second,
    rows: [
      { z: -0.075, columns: columns(4, 0.165), high: 2 },
      { z: -0.2, columns: columns(3, 0.165), high: 2 },
    ],
  },
  {
    slug: "rejuvenating-and-repair-black-soap",
    board: third,
    rows: [
      { z: -0.075, columns: columns(6, 0.118), high: 3 },
      { z: -0.205, columns: columns(5, 0.118), high: 3 },
    ],
  },
  {
    slug: "rejuvenating-and-repair-black-soap",
    board: fourth,
    rows: [
      { z: -0.075, columns: columns(6, 0.118), high: 2 },
      { z: -0.205, columns: columns(5, 0.118), high: 3 },
    ],
  },
];

export const STOCK: StockItem[] = (() => {
  const items: StockItem[] = [];
  for (const group of ARRANGEMENT) {
    const { height } = SIZES[group.slug];
    for (const row of group.rows) {
      for (const x of row.columns) {
        for (let level = 0; level < row.high; level++) {
          const id = items.length;
          items.push({
            id,
            slug: group.slug,
            position: [
              x + jitter(id + 1) * 0.012,
              group.board + level * (height + 0.0004),
              row.z + jitter(id + 7) * 0.012,
            ],
            turn: jitter(id + 3) * 0.5,
          });
        }
      }
    }
  }
  return items;
})();

/** The item a keyboard user opens: front row, bottom, nearest the middle. */
export function frontItem(slug: ProductSlug) {
  const candidates = STOCK.filter((item) => item.slug === slug);
  return candidates.reduce((best, item) => {
    const score = (i: StockItem) =>
      -i.position[2] * 10 + i.position[1] * 0.1 + Math.abs(i.position[0]);
    return score(item) < score(best) ? item : best;
  });
}

export const PRODUCT_HEIGHT: Record<ProductSlug, number> = Object.fromEntries(
  Object.entries(SIZES).map(([slug, size]) => [slug, size.height]),
) as Record<ProductSlug, number>;
