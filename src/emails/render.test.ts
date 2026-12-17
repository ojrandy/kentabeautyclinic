import { describe, expect, it } from "vitest";
import { routing } from "@/i18n/routing";
import { sampleEmails } from "./fixtures";
import { renderEmail } from "./render";

const context = { whatsapp: "+237675527368" };

describe.each(routing.locales)("every email in %s", (locale) => {
  const samples = sampleEmails(locale);

  it("covers every template", () => {
    const templates = new Set(samples.map((sample) => sample.content.template));
    expect([...templates].sort()).toEqual([
      "order-received-clinic",
      "order-received-customer",
      "order-status",
      "payment-account-clinic",
      "payment-confirmed",
      "payment-proof-clinic",
      "payment-rejected",
      "quote-ready",
    ]);
  });

  it.each(samples.map((sample) => [sample.name, sample.content] as const))(
    "%s renders as HTML and plain text with every string translated",
    async (_name, content) => {
      const email = await renderEmail(content, { ...context, locale });
      expect(email.subject.length).toBeGreaterThan(5);
      expect(email.html).toContain(`lang="${locale}"`);
      // Reads the same with images off: there are none.
      expect(email.html).not.toMatch(/<img/i);
      // next-intl prints the key path when a message is missing.
      for (const output of [email.subject, email.html, email.text]) {
        expect(output).not.toMatch(/emails\.|\{[a-z]+\}/);
      }
      const link =
        content.template === "payment-account-clinic"
          ? content.settingsLink
          : content.template.endsWith("-clinic")
            ? content.order.deskLink
            : content.order.orderLink;
      expect(email.html).toContain(link);
      expect(email.text).toContain(link);
      expect(email.text).not.toMatch(/<[a-z]/i);
    },
  );
});

describe("renderEmail", () => {
  const [sample] = sampleEmails("en");

  it("marks a test email in the subject and says who it was for", async () => {
    const email = await renderEmail(sample!.content, {
      ...context,
      locale: "en",
      testFor: "customer@example.com",
    });
    expect(email.subject).toBe("[Test] We have your order KBC-000123");
    expect(email.text).toContain(
      "Test email. On the live shop this goes to customer@example.com.",
    );
  });

  it("writes amounts in the email's language", async () => {
    const [en, fr] = await Promise.all([
      renderEmail(sampleEmails("en")[0]!.content, { ...context, locale: "en" }),
      renderEmail(sampleEmails("fr")[0]!.content, { ...context, locale: "fr" }),
    ]);
    expect(en.text).toContain("33,000 FCFA");
    expect(fr.text).toMatch(/33\s000 FCFA/);
    expect(fr.subject).toBe("Nous avons reçu votre commande KBC-000123");
  });

  it("never shows the clinic's payment number to the customer", async () => {
    const email = await renderEmail(sampleEmails("en")[0]!.content, {
      ...context,
      locale: "en",
    });
    expect(email.text).toContain(
      "The number to send it to is on your order page",
    );
  });
});
