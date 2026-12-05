// Draws the product labels and saves them as PNG textures for Blender.
// Run: npx tsx scripts/build-labels.mts [slug]
//
// All positions are millimetres on the real label, measured from photos that
// were unwrapped from the container. x = 0 is the point that faces the camera.
// Text that no photo shows completely, such as ingredients, is left out.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const FONTS = "blender/textures/fonts";
const OUT = "blender/textures/labels";

const GREEN = "#6fb42c";
const GREEN_LIGHT = "#82c247";
const GREEN_DEEP = "#5c9f35";
const YELLOW = "#dedc3c";
const SCRIPT_GREEN = "#3d9a45";
const INK = "#1d1a1c";
const PAPER = "#fbfbfa";
const CREAM = "#eaecbd";

type Label = {
  /** Left edge, and width around the container. */
  x: number;
  width: number;
  height: number;
  pixelsPerMm: number;
  art: string;
};

const logo = await readFile("public/images/logo/logo-on-light.svg", "utf8");
const [symbol, kenta, beauty, clinic] = [
  ...logo.matchAll(/<path[^>]* d="([^"]+)"/g),
].map((match) => match[1]);

// Positions inside logo-on-light.svg, in its own units.
const SYMBOL = { width: 127.07, height: 130.94 };
const WORD = { x: 140.12, y: 28.4, width: 243.02 };

/** The labels stack the symbol above the name. */
function stackedLogo(at: {
  symbolX: number;
  symbolY: number;
  symbolWidth: number;
  wordX: number;
  wordY: number;
  wordWidth: number;
}) {
  const s = at.symbolWidth / SYMBOL.width;
  const w = at.wordWidth / WORD.width;
  return `
    <path fill-rule="evenodd" fill="${INK}" d="${symbol}"
      transform="translate(${at.symbolX} ${at.symbolY}) scale(${s})"/>
    <g fill-rule="evenodd" transform="translate(${at.wordX} ${at.wordY}) scale(${w}) translate(${-WORD.x} ${-WORD.y})">
      <path fill="${INK}" stroke="${INK}" stroke-width=".35" d="${kenta}"/>
      <path fill="${SCRIPT_GREEN}" stroke="${SCRIPT_GREEN}" stroke-width=".35" d="${beauty}"/>
      <path fill="${INK}" stroke="${INK}" stroke-width="1" d="${clinic}"/>
    </g>`;
}

/** Text sized by its capital height and stretched by spacing to a known width. */
function text(
  content: string,
  at: {
    x0: number;
    x1: number;
    baseline: number;
    cap: number;
    fill: string;
    font?: "title" | "small" | "italic";
    weight?: number;
    bold?: number;
    opacity?: number;
  },
) {
  const { font = "title", weight = 400, bold = 0, opacity = 1 } = at;
  return `<text class="${font}" data-cap="${at.cap}" x="${at.x0}" y="${at.baseline}"
    textLength="${at.x1 - at.x0}" lengthAdjust="spacing" fill="${at.fill}"
    font-weight="${weight}" stroke="${at.fill}" stroke-width="${bold}"
    stroke-linejoin="round" opacity="${opacity}">${content}</text>`;
}

/** The band that repeats the clinic's name around the top. */
function band(label: {
  x: number;
  width: number;
  height: number;
  baseline: number;
  cap: number;
  start: number;
  textWidth: number;
  period: number;
}) {
  const parts = [
    `<rect x="${label.x}" y="0" width="${label.width}" height="${label.height}" fill="url(#band)"/>`,
  ];
  const first =
    label.start -
    Math.ceil((label.start - label.x) / label.period) * label.period;
  for (let x = first; x < label.x + label.width; x += label.period) {
    const gap = label.period - label.textWidth;
    parts.push(
      text("KENTA BEAUTY CLINIC", {
        x0: x,
        x1: x + label.textWidth,
        baseline: label.baseline,
        cap: label.cap,
        fill: "#eef6df",
        font: "small",
        weight: 400,
        opacity: 0.92,
      }),
      `<rect x="${x + label.textWidth + gap * 0.28}" y="${label.baseline - label.cap * 0.47}"
        width="${gap * 0.44}" height="${label.cap * 0.1}" fill="#eef6df" opacity=".92"/>`,
    );
  }
  return parts.join("");
}

const title = (
  content: string,
  x0: number,
  x1: number,
  baseline: number,
  cap: number,
  fill: string,
) =>
  // The printed "l" is a plain stem, which this font only has as a capital I.
  text(content.replaceAll("l", "I"), {
    x0,
    x1,
    baseline,
    cap,
    fill,
    weight: 950,
    bold: cap * 0.02,
  });

const labels: Record<string, Label> = {
  "whitening-black-soap": {
    x: -50.4,
    width: 212,
    height: 64,
    pixelsPerMm: 19.3,
    art: `
      <rect x="-60" y="0" width="240" height="64" fill="url(#paper)"/>
      ${band({ x: -60, width: 240, height: 7.5, baseline: 5.3, cap: 2.05, start: -33.3, textWidth: 26.8, period: 29.5 })}
      <path fill="url(#panel)" d="M-60 52.5H-31.2Q-29.5 52.5 -29.5 49.6V45.4Q-29.5 40.4 -24.5 40.4H24.4
        Q29.4 40.4 29.4 45.4V49.6Q29.4 52.5 32.2 52.5H36.1V7H39.3V46.5Q39.3 52.5 45.3 52.5H180V64H-60Z"/>
      <rect x="-26.5" y="43.2" width="53" height="18.2" rx="2.8" fill="none" stroke="#f4f9ec" stroke-width=".34"/>
      ${stackedLogo({ symbolX: -5.4, symbolY: 12.9, symbolWidth: 13.2, wordX: -17.7, wordY: 27.9, wordWidth: 35.5 })}
      ${title("Whitening", -17.7, 17.7, 51, 3.8, YELLOW)}
      ${title("Black Soap", -20.1, 19.9, 56.9, 3.9, "#fbfbfa")}
      <rect x="-60" y="63.7" width="240" height=".3" fill="${PAPER}"/>
      <rect x="-60" y="0" width="240" height=".25" fill="${PAPER}"/>`,
  },
  "rejuvenating-and-repair-black-soap": {
    x: -71.4,
    width: 255,
    height: 50,
    pixelsPerMm: 16.06,
    art: `
      <rect x="-80" y="0" width="300" height="50" fill="url(#paper)"/>
      ${band({ x: -80, width: 300, height: 6.1, baseline: 4.2, cap: 2.05, start: -40.1, textWidth: 28.7, period: 31.7 })}
      <path fill="url(#panel)" d="M-31 50V24Q-31 22 -29 22H28.9Q30.9 22 30.9 24V50Z"/>
      <path fill="${GREEN_DEEP}" opacity=".75" d="M-29.3 50V44.7Q-29.3 43.7 -28.3 43.7H27.9Q28.9 43.7 28.9 44.7V50Z"/>
      ${stackedLogo({ symbolX: -54.1, symbolY: 21.8, symbolWidth: 10.5, wordX: -63.3, wordY: 33.9, wordWidth: 29 })}
      ${title("Rejuvenating", -23.4, 23.8, 30.7, 4.5, YELLOW)}
      ${title("and Repair", -19.5, 19.8, 36.8, 4.5, YELLOW)}
      ${title("Black Soap", -21.1, 21.2, 42.7, 4.5, "#fbfbfa")}
      ${text("Restore's your skin's natural radiance for a smooth, even-", { x0: -27.3, x1: 26.8, baseline: 46.6, cap: 1.4, fill: "#f7fbf0", font: "small", weight: 700 })}
      ${text("toned glow.", { x0: -5.5, x1: 5.5, baseline: 48.6, cap: 1.4, fill: "#f7fbf0", font: "small", weight: 700 })}`,
  },
  "radiant-glow-oil": {
    x: -42,
    width: 119.9,
    height: 94,
    pixelsPerMm: 25,
    art: `
      <rect x="-50" y="0" width="150" height="94" fill="url(#paper)"/>
      ${band({ x: -50, width: 150, height: 5.2, baseline: 3.8, cap: 1.86, start: -5.4, textWidth: 25.5, period: 28.1 })}
      <path fill="url(#panel)" d="M-26.6 71V64.5L-20.6 49Q-20 47.5 -18.4 47.5H19.4Q21 47.5 21.6 49L27.4 64.5V71Z"/>
      <rect x="-50" y="84.6" width="150" height="9.4" fill="${GREEN_DEEP}"/>
      ${stackedLogo({ symbolX: -8, symbolY: 18.9, symbolWidth: 13.8, wordX: -19.4, wordY: 33.6, wordWidth: 37.8 })}
      ${title("Radiant", -13, 12.7, 55, 3.95, YELLOW)}
      ${title("Moisturizing", -20.4, 20.5, 59.95, 3.85, YELLOW)}
      ${title("Glow Oil", -13.9, 13.4, 65.5, 3.85, "#fbfbfa")}
      ${[
        [
          "Instantly brightens and enhances skin glow, Deeply",
          -22.6,
          22.9,
          88.4,
        ],
        [
          "moisturizesand nourishes the skin, Improves skin elasticity and",
          -22.6,
          22.9,
          89.8,
        ],
        [
          "softness, Helps fade dullness and uneven tone, Leaves a smooth,",
          -22.6,
          22.9,
          91.1,
        ],
        ["luminous finish.", -5.6, 5.8, 92.5],
      ]
        .map(([line, x0, x1, baseline]) =>
          text(String(line), {
            x0: Number(x0),
            x1: Number(x1),
            baseline: Number(baseline),
            cap: 0.98,
            fill: "#f4f9ec",
            font: "italic",
            weight: 600,
          }),
        )
        .join("")}`,
  },
};

/** Small italic lines, each stretched between two edges. */
function lines(
  rows: [string, number, number, number][],
  cap: number,
  fill = "#f4f9ec",
  font: "italic" | "small" = "italic",
  weight = 600,
) {
  return rows
    .map(([line, x0, x1, baseline]) =>
      text(line, { x0, x1, baseline, cap, fill, font, weight }),
    )
    .join("");
}

/** A rounded rectangle. */
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  extra = "",
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;

/** A thin light frame inside a panel, as on most labels. */
const frame = (x: number, y: number, w: number, h: number, r: number) =>
  box(x, y, w, h, r, "none", `stroke="#f4f9ec" stroke-width=".32"`);

/** A title that keeps the font's own spacing, centred between two edges. */
const heading = (
  content: string,
  x0: number,
  x1: number,
  baseline: number,
  cap: number,
  fill: string,
) =>
  title(content, x0, x1, baseline, cap, fill).replace(
    "<text ",
    '<text data-fit="centre" ',
  );

Object.assign(labels, {
  "stretch-mark-repair-cream": {
    x: -100,
    width: 200,
    height: 28.4,
    pixelsPerMm: 22,
    art: `
      <rect x="-100" y="0" width="200" height="28.4" fill="url(#paper)"/>
      ${band({ x: -100, width: 200, height: 5.5, baseline: 3.75, cap: 2, start: -2.8, textWidth: 26.6, period: 28.9 })}
      ${box(-12.6, 9.6, 48.7, 22, 1.6, "url(#panel)")}
      ${box(-11.4, 22.6, 47.5, 9, 2, GREEN_DEEP, `opacity=".55"`)}
      ${stackedLogo({ symbolX: -32.4, symbolY: 8.4, symbolWidth: 8.8, wordX: -42.6, wordY: 18, wordWidth: 27 })}
      ${heading("Stretch Mark", -8.2, 31.6, 16.9, 3.65, YELLOW)}
      ${heading("Repair Cream", -8.3, 33.3, 21.1, 3.65, "#fbfbfa")}
      ${lines(
        [
          [
            "Improves skin elasticity and firmness, Deeply moisturizes and",
            -9,
            33.8,
            24.4,
          ],
          [
            "nourishes the skin, Supports skin repair and regeneration",
            -6.9,
            30.1,
            25.9,
          ],
        ],
        0.95,
      )}`,
  },
  // kt8: the current Kenta label. The older "kt beauty" label says "Cofee" and
  // "100% pure & organic", which the claims rules do not allow.
  "coffee-scrub": {
    x: -106,
    width: 212,
    height: 68,
    pixelsPerMm: 19.3,
    art: `
      <rect x="-110" y="0" width="220" height="68" fill="url(#paper)"/>
      ${band({ x: -110, width: 220, height: 5.2, baseline: 3.7, cap: 2.05, start: -33.3, textWidth: 26.8, period: 29.5 })}
      <rect x="-110" y="49.5" width="220" height="18.5" fill="url(#panel)"/>
      ${box(-33.5, 44.4, 67, 30, 5, "url(#panel)")}
      ${frame(-30.5, 47.6, 61, 18.6, 2.8)}
      ${stackedLogo({ symbolX: -6.9, symbolY: 15.6, symbolWidth: 13.8, wordX: -19, wordY: 31.6, wordWidth: 38 })}
      ${heading("COFFEE", -21, 21, 57.4, 5.2, "#fbfbfa")}
      ${heading("BODY SCRUB", -28.5, 28.5, 64.4, 5.2, "#fbfbfa")}`,
  },
  "gentle-face-cleanser": {
    x: -79,
    width: 158,
    height: 62,
    pixelsPerMm: 22,
    art: `
      <rect x="-80" y="0" width="160" height="62" fill="url(#paper)"/>
      ${band({ x: -80, width: 160, height: 3.3, baseline: 2.45, cap: 1.6, start: -6, textWidth: 21.5, period: 24 })}
      ${stackedLogo({ symbolX: -5.5, symbolY: 8.2, symbolWidth: 13.8, wordX: -17.1, wordY: 24.2, wordWidth: 36 })}
      <rect x="-80" y="34.7" width="160" height="27.3" fill="url(#panel)"/>
      <rect x="-80" y="52.3" width="160" height="9.7" fill="${GREEN_DEEP}" opacity=".55"/>
      ${frame(-21.3, 37.4, 47.8, 13.6, 2)}
      ${heading("Gentle Face", -19.4, 24.3, 42.9, 3.3, YELLOW).replace(
        "GentIe Face</text>",
        'GentIe <tspan fill="#fbfbfa" stroke="#fbfbfa">Face</tspan></text>',
      )}
      ${heading("Cleanser", -13.6, 18.6, 47.7, 3.3, "#fbfbfa")}
      ${lines(
        [
          [
            "Formulated with natural exfoliants and hydrating botanicals,",
            -20.5,
            27,
            54.6,
          ],
          [
            "removes dirt, oil, and dead skin cells while replenishing moisture",
            -21,
            27.5,
            56.1,
          ],
          [
            "for a soft, radiant, and healthy glow. Perfect for all skin types.",
            -19,
            26,
            57.6,
          ],
        ],
        0.95,
      )}`,
  },
  "radiant-glow-oil--large": {
    x: -87,
    width: 172,
    height: 58.4,
    pixelsPerMm: 22,
    art: `
      <rect x="-90" y="0" width="180" height="58.4" fill="url(#paper)"/>
      ${band({ x: -90, width: 180, height: 3.4, baseline: 2.5, cap: 1.7, start: -10, textWidth: 22, period: 24.5 })}
      ${stackedLogo({ symbolX: -9.7, symbolY: 12.2, symbolWidth: 7.2, wordX: -19.3, wordY: 21.6, wordWidth: 30.4 })}
      <path fill="url(#panel)" d="M-11 34H20.4Q21.9 34 21.9 35.5V46.5Q21.9 48 20.4 48H-19.2
        Q-21.2 48 -20.5 46.2L-14.4 35.4Q-13.7 34 -11 34Z"/>
      <rect x="-90" y="50" width="180" height="8.4" fill="${GREEN}" opacity=".8"/>
      ${heading("Radiant", -12.5, 7.1, 38.8, 3.2, YELLOW)}
      ${heading("Moisturizing", -16.9, 13.9, 43, 3.1, YELLOW)}
      ${heading("Glow Oil", -12.9, 8.3, 47, 3.1, "#fbfbfa")}
      ${lines(
        [
          [
            "Instantly brightens and enhances skin glow, Deeply",
            -20.5,
            21.1,
            52.4,
          ],
          [
            "moisturizesand nourishes the skin, Improves skin elasticity and",
            -20.5,
            21.1,
            54,
          ],
          [
            "softness, Helps fade dullness and uneven tone, Leaves a radiant,",
            -20.5,
            21.1,
            55.6,
          ],
          ["luminous finish.", -4.5, 4.9, 57.2],
        ],
        0.8,
      )}`,
  },
  "hydrating-exfoliating-face-toner": {
    x: -62,
    width: 124,
    height: 66.3,
    pixelsPerMm: 24,
    art: `
      <rect x="-65" y="0" width="130" height="66.3" fill="url(#paper)"/>
      ${band({ x: -65, width: 130, height: 3.1, baseline: 2.3, cap: 1.5, start: -6, textWidth: 22.5, period: 25 })}
      ${stackedLogo({ symbolX: -3.3, symbolY: 16.7, symbolWidth: 11.1, wordX: -13.6, wordY: 29.5, wordWidth: 33 })}
      <rect x="-65" y="40.6" width="130" height="25.7" fill="url(#panel)"/>
      <rect x="-65" y="59.5" width="130" height="6.8" fill="${GREEN_DEEP}" opacity=".55"/>
      ${frame(-20, 42.7, 46, 16.3, 2)}
      ${heading("Hydrating &amp;", -12.8, 20.1, 48.7, 3.1, YELLOW)}
      ${heading("Exfoliating", -11.6, 17.7, 53.1, 3.1, YELLOW)}
      ${heading("Face Toner", -11.6, 19.4, 57.4, 3.1, "#fbfbfa")}
      ${lines(
        [
          ["Removes dead skin cells while replenishing", -18.3, 25, 63.5],
          ["moisture", -0.5, 8.3, 65.6],
        ],
        1.05,
      )}`,
  },
  // Each word of the small text shows in HA102251 or kt8; the ends of
  // "longlasting" and "revitalizes" are read across both.
  "brightening-moisturizing-body-lotion": {
    x: -80,
    width: 160,
    height: 101.5,
    pixelsPerMm: 18,
    art: `
      <rect x="-80" y="0" width="160" height="101.5" fill="url(#paper)"/>
      ${band({ x: -80, width: 160, height: 4.1, baseline: 3, cap: 1.8, start: -5, textWidth: 27, period: 30 })}
      ${stackedLogo({ symbolX: -9.7, symbolY: 16.2, symbolWidth: 16.2, wordX: -24.1, wordY: 34.3, wordWidth: 44.4 })}
      <rect x="-80" y="47.2" width="160" height="54.3" fill="url(#panel)"/>
      ${frame(-34, 52.4, 140, 34.1, 2.5)}
      ${box(-30, 87.6, 120, 20, 2.5, GREEN_DEEP, `opacity=".55"`)}
      ${heading("Brightening and", -33, 39, 59.7, 4, YELLOW)}
      ${heading("Moisturizing", -24.1, 30, 67.1, 4, YELLOW)}
      ${heading("Body Lotion", -24.1, 31, 74.5, 4, "#fbfbfa")}
      ${lines(
        [
          [
            "Lightens and brightens dull, uneven skin tone Provides longlasting",
            -24,
            30,
            90.3,
          ],
          [
            "hydration and nourishment Softens, smoothens, and revitalizes",
            -24,
            30,
            92.1,
          ],
          [
            "skin Improves skin elasticity and radiance Helps maintain a",
            -24,
            30,
            94,
          ],
          ["healthy, luminous complexion", -11.3, 18.4, 95.9],
        ],
        1.05,
      )}`,
  },
  // Ingredients and directions on the side are left out: no photo shows them whole.
  "whitening-face-cream": {
    x: -95,
    width: 190,
    height: 30.2,
    pixelsPerMm: 24,
    art: `
      <rect x="-95" y="0" width="190" height="30.2" fill="url(#paper)"/>
      ${band({ x: -95, width: 190, height: 5, baseline: 3.6, cap: 2, start: -10, textWidth: 24.6, period: 27.4 })}
      ${box(-25.9, 13.1, 50.6, 13.6, 1.8, "url(#panel)")}
      <rect x="-25.9" y="25.8" width="50.6" height="4.4" fill="${GREEN_DEEP}" opacity=".6"/>
      ${stackedLogo({ symbolX: -41.3, symbolY: 13.5, symbolWidth: 6.6, wordX: -47, wordY: 21, wordWidth: 18 })}
      ${heading("Whitening", -16.7, 15.4, 19, 2.9, YELLOW)}
      ${heading("Face Cream", -19.9, 18.9, 23.7, 3.1, "#fbfbfa")}
      ${lines([["Brightening • Moisturizing • Even-Tone", -16.4, 10.1, 29]], 0.95)}
      ${lines([["50ml", 19, 21.5, 29]], 0.95, "#f4f9ec", "small")}`,
  },
  // Benefits and usage on the side are left out: no photo shows them whole.
  "acne-pimples-face-cream": {
    x: -105,
    width: 210,
    height: 25,
    pixelsPerMm: 24,
    art: `
      <rect x="-105" y="0" width="210" height="25" fill="url(#paper)"/>
      ${band({ x: -105, width: 210, height: 5.6, baseline: 4, cap: 2.1, start: -12, textWidth: 25.6, period: 28.6 })}
      ${box(-27.5, 8.3, 49.7, 16.7, 1.6, "url(#panel)")}
      ${box(-27.5, 20.6, 49.7, 4.4, 1, GREEN_DEEP, `opacity=".6"`)}
      ${stackedLogo({ symbolX: -45.2, symbolY: 8.5, symbolWidth: 6.5, wordX: -51, wordY: 15.8, wordWidth: 18 })}
      ${heading("Acne &amp; Pimples", -24.4, 19.2, 14.3, 2.8, YELLOW)}
      ${heading("Face Cream", -17.4, 14.5, 18.9, 2.8, "#fbfbfa")}
      ${lines([["PURIFYING • SOOTHING • CLARIFYING", -23.3, 17.4, 24.1]], 1.4, "#fbfbfa", "small")}`,
  },
  "mango-body-butter": {
    x: -106,
    width: 212,
    height: 44.4,
    pixelsPerMm: 19.3,
    art: `
      <rect x="-110" y="0" width="220" height="44.4" fill="url(#paper)"/>
      ${band({ x: -110, width: 220, height: 4.2, baseline: 3, cap: 1.9, start: -8, textWidth: 26.8, period: 29.5 })}
      <rect x="-110" y="30.1" width="220" height="14.3" fill="url(#panel)"/>
      ${box(-29, 25.9, 58, 25, 4, "url(#panel)")}
      ${frame(-25.9, 28, 51.8, 13.8, 2)}
      ${stackedLogo({ symbolX: -6.7, symbolY: 8.4, symbolWidth: 9.8, wordX: -14.9, wordY: 18.7, wordWidth: 26 })}
      ${heading("Mango", -11.9, 11.2, 33.4, 3, YELLOW)}
      ${heading("Body Butter", -21.4, 21.4, 37.9, 3.1, "#fbfbfa")}
      ${lines([["Deep hydration and repair without a greasy feel", -18, 18, 40.4]], 0.9)}`,
  },
  "rose-glow-serum": {
    x: -52,
    width: 104,
    height: 51.2,
    pixelsPerMm: 28,
    art: `
      <rect x="-55" y="0" width="110" height="51.2" fill="url(#paper)"/>
      ${band({ x: -55, width: 110, height: 4.3, baseline: 3.1, cap: 1.7, start: -6, textWidth: 22, period: 24.6 })}
      ${stackedLogo({ symbolX: -5.85, symbolY: 12.3, symbolWidth: 10.5, wordX: -14.6, wordY: 23.5, wordWidth: 28 })}
      <rect x="-55" y="29.9" width="110" height="21.3" fill="url(#panel)"/>
      ${frame(-20.7, 31.5, 41.4, 16, 2)}
      ${heading("Rose Glow", -12.5, 10.2, 37.7, 2.6, "#fbfbfa")}
      ${heading("Exfoliating &amp;", -16.1, 15.2, 42, 2.6, "#fbfbfa")}
      ${heading("Brightening Serum", -22, 22, 46.3, 2.6, YELLOW)}`,
  },
  // The ingredients on the back are left out: no photo shows them whole.
  "whitening-black-soap--large": {
    x: -92,
    width: 184,
    height: 77,
    pixelsPerMm: 19.3,
    art: `
      <rect x="-95" y="0" width="190" height="77" fill="url(#paper)"/>
      ${band({ x: -95, width: 190, height: 5.1, baseline: 3.7, cap: 2, start: -20, textWidth: 26.8, period: 29.5 })}
      ${stackedLogo({ symbolX: -5.2, symbolY: 13.9, symbolWidth: 13, wordX: -19.4, wordY: 30.2, wordWidth: 36 })}
      <rect x="-95" y="45" width="190" height="32" fill="url(#panel)"/>
      ${frame(-28.5, 46.4, 55.4, 26.5, 3)}
      ${heading("Whitening", -15.6, 17.8, 54.3, 4, YELLOW)}
      ${heading("Black Soap", -21.7, 20, 60.8, 4, "#fbfbfa")}`,
  },
  // The flat front of the sleeve. The contact row is too blurred to read, so it is left blank.
  "acne-pimples-face-soap": {
    x: -41.8,
    width: 83.6,
    height: 50.8,
    pixelsPerMm: 30,
    art: `
      <rect x="-42" y="0" width="84" height="50.8" fill="url(#paper)"/>
      ${band({ x: -42, width: 84, height: 2.5, baseline: 1.9, cap: 1.2, start: -30, textWidth: 15, period: 17 })}
      ${stackedLogo({ symbolX: -25.9, symbolY: 10.6, symbolWidth: 9, wordX: -32.9, wordY: 21.1, wordWidth: 23.6 })}
      <path fill="url(#panel)" d="M0.3 51V19.1Q0.3 15.1 4.3 15.1H41.8V51Z"/>
      <rect x="0.3" y="18.6" width="41.5" height="1.2" fill="#e3ec7a"/>
      <rect x="-42" y="45.3" width="84" height="5.5" fill="${GREEN}"/>
      ${box(8.3, 45.8, 33, 4.5, 1, GREEN_DEEP, `opacity=".5"`)}
      ${box(-37.3, 28.2, 34.6, 15.1, 3, "url(#panel)")}
      ${heading("Acne &amp;", -28.9, -11.3, 33, 2.5, YELLOW)}
      ${heading("Pimples", -29.9, -10.3, 36.5, 2.5, YELLOW)}
      ${heading("Face Soap", -32.9, -7.2, 40.4, 2.5, "#fbfbfa")}
      ${box(3.8, 22.4, 10.6, 1.7, 0.8, "#e5ef8a")}
      ${text("PRODUCT INFO", { x0: 4.8, x1: 13.4, baseline: 23.7, cap: 0.95, fill: INK, weight: 900 })}
      ${lines(
        [
          [
            "This Acne Bar Soap is specially formulated to gently",
            3.8,
            38.6,
            26.2,
          ],
          [
            "cleanse the skin while helping to fight acne-causing",
            3.8,
            38.6,
            27.5,
          ],
          [
            "bacteria. It removes excess oil, unclogs pores, and",
            3.8,
            38.6,
            28.9,
          ],
          [
            "exfoliates dead skin cells without over-drying the skin.",
            3.8,
            38.6,
            30.2,
          ],
          [
            "Regular use helps reduce breakouts, calm inflammation,",
            3.8,
            38.6,
            31.5,
          ],
          [
            "prevent new pimples, and leave the skin clean,smooth, and",
            3.8,
            38.6,
            32.9,
          ],
          ["refreshed", 3.8, 10.5, 34.2],
        ],
        0.75,
      )}
      ${box(3.8, 37.6, 7, 1.7, 0.8, "#e5ef8a")}
      ${text("CAUTION", { x0: 4.6, x1: 10, baseline: 38.9, cap: 0.95, fill: INK, weight: 900 })}
      ${lines(
        [
          [
            "For external use only. Avoid contact with eyes and broken skin.",
            3.8,
            37,
            40.9,
          ],
          [
            "Discontinue use if irritation occurs. Store in a cool, dry place",
            3.8,
            37,
            42.2,
          ],
          ["away from direct", 3.8, 12.3, 43.5],
        ],
        0.75,
      )}`,
  },
} satisfies Record<string, Label>);

function page(label: Label) {
  const face = (name: string, file: string) =>
    `@font-face{font-family:${name};src:url(${pathToFileURL(join(FONTS, file)).href});font-weight:200 1000;font-stretch:75% 125%}`;
  const gradient = (id: string, stops: [number, string][]) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
      .map(([at, colour]) => `<stop offset="${at}" stop-color="${colour}"/>`)
      .join("")}</linearGradient>`;
  return `<!doctype html><style>
    ${face("Title", "NunitoSans.ttf")}
    ${face("Small", "Urbanist.ttf")}
    ${face("SmallItalic", "Urbanist-Italic.ttf")}
    body{margin:0} svg{display:block}
    .title{font-family:Title;font-stretch:125%} .small{font-family:Small} .italic{font-family:SmallItalic}
    </style>
    <svg xmlns="http://www.w3.org/2000/svg" width="${label.width * label.pixelsPerMm}" height="${label.height * label.pixelsPerMm}"
      viewBox="${label.x} 0 ${label.width} ${label.height}" preserveAspectRatio="none">
      <defs>
        ${gradient("paper", [
          [0, PAPER],
          [0.62, PAPER],
          [0.9, CREAM],
          [1, CREAM],
        ])}
        ${gradient("band", [
          [0, GREEN],
          [1, GREEN_LIGHT],
        ])}
        ${gradient("panel", [
          [0, GREEN],
          [1, GREEN_LIGHT],
        ])}
      </defs>
      ${label.art}
    </svg>`;
}

const only = process.argv[2];
if (only && !labels[only]) throw new Error(`No label called ${only}`);

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [slug, label] of Object.entries(labels)) {
    if (only && slug !== only) continue;
    const width = Math.round(label.width * label.pixelsPerMm);
    const height = Math.round(label.height * label.pixelsPerMm);
    const tab = await browser.newPage({ viewport: { width, height } });
    // A file address, so the page may load the local fonts.
    const html = join(OUT, `.${slug}.html`);
    await writeFile(html, page(label));
    await tab.goto(pathToFileURL(html).href);
    await tab.evaluate(async () => {
      const texts = [...document.querySelectorAll<SVGTextElement>("text")];
      const canvas = document.createElement("canvas").getContext("2d");
      if (!canvas) throw new Error("No canvas");
      for (const element of texts) {
        const style = getComputedStyle(element);
        const stretch = style.fontStretch === "125%" ? "expanded " : "";
        const font = `${style.fontWeight} ${stretch}1000px ${style.fontFamily}`;
        await document.fonts.load(font);
        canvas.font = font;
        const cap = canvas.measureText("H").actualBoundingBoxAscent / 1000;
        element.style.fontSize = `${Number(element.dataset.cap) / cap}px`;
        // Loose printed lines are justified between words, not letters.
        const width = Number(element.getAttribute("textLength"));
        element.removeAttribute("textLength");
        const natural = element.getComputedTextLength();
        const spaces = element.textContent?.split(" ").length ?? 1;
        if (element.dataset.fit === "centre") {
          const x = Number(element.getAttribute("x"));
          element.setAttribute("x", String(x + width / 2));
          element.setAttribute("text-anchor", "middle");
          if (natural > width)
            element.setAttribute("textLength", String(width));
        } else if (natural < width * 0.85 && spaces > 4) {
          element.style.wordSpacing = `${(width - natural) / (spaces - 1)}px`;
        } else {
          element.setAttribute("textLength", String(width));
        }
      }
      await document.fonts.ready;
    });
    await tab.screenshot({ path: join(OUT, `${slug}.png`) });
    await tab.close();
    await rm(html);
    console.log(`${slug}: ${width} x ${height}`);
  }
} finally {
  await browser.close();
}
