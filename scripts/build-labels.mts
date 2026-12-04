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
        if (natural < width * 0.85 && spaces > 4) {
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
