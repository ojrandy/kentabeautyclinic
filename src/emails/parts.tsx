import type { ReactNode } from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import type { Locale } from "@/i18n/routing";
import { formatPhone } from "@/lib/utils/format";
import { formatXaf } from "@/lib/utils/money";
import type { EmailTranslator } from "./translator";
import { theme } from "./theme";
import type { EmailOrder } from "./types";

const text = {
  margin: "0 0 16px",
  color: theme.ink,
  fontSize: "15px",
  lineHeight: "24px",
} as const;
const small = {
  ...text,
  fontSize: "13px",
  lineHeight: "20px",
  color: theme.muted,
};

/**
 * The frame every email shares. It uses no images, so it reads the same
 * with images off, and keeps to one column for phones.
 */
export function EmailFrame({
  t,
  locale,
  preview,
  heading,
  audience,
  whatsapp,
  testFor,
  children,
}: {
  t: EmailTranslator;
  locale: Locale;
  preview: string;
  heading: ReactNode;
  audience: "customer" | "clinic";
  whatsapp: string;
  testFor?: string | null;
  children: ReactNode;
}) {
  return (
    <Html lang={locale}>
      <Head>
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Preview>{preview}</Preview>
      <Body
        style={{
          margin: 0,
          padding: "24px 12px",
          backgroundColor: theme.paper,
          fontFamily: theme.font,
        }}
      >
        <Container style={{ maxWidth: "560px", margin: "0 auto" }}>
          {testFor && (
            <Section
              style={{
                backgroundColor: theme.warningSoft,
                borderRadius: theme.radius,
                padding: "10px 16px",
                marginBottom: "12px",
              }}
            >
              <Text style={{ ...small, margin: 0, color: theme.warning }}>
                {t("testNotice", { recipient: testFor })}
              </Text>
            </Section>
          )}
          <Section
            style={{
              backgroundColor: theme.white,
              border: `1px solid ${theme.line}`,
              borderTop: `4px solid ${theme.leaf}`,
              borderRadius: theme.radius,
              padding: "28px 24px 8px",
            }}
          >
            <Text
              style={{
                margin: "0 0 4px",
                color: theme.forest,
                fontSize: "17px",
                fontWeight: 700,
                letterSpacing: "0.2px",
              }}
            >
              {t("brand")}
            </Text>
            <Text style={{ ...small, margin: "0 0 24px" }}>{t("place")}</Text>
            <Heading
              as="h1"
              style={{
                margin: "0 0 16px",
                color: theme.forest,
                fontSize: "24px",
                lineHeight: "32px",
                fontWeight: 700,
              }}
            >
              {heading}
            </Heading>
            {children}
          </Section>
          <Section style={{ padding: "16px 8px 0" }}>
            {audience === "customer" && (
              <Text style={small}>
                {t("questions", {
                  // No-break spaces keep the number on one line.
                  phone: formatPhone(whatsapp).replaceAll(" ", "\u00a0"),
                })}
              </Text>
            )}
            <Text style={small}>
              {t(audience === "customer" ? "footerCustomer" : "footerClinic")}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text style={text}>{children}</Text>;
}

/** The main action, with its address written out for clients that drop buttons. */
export function Action({
  t,
  href,
  label,
}: {
  t: EmailTranslator;
  href: string;
  label: string;
}) {
  return (
    <Section style={{ margin: "8px 0 20px" }}>
      <Button
        href={href}
        style={{
          backgroundColor: theme.leaf,
          color: theme.white,
          borderRadius: theme.radius,
          padding: "13px 22px",
          fontSize: "15px",
          fontWeight: 700,
          textDecoration: "none",
        }}
      >
        {label}
      </Button>
      <Text style={{ ...small, margin: "16px 0 0" }}>
        {t("linkFallback")}{" "}
        <Link href={href} style={{ color: theme.leaf, wordBreak: "break-all" }}>
          {href}
        </Link>
      </Text>
    </Section>
  );
}

/** A tinted box for what must not be missed: a warning or a reason. */
export function Callout({
  tone,
  title,
  children,
}: {
  tone: "warning" | "danger" | "mint";
  title?: string;
  children: ReactNode;
}) {
  const colours = {
    warning: [theme.warningSoft, theme.warning],
    danger: [theme.dangerSoft, theme.danger],
    mint: [theme.mint, theme.forest],
  } as const;
  const [background, colour] = colours[tone];
  return (
    <Section
      style={{
        backgroundColor: background,
        borderLeft: `4px solid ${colour}`,
        borderRadius: theme.radius,
        padding: "12px 16px",
        margin: "0 0 20px",
      }}
    >
      {title && (
        <Text
          style={{ ...text, margin: "0 0 4px", fontWeight: 700, color: colour }}
        >
          {title}
        </Text>
      )}
      <Text style={{ ...text, margin: 0 }}>{children}</Text>
    </Section>
  );
}

/** Label and value pairs, one per line so they never squeeze on a phone. */
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Section style={{ margin: "0 0 20px" }}>
      {rows.map(([label, value]) => (
        <Section key={label} style={{ margin: "0 0 10px" }}>
          <Text style={{ ...small, margin: 0 }}>{label}</Text>
          <Text style={{ ...text, margin: 0 }}>
            {typeof value === "string" ? <Lines text={value} /> : value}
          </Text>
        </Section>
      ))}
    </Section>
  );
}

/** Line breaks as <br>, so the plain text version keeps them too. */
function Lines({ text: value }: { text: string }) {
  return value.split("\n").map((line, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {line}
    </span>
  ));
}

/** What was ordered, and the totals as the order page shows them. */
export function OrderSummary({
  t,
  locale,
  order,
}: {
  t: EmailTranslator;
  locale: Locale;
  order: EmailOrder;
}) {
  const money = (amount: number) => formatXaf(amount, locale);
  const cell = { ...text, margin: 0, padding: "6px 0" };
  const total = (label: string, value: string, strong = false) => (
    <Row key={label}>
      <Column style={{ ...cell, fontWeight: strong ? 700 : 400 }}>
        {label}
      </Column>
      <Column
        align="right"
        style={{
          ...cell,
          fontWeight: strong ? 700 : 400,
          whiteSpace: "nowrap",
          verticalAlign: "top",
        }}
      >
        {value}
      </Column>
    </Row>
  );

  return (
    <Section
      style={{
        border: `1px solid ${theme.line}`,
        borderRadius: theme.radius,
        padding: "14px 16px",
        margin: "0 0 20px",
      }}
    >
      <Text
        style={{
          ...small,
          margin: "0 0 6px",
          fontWeight: 700,
          color: theme.forest,
        }}
      >
        {t("orderNumber", { number: order.number })} · {t("items")}
      </Text>
      {order.items.map((item, index) => (
        <Row key={index}>
          <Column style={cell}>
            {t("line", { quantity: item.quantity, name: item.name })}
            {item.size ? (
              <span style={{ color: theme.muted }}> · {item.size}</span>
            ) : (
              <span style={{ color: theme.muted }}> · {t("setSize")}</span>
            )}
          </Column>
          <Column
            align="right"
            style={{ ...cell, whiteSpace: "nowrap", verticalAlign: "top" }}
          >
            {money(item.lineTotalXaf)}
          </Column>
        </Row>
      ))}
      <Hr style={{ borderColor: theme.line, margin: "8px 0" }} />
      {total(t("subtotal"), money(order.subtotalXaf))}
      {total(
        t("delivery", { zone: order.zone }),
        order.deliveryFeeXaf === null
          ? t("toConfirm")
          : money(order.deliveryFeeXaf),
      )}
      {total(
        t("total"),
        order.totalXaf === null ? t("toConfirm") : money(order.totalXaf),
        true,
      )}
      {total(t("payment"), t(`methods.${order.method}`))}
    </Section>
  );
}
