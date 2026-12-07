"use client";

// Development only: every render, tap area, mask and clip from
// `npm run showroom`, for checking them before the showroom uses them.
// Its labels are for developers, so they are not translated.
import { useState, type ReactNode } from "react";
import media from "../generated/media.json";
import { HALL_KEYS, type View } from "../halls";
import {
  hallAreasFor,
  productTapsFor,
  renderUrls,
  type BudgetRow,
  type Shape,
} from "../renders";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

const KB = 1024;
const sizeLabel = (bytes: number) =>
  bytes >= 1024 * KB
    ? `${(bytes / 1024 / KB).toFixed(2)} MB`
    : `${Math.round(bytes / KB)} KB`;

// The page widths the tap sizes are quoted at: a phone for portrait files and
// a laptop for landscape ones.
const SCREEN = {
  portrait: { width: 390, height: 693 },
  landscape: { width: 1440, height: 810 },
};

type Props = { shape: Shape; budgets: BudgetRow[] };

export function RenderReview({ shape, budgets }: Props) {
  const halls: readonly string[] = HALL_KEYS;
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 md:px-8">
      <header className="grid gap-4">
        <h1 className="font-display text-4xl font-semibold text-forest">
          Showroom renders
        </h1>
        <p className="max-w-3xl text-muted">
          Everything <code>npm run showroom</code> wrote to{" "}
          <code>public/showroom</code>. Red outlines are the tap areas from{" "}
          <code>taps.json</code>; hover a hall in the open showroom to see its
          mask. Sizes are the files a visitor downloads.
        </p>
        <nav className="flex gap-2" aria-label="Shape">
          {(["landscape", "portrait"] as const).map((value) => (
            <Link
              key={value}
              href={{ pathname: "/showroom-review", query: { shape: value } }}
              aria-current={value === shape ? "page" : undefined}
              className={cn(
                "rounded-full border px-4 py-2 text-sm",
                value === shape
                  ? "border-forest bg-forest text-paper"
                  : "border-line text-forest",
              )}
            >
              {value === "landscape"
                ? "Landscape (computer)"
                : "Portrait (phone)"}
            </Link>
          ))}
        </nav>
      </header>

      <Section title="Budgets on a phone">
        <table className="w-full max-w-3xl text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="py-2">Measure</th>
              <th className="py-2">Size</th>
              <th className="py-2">Budget</th>
            </tr>
          </thead>
          <tbody>
            {budgets.map((row) => (
              <tr key={row.measure} className="border-b border-line">
                <td className="py-2">{row.measure}</td>
                <td
                  className={cn(
                    "py-2 font-semibold",
                    row.bytes <= row.budget ? "text-leaf" : "text-danger",
                  )}
                >
                  {sizeLabel(row.bytes)}
                </td>
                <td className="py-2 text-muted">{sizeLabel(row.budget)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Showroom">
        <div className="grid gap-6 lg:grid-cols-2">
          <Figure caption={stillCaption("showroom-closed", shape)}>
            <Still view="showroom-closed" shape={shape} />
          </Figure>
          <Figure caption={stillCaption("showroom-open", shape)}>
            <HallHover shape={shape} />
          </Figure>
        </div>
        <Clips shape={shape} from="showroom-closed" to="showroom-open" />
      </Section>

      {halls.map((hall, index) => (
        <Section key={hall} title={`${index + 1}. ${hall}`}>
          <div
            className={cn(
              "grid gap-6",
              shape === "landscape" ? "" : "md:grid-cols-[minmax(0,24rem)_1fr]",
            )}
          >
            <Figure caption={stillCaption(hall as View, shape)}>
              <Still view={hall} shape={shape}>
                <Taps hall={hall} shape={shape} />
              </Still>
            </Figure>
            <div className="grid content-start gap-4">
              <TapTable hall={hall} shape={shape} />
              <Clips shape={shape} from="showroom-open" to={hall} />
              {index > 0 && (
                <Clips shape={shape} from={halls[index - 1]} to={hall} />
              )}
              <p className="text-sm text-muted">
                Environment map:{" "}
                <a className="underline" href={renderUrls.env(hall)}>
                  {hall}.hdr
                </a>{" "}
                ({sizeLabel(media.env[hall as keyof typeof media.env] ?? 0)})
              </p>
            </div>
          </div>
        </Section>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-5 border-t border-line pt-8">
      <h2 className="font-display text-2xl font-semibold text-forest">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Figure({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return (
    <figure className="grid gap-2">
      {children}
      <figcaption className="text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}

function stillCaption(view: View, shape: Shape) {
  const sizes = media.stills[view as keyof typeof media.stills]?.[shape];
  if (!sizes) return `${view}: not rendered`;
  return `${view}: AVIF ${sizeLabel(sizes.avif)}, WebP ${sizeLabel(sizes.webp)}`;
}

function Still({
  view,
  shape,
  children,
}: {
  view: string;
  shape: Shape;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg bg-ink",
        shape === "landscape"
          ? "aspect-video"
          : "mx-auto aspect-[9/16] w-full max-w-sm",
      )}
    >
      <picture>
        <source
          srcSet={renderUrls.still(view, shape, "avif")}
          type="image/avif"
        />
        <img
          src={renderUrls.still(view, shape, "webp")}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
        />
      </picture>
      {children}
    </div>
  );
}

function Taps({ hall, shape }: { hall: string; shape: Shape }) {
  return (
    <svg
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      {productTapsFor(hall, shape).map((tap) => (
        <polygon
          key={tap.slug}
          points={tap.polygon.map(([x, y]) => `${x},${y}`).join(" ")}
          className="fill-danger/15 stroke-danger"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function TapTable({ hall, shape }: { hall: string; shape: Shape }) {
  const screen = SCREEN[shape];
  const taps = productTapsFor(hall, shape);
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-line">
          <th className="py-1">Showcased product</th>
          <th className="py-1">Size at {screen.width} px</th>
          <th className="py-1">Not hidden</th>
        </tr>
      </thead>
      <tbody>
        {taps.map((tap) => {
          const [x0, y0, x1, y1] = tap.box;
          const width = Math.round((x1 - x0) * screen.width);
          const height = Math.round((y1 - y0) * screen.height);
          return (
            <tr key={tap.slug} className="border-b border-line">
              <td className="py-1">{tap.slug}</td>
              <td className={cn("py-1", height < 20 && "text-warning")}>
                {width} x {height}
              </td>
              <td className="py-1">{Math.round(tap.visible * 100)}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The open showroom with each hall's area; hovering one lights its mask. */
function HallHover({ shape }: { shape: Shape }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const areas = hallAreasFor(shape);
  return (
    <Still view="showroom-open" shape={shape}>
      {HALL_KEYS.map((hall) => (
        <div
          key={hall}
          aria-hidden
          className={cn(
            "absolute inset-0 bg-gold mix-blend-screen transition-opacity duration-300",
            hovered === hall ? "opacity-60" : "opacity-0",
          )}
          style={{
            maskImage: `url(${renderUrls.mask(hall, shape)})`,
            maskSize: "100% 100%",
          }}
        />
      ))}
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
      >
        {Object.entries(areas).map(([hall, polygon]) => (
          <polygon
            key={hall}
            points={polygon.map(([x, y]) => `${x},${y}`).join(" ")}
            className="cursor-pointer fill-transparent stroke-paper/50"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            onPointerEnter={() => setHovered(hall)}
            onPointerLeave={() => setHovered(null)}
          >
            <title>{hall}</title>
          </polygon>
        ))}
      </svg>
      {hovered && (
        <p className="absolute top-3 left-3 rounded-full bg-paper/85 px-3 py-1 text-sm font-semibold text-forest backdrop-blur">
          {hovered}
        </p>
      )}
    </Still>
  );
}

/** A move and its reverse, each poster being the still it starts on. */
function Clips({
  shape,
  from,
  to,
}: {
  shape: Shape;
  from: string;
  to: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {[
        [from, to],
        [to, from],
      ].map(([a, b]) => {
        const name = `${a}--${b}`;
        const size = media.clips[name as keyof typeof media.clips]?.[shape];
        return (
          <figure key={name} className="grid gap-1">
            <video
              src={renderUrls.clip(a, b, shape)}
              poster={renderUrls.still(a, shape, "webp")}
              controls
              muted
              playsInline
              preload="none"
              className={cn(
                "w-full rounded-lg bg-ink",
                shape === "landscape"
                  ? "aspect-video"
                  : "mx-auto aspect-[9/16] max-w-56",
              )}
            />
            <figcaption className="text-xs text-muted">
              {name}
              {size
                ? `: ${sizeLabel(size.bytes)}, ${(size.frames / 30).toFixed(1)} s`
                : ""}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
