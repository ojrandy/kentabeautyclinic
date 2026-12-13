"use client";

import { SlidersHorizontal } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * On phones the extra filters fold behind a button, so the products start on
 * the first screen. From 640 px they are always shown.
 */
export function FiltersDisclosure({
  label,
  startOpen,
  children,
}: {
  label: string;
  startOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-fit items-center gap-2 rounded-control px-2 font-semibold text-leaf sm:hidden"
      >
        <SlidersHorizontal aria-hidden className="size-5" />
        {label}
      </button>
      <div id={id} className={cn("contents", !open && "max-sm:hidden")}>
        {children}
      </div>
    </>
  );
}
