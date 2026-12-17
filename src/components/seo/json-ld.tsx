import type { Graph } from "schema-dts";

/**
 * Structured data for search engines. `<` is escaped so text from the
 * database can never close the script tag.
 */
export function JsonLd({ data }: { data: Graph }) {
  if (data["@graph"].length === 0) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
