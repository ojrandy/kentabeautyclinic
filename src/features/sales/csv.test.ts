import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("csvCell", () => {
  it("quotes text and doubles its quotes", () => {
    expect(csvCell("Awa")).toBe('"Awa"');
    expect(csvCell('Body "glow" oil, 50ml')).toBe('"Body ""glow"" oil, 50ml"');
    expect(csvCell("line one\nline two")).toBe('"line one\nline two"');
  });

  it("writes numbers bare and empty values as nothing", () => {
    expect(csvCell(12500)).toBe("12500");
    expect(csvCell(0)).toBe("0");
    expect(csvCell(null)).toBe("");
    expect(() => csvCell(Number.NaN)).toThrow(RangeError);
  });

  it("defuses anything a spreadsheet would run as a formula", () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(
      '"\'=HYPERLINK(""http://x"")"',
    );
    expect(csvCell("+237675527368")).toBe('"\'+237675527368"');
    expect(csvCell("-2+3")).toBe('"\'-2+3"');
    expect(csvCell("@SUM(A1)")).toBe('"\'@SUM(A1)"');
    expect(csvCell("\t=1")).toBe('"\'\t=1"');
    expect(csvCell("\r=1")).toBe('"\'\r=1"');
    expect(csvCell("   =1+1")).toBe('"\'   =1+1"');
  });

  it("leaves ordinary text that only contains those marks alone", () => {
    expect(csvCell("Mary-Jane")).toBe('"Mary-Jane"');
    expect(csvCell("a=b")).toBe('"a=b"');
  });
});

describe("toCsv", () => {
  it("starts with a byte order mark and ends lines in CRLF", () => {
    expect(
      toCsv([
        ["Number", "Total"],
        ["KBC-000001", 6000],
      ]),
    ).toBe('\uFEFF"Number","Total"\r\n"KBC-000001",6000\r\n');
  });
});
