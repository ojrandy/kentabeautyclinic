"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { ClinicPhoto } from "@/config/clinic-photos";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { useMotionOn } from "../motion-store";

export type Panel = {
  key: string;
  title: string;
  text: string;
  alt: string;
  link: string;
  href: string;
  photo: ClinicPhoto;
};

const ADVANCE_MS = 3500;

/**
 * Tall photos side by side, one open at a time. Hovering, focusing or tapping
 * one opens it; until then they open in turn while on screen, and stop for
 * good once the visitor takes over. Below `lg` they are a row to swipe, each
 * photo whole. Every panel is a plain link, so it works without JavaScript.
 */
export function PhotoPanels({ panels }: { panels: Panel[] }) {
  const [open, setOpen] = useState(0);
  const [taken, setTaken] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const motion = useMotionOn();

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(Boolean(entry?.isIntersecting)),
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const advancing = motion && onScreen && !taken;
  useEffect(() => {
    if (!advancing) return;
    const timer = setInterval(
      () => setOpen((index) => (index + 1) % panels.length),
      ADVANCE_MS,
    );
    return () => clearInterval(timer);
  }, [advancing, panels.length]);

  function take(index: number) {
    setTaken(true);
    setOpen(index);
  }

  // A finger has no hover, so on wide touch screens the first tap opens a
  // closed panel and the next follows its link.
  const tapOpened = useRef(false);
  function press(event: PointerEvent, index: number) {
    tapOpened.current =
      event.pointerType !== "mouse" &&
      index !== open &&
      window.matchMedia("(min-width: 64rem)").matches;
  }

  return (
    <ul
      ref={list}
      className="flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-2 sm:scroll-px-6 sm:px-6 lg:h-[min(66svh,38rem)] lg:overflow-visible lg:p-0"
      data-panels
    >
      {panels.map((panel, index) => {
        const active = index === open;
        return (
          <li
            key={panel.key}
            className={cn(
              "group relative aspect-[4/5] w-[78vw] max-w-88 shrink-0 snap-start overflow-hidden rounded-panel bg-forest text-paper shadow-soft lg:aspect-auto lg:h-full lg:w-0 lg:max-w-none lg:min-w-0 lg:shrink lg:basis-0 lg:transition-[flex-grow] lg:duration-[700ms] lg:ease-enter lg:motion-reduce:transition-none",
              active ? "lg:grow-5" : "lg:grow",
            )}
            data-panel={panel.key}
            data-open={active || undefined}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") take(index);
            }}
            onPointerDown={(event) => press(event, index)}
            onFocus={() => {
              // A tap focuses the link before its click, which opens it below.
              if (!tapOpened.current) take(index);
            }}
          >
            {/* The whole photo is the link, named by its heading alone. */}
            <Link
              href={panel.href}
              aria-labelledby={`panel-${panel.key}`}
              className="absolute inset-0 focus-visible:outline-none"
              onClick={(event) => {
                if (!tapOpened.current) return;
                tapOpened.current = false;
                event.preventDefault();
                take(index);
              }}
            >
              {/* As wide as an open panel, so the photo is uncovered, not stretched. */}
              <Image
                src={panel.photo.src}
                alt={panel.alt}
                width={1400}
                height={1400}
                sizes="(min-width: 1024px) 42rem, 78vw"
                className="absolute top-0 left-1/2 h-full w-full max-w-none -translate-x-1/2 object-cover transition-transform duration-focus ease-enter group-hover:scale-104 motion-reduce:transition-none lg:w-[max(100%,42rem)]"
                style={{ objectPosition: panel.photo.position }}
              />
              <div
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-forest via-forest/60 to-transparent"
              />
              {/* The closed panel's name, reading upwards. */}
              <span
                aria-hidden
                className={cn(
                  "absolute bottom-6 left-1/2 hidden -translate-x-1/2 rotate-180 font-display text-xl font-semibold whitespace-nowrap transition-opacity duration-slow [writing-mode:vertical-rl] motion-reduce:transition-none lg:block",
                  active && "opacity-0",
                )}
              >
                {panel.title}
              </span>
              <div
                className={cn(
                  "absolute inset-x-0 bottom-0 grid gap-1 p-5 transition-opacity duration-slow motion-reduce:transition-none lg:w-[26rem] lg:p-7",
                  active ? "lg:opacity-100 lg:delay-200" : "lg:opacity-0",
                )}
              >
                <h3
                  id={`panel-${panel.key}`}
                  className="font-display text-2xl font-semibold lg:text-3xl"
                >
                  {panel.title}
                </h3>
                <p>{panel.text}</p>
                <p
                  aria-hidden
                  className="mt-1 flex items-center gap-2 font-semibold text-lime"
                >
                  {panel.link}
                  <ArrowRight className="size-4" />
                </p>
              </div>
            </Link>
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-panel ring-lime ring-inset group-has-focus-visible:ring-4"
            />
          </li>
        );
      })}
    </ul>
  );
}
