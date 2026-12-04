"use client";

import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils/cn";
import { Spinner } from "./spinner";

export type TabItem = {
  id: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
  loading?: boolean;
};

type TabsProps = {
  /** Names the group for screen readers. */
  label: string;
  items: TabItem[];
  defaultTab?: string;
  /** Pass with `onTabChange` to control the tabs from outside. */
  tab?: string;
  onTabChange?: (id: string) => void;
  className?: string;
};

export function Tabs({
  label,
  items,
  defaultTab,
  tab,
  onTabChange,
  className,
}: TabsProps) {
  const baseId = useId();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const [ownTab, setOwnTab] = useState(defaultTab);
  const enabled = items.filter((item) => !item.disabled);
  const selected =
    enabled.find((item) => item.id === (tab ?? ownTab))?.id ?? enabled[0]?.id;

  function select(id: string) {
    setOwnTab(id);
    onTabChange?.(id);
  }

  function handleKeyDown(event: KeyboardEvent) {
    const index = enabled.findIndex((item) => item.id === selected);
    const last = enabled.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    const item = next === undefined ? undefined : enabled[next];
    if (!item) return;
    event.preventDefault();
    select(item.id);
    buttons.current.get(item.id)?.focus();
  }

  return (
    <div className={cn("min-w-0", className)}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="flex gap-1 overflow-x-auto border-b border-line"
      >
        {items.map((item) => (
          <button
            key={item.id}
            ref={(node) => {
              if (node) buttons.current.set(item.id, node);
              else buttons.current.delete(item.id);
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${item.id}`}
            aria-controls={`${baseId}-panel-${item.id}`}
            aria-selected={item.id === selected}
            aria-busy={item.loading || undefined}
            tabIndex={item.id === selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => select(item.id)}
            className="relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-t-control px-4 py-2.5 font-semibold text-muted after:absolute after:inset-x-3 after:bottom-0 after:h-0.75 after:rounded-full after:bg-leaf after:opacity-0 hover:bg-mint hover:text-leaf-deep focus-visible:-outline-offset-3 active:bg-line disabled:cursor-not-allowed disabled:bg-transparent disabled:font-normal disabled:text-muted disabled:line-through aria-selected:text-leaf-deep aria-selected:after:opacity-100"
          >
            {item.label}
            {item.loading && <Spinner className="size-4" />}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${baseId}-panel-${item.id}`}
          aria-labelledby={`${baseId}-tab-${item.id}`}
          aria-busy={item.loading || undefined}
          hidden={item.id !== selected}
          tabIndex={0}
          className="rounded-control py-5"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
