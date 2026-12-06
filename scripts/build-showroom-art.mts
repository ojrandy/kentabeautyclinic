// Draws the flat artwork the showroom needs: the roll-up banner, the logo on the
// skylight and behind the counter, the lounge screen and generic certificates.
// Run: npx tsx scripts/build-showroom-art.mts (npm run showroom runs it first)
//
// The banner and signs use the real logo paths. The certificates in the photos
// cannot be read, so they are drawn as generic frames with no legible text.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const FONTS = "blender/textures/fonts";
const OUT = "blender/textures/generated/showroom";

// Print colours, matched to the banner in larry-shoot/_00A6320.
const INK = "#201e1f";
const LIME = "#9fd424";
const BAR = "#2b2a36";
const PAPER = "#fbfbf9";

const logo = await readFile("public/images/logo/logo-on-light.svg", "utf8");
const [symbol, kenta, beauty, clinic] = [
  ...logo.matchAll(/<path[^>]* d="([^"]+)"/g),
].map((match) => match[1]);

// Inside logo-on-light.svg, in its own units.
const SYMBOL = { width: 127.07, height: 130.94 };
const WORD = { x: 140.12, y: 28.4, width: 243.02, height: 102.5 };

function wordmark(colours: { kenta: string; beauty: string; clinic: string }) {
  return `
    <path fill="${colours.kenta}" d="${kenta}"/>
    <path fill="${colours.beauty}" d="${beauty}"/>
    <path fill="${colours.clinic}" d="${clinic}"/>`;
}

type Art = {
  width: number;
  height: number;
  transparent?: boolean;
  svg: string;
};

/** 1 px per mm. The real stand is about 850 x 2000 mm. */
function banner(): Art {
  const width = 850;
  const height = 2000;
  // The banner turns the horizontal logo a quarter turn, so it reads upwards.
  const s = 3.25;
  const top = 300;
  const x0 = width / 2 - (WORD.y + WORD.height / 2) * s + 30;
  const y0 = top + (WORD.x + WORD.width) * s;
  const circle = 0.62 * width;
  const cs = circle / SYMBOL.width;
  return {
    width,
    height,
    svg: `
      <rect width="${width}" height="${height}" fill="${PAPER}"/>
      <g fill-rule="evenodd" transform="translate(${x0} ${y0}) scale(${s}) rotate(-90)">
        ${wordmark({ kenta: INK, beauty: LIME, clinic: INK })}
      </g>
      <path fill-rule="evenodd" fill="${LIME}" d="${symbol}"
        transform="translate(${(width - circle) / 2} 1235) scale(${cs})"/>
      <rect x="${width * 0.12}" y="1745" width="${width * 0.76}" height="78" fill="${BAR}"/>
      <text x="${width / 2}" y="1797" text-anchor="middle" fill="#ffffff"
        style="font-family:Small;font-weight:500;font-size:46px">kentabeautyclinic.com</text>
      <rect y="${height - 40}" width="${width}" height="40" fill="#e9e6df"/>`,
  };
}

/** The logo printed on the skylight glass, seen from above. */
function skylight(): Art {
  const width = 2400;
  const height = 1200;
  const s = 6.2;
  const logoWidth = 383.14 * s;
  return {
    width,
    height,
    transparent: true,
    svg: `
      <g fill-rule="evenodd" transform="translate(${(width - logoWidth) / 2} ${(height - 130.94 * s) / 2}) scale(${s})">
        <path fill="${LIME}" d="${symbol}"/>
        ${wordmark({ kenta: INK, beauty: "#5f9e1c", clinic: INK })}
      </g>`,
  };
}

/** Cut letters on the wall behind the counter. */
function sign(): Art {
  const s = 5;
  return {
    width: Math.round(383.14 * s),
    height: Math.round(130.94 * s),
    transparent: true,
    svg: `
      <g fill-rule="evenodd" transform="scale(${s})">
        <path fill="${LIME}" d="${symbol}"/>
        ${wordmark({ kenta: INK, beauty: "#5f9e1c", clinic: INK })}
      </g>`,
  };
}

/** The lounge screen, paused on the logo as in the client's animation. */
function screen(): Art {
  const width = 1600;
  const height = 900;
  const s = 2.6;
  return {
    width,
    height,
    svg: `
      <defs><radialGradient id="glow" cx="0.5" cy="0.5" r="0.7">
        <stop offset="0" stop-color="#2c3a2a"/><stop offset="1" stop-color="#121512"/>
      </radialGradient></defs>
      <rect width="${width}" height="${height}" fill="url(#glow)"/>
      <g fill-rule="evenodd" transform="translate(${(width - 383.14 * s) / 2} ${(height - 130.94 * s) / 2}) scale(${s})">
        <path fill="#adf802" d="${symbol}"/>
        ${wordmark({ kenta: "#fafcfa", beauty: "#adf802", clinic: "#fafcfa" })}
      </g>`,
  };
}

/** A framed certificate with no legible text: grey lines stand in for words. */
function certificate(border: string, seal: string): Art {
  const width = 640;
  const height = 480;
  const lines = [
    [150, 0.5, 7],
    [190, 0.66, 4],
    [228, 0.42, 9],
    [268, 0.72, 4],
    [292, 0.68, 4],
    [316, 0.5, 4],
  ]
    .map(
      ([y, share, thickness]) =>
        `<rect x="${(width * (1 - share)) / 2}" y="${y}" width="${width * share}" height="${thickness}" rx="2" fill="#7c7d84" opacity="0.55"/>`,
    )
    .join("");
  return {
    width,
    height,
    svg: `
      <rect width="${width}" height="${height}" fill="#fdfdfb"/>
      <rect x="18" y="18" width="${width - 36}" height="${height - 36}" fill="none" stroke="${border}" stroke-width="12"/>
      <rect x="38" y="38" width="${width - 76}" height="${height - 76}" fill="none" stroke="${border}" stroke-width="2"/>
      <circle cx="${width / 2}" cy="92" r="26" fill="none" stroke="${seal}" stroke-width="5"/>
      ${lines}
      <rect x="90" y="388" width="140" height="3" fill="#7c7d84" opacity="0.6"/>
      <rect x="${width - 230}" y="388" width="140" height="3" fill="#7c7d84" opacity="0.6"/>
      <circle cx="${width - 120}" cy="355" r="22" fill="${seal}" opacity="0.7"/>`,
  };
}

const art: Record<string, Art> = {
  banner: banner(),
  skylight: skylight(),
  sign: sign(),
  screen: screen(),
  "certificate-blue": certificate("#3d5fb5", "#c9a43c"),
  "certificate-gold": certificate("#b89543", "#3b7d3a"),
};

function page({ width, height, svg }: Art) {
  return `<!doctype html><style>
    @font-face{font-family:Small;src:url(${pathToFileURL(join(FONTS, "Urbanist.ttf")).href});font-weight:200 1000}
    html,body{margin:0;background:transparent} svg{display:block}
    </style>
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${svg}</svg>`;
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [name, piece] of Object.entries(art)) {
    const tab = await browser.newPage({
      viewport: { width: piece.width, height: piece.height },
    });
    const html = join(OUT, `.${name}.html`);
    await writeFile(html, page(piece));
    await tab.goto(pathToFileURL(html).href);
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({
      path: join(OUT, `${name}.png`),
      omitBackground: piece.transparent ?? false,
    });
    await tab.close();
    await rm(html);
    console.log(`${name}: ${piece.width} x ${piece.height}`);
  }
} finally {
  await browser.close();
}
