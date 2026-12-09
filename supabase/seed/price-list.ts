// Reads brand/copy/products-and-prices.txt, so the seed can be checked against
// the client's own list rather than against a copy of it.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type PriceList = {
  /** Product line name to price. "Big Size's" lines become "<group>, Big Size". */
  products: Map<string, number>;
  sets: {
    name: string;
    priceXaf: number;
    items: { name: string; priceXaf: number }[];
  }[];
};

const LINE = /^\s*-\s*\u2060?\s*(.+?)\s*-\s*([\d,]+)\s*FCFA\s*$/;
const price = (text: string) => Number(text.replaceAll(",", ""));

// "Glow Oil's - Product Size 100ml" is the group "Glow Oils".
const groupName = (heading: string) =>
  heading.split(" - ")[0]!.replace(/'s\b/g, "s").trim();

export function readPriceList(
  file = join(import.meta.dirname, "../../brand/copy/products-and-prices.txt"),
): PriceList {
  const lines = readFileSync(file, "utf8").split("\n");
  const setsStart = lines.findIndex((line) => line.startsWith("Full Sets"));
  const detailsStart = lines.findIndex((line) =>
    line.startsWith("Products Details"),
  );
  if (setsStart < 0 || detailsStart < 0)
    throw new Error("Price list changed shape");

  const products = new Map<string, number>();
  let group = "";
  for (const line of lines.slice(1, setsStart)) {
    const match = LINE.exec(line);
    if (!match) {
      if (line.trim() && !line.startsWith("-")) group = groupName(line);
      continue;
    }
    const name = /^Big Size/i.test(match[1]!)
      ? `${group}, Big Size`
      : match[1]!;
    if (products.has(name)) throw new Error(`Listed twice: ${name}`);
    products.set(name, price(match[2]!));
  }

  const sets: PriceList["sets"] = [];
  for (const line of lines.slice(setsStart + 1, detailsStart)) {
    const heading = /^(.+ Set)\s*-\s*([\d,]+)\s*FCFA\s*$/.exec(line.trim());
    if (heading) {
      sets.push({ name: heading[1]!, priceXaf: price(heading[2]!), items: [] });
      continue;
    }
    const item = LINE.exec(line);
    if (item)
      sets.at(-1)!.items.push({ name: item[1]!, priceXaf: price(item[2]!) });
  }
  return { products, sets };
}
