import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type TableProps = Omit<ComponentProps<"table">, "children"> & {
  /** Names the table. Hidden unless `showCaption` is set. */
  caption: ReactNode;
  showCaption?: boolean;
  /** Tighter rows for the dashboard. */
  dense?: boolean;
  loading?: boolean;
  children: ReactNode;
};

export function Table({
  caption,
  showCaption = false,
  dense = false,
  loading = false,
  className,
  children,
  ...props
}: TableProps) {
  const captionId = useId();
  return (
    // Focusable so a wide table can be scrolled with the keyboard.
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="min-w-0 overflow-x-auto rounded-panel border border-line bg-white"
    >
      <table
        {...props}
        aria-busy={loading || undefined}
        data-dense={dense || undefined}
        className={cn(
          "group/table w-full border-collapse text-left",
          className,
        )}
      >
        <caption
          id={captionId}
          className={
            showCaption ? "px-4 py-3 text-left font-semibold" : "sr-only"
          }
        >
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );
}

const cellStyles =
  "px-4 py-3.5 group-data-dense/table:px-3 group-data-dense/table:py-2 group-data-dense/table:text-sm";

type CellProps = {
  /** Right-aligned with tabular figures, for prices and counts. */
  numeric?: boolean;
};

export function TableHeader({
  numeric,
  className,
  scope = "col",
  ...props
}: ComponentProps<"th"> & CellProps) {
  return (
    <th
      {...props}
      scope={scope}
      className={cn(
        cellStyles,
        scope === "col"
          ? "bg-mint text-sm font-semibold whitespace-nowrap text-forest"
          : "font-semibold",
        numeric && "text-right whitespace-nowrap tabular-nums",
        className,
      )}
    />
  );
}

export function TableRow({
  selected,
  className,
  ...props
}: ComponentProps<"tr"> & { selected?: boolean }) {
  return (
    <tr
      {...props}
      data-selected={selected || undefined}
      className={cn(
        "border-t border-line hover:bg-mint/50 data-selected:bg-mint",
        className,
      )}
    />
  );
}

export function TableCell({
  numeric,
  className,
  ...props
}: ComponentProps<"td"> & CellProps) {
  return (
    <td
      {...props}
      className={cn(
        cellStyles,
        numeric && "text-right whitespace-nowrap tabular-nums",
        className,
      )}
    />
  );
}
