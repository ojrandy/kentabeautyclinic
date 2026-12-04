"use client";

import {
  ArrowRight,
  Check,
  Clock,
  PackageOpen,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { RadioCard, RadioCardGroup } from "@/components/ui/radio-card";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { showToast } from "@/components/ui/toast";
import { formatXaf } from "@/lib/utils/money";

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

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 md:grid-cols-[9rem_1fr] md:items-center">
      <p className="text-sm opacity-80">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

const colours = [
  ["lime", "bg-lime"],
  ["leaf", "bg-leaf"],
  ["leaf-deep", "bg-leaf-deep"],
  ["forest", "bg-forest"],
  ["ink", "bg-ink"],
  ["mint", "bg-mint"],
  ["gold", "bg-gold"],
  ["paper", "bg-paper"],
  ["muted", "bg-muted"],
  ["fog", "bg-fog"],
  ["edge", "bg-edge"],
  ["line", "bg-line"],
  ["danger", "bg-danger"],
  ["danger-deep", "bg-danger-deep"],
  ["danger-soft", "bg-danger-soft"],
  ["warning", "bg-warning"],
  ["warning-soft", "bg-warning-soft"],
] as const;

const fieldGrid = "grid gap-6 md:grid-cols-2 lg:grid-cols-3";

function Foundations() {
  return (
    <>
      <Section title="Logo">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid place-items-center rounded-panel border border-line p-8">
            <Logo on="light" className="h-auto w-full max-w-80" />
          </div>
          <div className="grid place-items-center rounded-panel bg-forest p-8">
            <Logo on="dark" className="h-auto w-full max-w-80" />
          </div>
        </div>
      </Section>

      <Section title="Colour">
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
          {colours.map(([name, background]) => (
            <li key={name} className="grid gap-1 text-sm">
              <span
                className={`h-14 rounded-control border border-line ${background}`}
              />
              {name}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type, shape and depth">
        <div className="grid gap-2">
          <p className="font-display text-4xl font-semibold">
            Display, Montserrat Alternates
          </p>
          <p className="text-lg">Body, Montserrat. Éclat, crème, forêt, où.</p>
          <p className="text-muted">Muted supporting text</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="rounded-control bg-white p-6 shadow-soft">
            control radius, soft shadow
          </div>
          <div className="rounded-panel bg-white p-6 shadow-raised">
            panel radius, raised shadow
          </div>
          <div className="rounded-panel bg-white p-6 shadow-overlay">
            panel radius, overlay shadow
          </div>
        </div>
      </Section>
    </>
  );
}

function Buttons() {
  const [saving, setSaving] = useState(false);

  function save() {
    setSaving(true);
    setTimeout(() => setSaving(false), 2000);
  }

  return (
    <Section title="Button and icon button">
      <p className="text-muted">
        Hover, press and Tab through these to see the remaining states.
      </p>
      {(["primary", "secondary", "ghost", "danger"] as const).map((variant) => (
        <Row key={variant} label={variant}>
          <Button variant={variant}>Default</Button>
          <Button variant={variant} disabled>
            Disabled
          </Button>
          <Button variant={variant} loading>
            Loading
          </Button>
          <IconButton
            variant={variant}
            label={`Add, ${variant}`}
            icon={<Plus aria-hidden className="size-5" />}
          />
          <IconButton
            variant={variant}
            label={`Add, ${variant}, disabled`}
            icon={<Plus aria-hidden className="size-5" />}
            disabled
          />
          <IconButton
            variant={variant}
            label={`Add, ${variant}, loading`}
            icon={<Plus aria-hidden className="size-5" />}
            loading
          />
        </Row>
      ))}
      <Row label="sizes">
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
        <Button size="lg">
          Large <ArrowRight aria-hidden className="size-5" />
        </Button>
      </Row>
      <Row label="live">
        <Button loading={saving} onClick={save}>
          Save for two seconds
        </Button>
        <a href="#main" className={buttonVariants({ variant: "secondary" })}>
          Link styled as a button
        </a>
      </Row>
      <div
        data-surface="dark"
        className="grid gap-4 rounded-panel bg-forest p-5 text-paper"
      >
        {(["accent", "ghost"] as const).map((variant) => (
          <Row key={variant} label={`${variant}, on dark`}>
            <Button variant={variant}>Default</Button>
            <Button variant={variant} disabled>
              Disabled
            </Button>
            <Button variant={variant} loading>
              Loading
            </Button>
          </Row>
        ))}
      </div>
    </Section>
  );
}

function Fields() {
  const zones = (
    <>
      <option value="">Choose an option</option>
      <option value="a">First option</option>
      <option value="b">Second option with a much longer name</option>
    </>
  );
  return (
    <>
      <Section title="Input">
        <div className={fieldGrid}>
          <Input label="Default" hint="A hint explains what to enter." />
          <Input label="Optional" optional type="email" />
          <Input label="Filled" defaultValue="Example text" />
          <Input
            label="Error"
            defaultValue="67552"
            inputMode="tel"
            error="Enter all 9 digits, for example 6XX XXX XXX."
            hint="We call this number about delivery."
          />
          <Input label="Disabled" defaultValue="Cannot change" disabled />
          <Input label="Loading" defaultValue="Checking" loading />
        </div>
      </Section>

      <Section title="Select">
        <div className={fieldGrid}>
          <Select label="Default">{zones}</Select>
          <Select label="Optional" optional defaultValue="b">
            {zones}
          </Select>
          <Select label="Error" error="Choose an option to continue.">
            {zones}
          </Select>
          <Select label="Disabled" disabled>
            {zones}
          </Select>
          <Select label="Loading" loading>
            {zones}
          </Select>
        </div>
      </Section>

      <Section title="Textarea">
        <div className={fieldGrid}>
          <Textarea label="Default" hint="Landmarks help us find you." />
          <Textarea label="Error" error="Write at least one sentence." />
          <Textarea label="Disabled" defaultValue="Cannot change" disabled />
          <Textarea label="Loading" defaultValue="Saving this text" loading />
        </div>
      </Section>
    </>
  );
}

function Choices() {
  const locale = useLocale();
  return (
    <>
      <Section title="Checkbox">
        <div className={fieldGrid}>
          <Checkbox label="Default" />
          <Checkbox label="Checked" defaultChecked hint="With a hint." />
          <Checkbox label="Error" error="Tick this box to continue." />
          <Checkbox label="Disabled" disabled />
          <Checkbox label="Disabled, checked" disabled defaultChecked />
          <Checkbox label="Loading" loading defaultChecked />
        </div>
      </Section>

      <Section title="Radio card">
        <div className="grid gap-8 lg:grid-cols-2">
          <RadioCardGroup legend="States" hint="Arrow keys move the choice.">
            <RadioCard
              name="states"
              value="a"
              label="Selected"
              description="A line of supporting text."
              aside={formatXaf(1000, locale)}
              defaultChecked
            />
            <RadioCard name="states" value="b" label="Default" />
            <RadioCard
              name="states"
              value="c"
              label="Disabled"
              description="Say why it is unavailable."
              disabled
            />
            <RadioCard name="states" value="d" label="Loading" loading />
          </RadioCardGroup>
          <RadioCardGroup
            legend="Error"
            error="Choose one of these to continue."
          >
            <RadioCard name="error" value="a" label="First choice" />
            <RadioCard name="error" value="b" label="Second choice" />
          </RadioCardGroup>
        </div>
      </Section>
    </>
  );
}

function Overlays() {
  const [open, setOpen] = useState<
    "dialog" | "locked" | "right" | "bottom" | null
  >(null);
  const close = () => setOpen(null);

  function finishLoading() {
    const id = showToast({ tone: "loading", title: "Saving" });
    setTimeout(() => showToast({ id, tone: "success", title: "Saved" }), 2000);
  }

  function deleteItem() {
    setOpen("locked");
    setTimeout(close, 2000);
  }

  return (
    <>
      <Section title="Dialog and sheet">
        <Row label="open">
          <Button variant="secondary" onClick={() => setOpen("dialog")}>
            Dialog
          </Button>
          <Button variant="secondary" onClick={() => setOpen("right")}>
            Sheet, right
          </Button>
          <Button variant="secondary" onClick={() => setOpen("bottom")}>
            Sheet, bottom
          </Button>
        </Row>
        <Dialog
          open={open === "dialog" || open === "locked"}
          dismissible={open !== "locked"}
          onClose={close}
          title="Delete this item?"
          description="Deleting shows the locked, loading state for two seconds."
          footer={
            <>
              <Button
                variant="secondary"
                disabled={open === "locked"}
                onClick={close}
              >
                Keep it
              </Button>
              <Button
                variant="danger"
                loading={open === "locked"}
                onClick={deleteItem}
              >
                <Trash2 aria-hidden className="size-5" /> Delete
              </Button>
            </>
          }
        />
        <Sheet
          open={open === "right"}
          onClose={close}
          title="Sheet with long content"
          footer={<Button onClick={close}>Done</Button>}
        >
          <div className="grid gap-4">
            <Input label="A field inside the sheet" />
            {Array.from({ length: 14 }, (_, index) => (
              <p key={index}>Scrolling line {index + 1}</p>
            ))}
          </div>
        </Sheet>
        <Sheet
          side="bottom"
          open={open === "bottom"}
          onClose={close}
          title="Bottom sheet"
        >
          <p>Suits filters on a phone.</p>
        </Sheet>
      </Section>

      <Section title="Toast">
        <Row label="tones">
          <Button
            variant="secondary"
            onClick={() => showToast({ title: "Something to know" })}
          >
            Info
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              showToast({
                tone: "success",
                title: "Item removed",
                action: { label: "Undo", onClick: () => {} },
              })
            }
          >
            Success with action
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              showToast({
                tone: "error",
                title: "Could not save",
                description: "Check your connection, then try again.",
              })
            }
          >
            Error
          </Button>
          <Button variant="secondary" onClick={finishLoading}>
            Loading, then success
          </Button>
        </Row>
      </Section>
    </>
  );
}

function DataDisplay() {
  const locale = useLocale();
  const header = (
    <thead>
      <tr>
        <TableHeader>Reference</TableHeader>
        <TableHeader>Status</TableHeader>
        <TableHeader numeric>Quantity</TableHeader>
        <TableHeader numeric>Total</TableHeader>
      </tr>
    </thead>
  );
  const rows = (
    <tbody>
      <TableRow>
        <TableHeader scope="row">Example 1</TableHeader>
        <TableCell>
          <Badge tone="success">Good</Badge>
        </TableCell>
        <TableCell numeric>2</TableCell>
        <TableCell numeric>{formatXaf(20000, locale)}</TableCell>
      </TableRow>
      <TableRow selected>
        <TableHeader scope="row">Example 2, selected</TableHeader>
        <TableCell>
          <Badge tone="warning">Waiting</Badge>
        </TableCell>
        <TableCell numeric>11</TableCell>
        <TableCell numeric>{formatXaf(1000, locale)}</TableCell>
      </TableRow>
    </tbody>
  );

  return (
    <>
      <Section title="Badge">
        <Row label="tones">
          <Badge>Neutral</Badge>
          <Badge tone="brand">Brand</Badge>
          <Badge tone="success">
            <Check aria-hidden /> Success
          </Badge>
          <Badge tone="warning">
            <Clock aria-hidden /> Warning
          </Badge>
          <Badge tone="danger">
            <X aria-hidden /> Danger
          </Badge>
        </Row>
      </Section>

      <Section title="Tabs">
        <Tabs
          label="Example tabs"
          items={[
            { id: "one", label: "First", content: "First panel" },
            { id: "two", label: "Second", content: "Second panel" },
            {
              id: "three",
              label: "Loading",
              loading: true,
              content: (
                <div className="grid gap-3">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-5 w-1/2" />
                </div>
              ),
            },
            { id: "four", label: "Disabled", content: null, disabled: true },
            { id: "five", label: "A longer last tab", content: "Last panel" },
          ]}
        />
      </Section>

      <Section title="Table">
        <div className="grid items-start gap-5 lg:grid-cols-2 [&>*]:min-w-0">
          <Table caption="Default table" showCaption>
            {header}
            {rows}
          </Table>
          <Table caption="Dense table" showCaption dense>
            {header}
            {rows}
          </Table>
          <Table caption="Loading table" showCaption loading>
            {header}
            <tbody>
              {[1, 2].map((row) => (
                <TableRow key={row}>
                  {[1, 2, 3, 4].map((cell) => (
                    <TableCell key={cell}>
                      <Skeleton className="h-5 w-full min-w-12" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </tbody>
          </Table>
        </div>
      </Section>

      <Section title="Skeleton and empty state">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="grid content-start gap-3" aria-busy>
            <Skeleton className="aspect-video rounded-panel" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-5 w-1/3" />
          </div>
          <EmptyState
            icon={<PackageOpen />}
            title="Nothing here yet"
            description="Say what will appear here and how to get started."
            action={<Button>Next step</Button>}
          />
        </div>
      </Section>
    </>
  );
}

export function Specimens() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto grid w-full max-w-7xl gap-12 px-4 pt-10 pb-28 outline-none sm:px-6 lg:px-8 [&>*]:min-w-0"
    >
      <div>
        <h1 className="font-display text-4xl font-semibold text-forest">
          Design system
        </h1>
        <p className="mt-2 text-muted">
          Every primitive and state. This page exists only in development.
        </p>
      </div>
      <Foundations />
      <Buttons />
      <Fields />
      <Choices />
      <Overlays />
      <DataDisplay />
    </main>
  );
}
