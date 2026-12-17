// Renders every email in both languages to HTML and plain text, for
// checking by eye and in screenshots. Nothing is sent.
//   npm run emails:preview -- [output folder]   (default .emails-preview)
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { sampleEmails } from "../src/emails/fixtures";
import { renderEmail } from "../src/emails/render";
import { routing } from "../src/i18n/routing";

const out = path.resolve(process.argv[2] ?? ".emails-preview");
await mkdir(out, { recursive: true });

const links: string[] = [];
for (const locale of routing.locales) {
  for (const { name, content } of sampleEmails(locale)) {
    const email = await renderEmail(content, {
      locale,
      whatsapp: "+237675527368",
    });
    const file = `${locale}-${name}`;
    await writeFile(path.join(out, `${file}.html`), email.html);
    await writeFile(
      path.join(out, `${file}.txt`),
      `Subject: ${email.subject}\n\n${email.text}\n`,
    );
    links.push(
      `<li><a href="${file}.html">${file}</a> · <a href="${file}.txt">text</a> — ${email.subject}</li>`,
    );
  }
}
await writeFile(
  path.join(out, "index.html"),
  `<!doctype html><meta charset="utf-8"><title>Emails</title><ul>${links.join("\n")}</ul>`,
);
console.log(`${links.length} emails written to ${out}`);
