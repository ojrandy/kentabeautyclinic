import { describe, expect, it } from "vitest";
import { searchTerm } from "./search";

describe("searchTerm", () => {
  it("keeps names, numbers and phone marks", () => {
    expect(searchTerm("  Ama   Ndoh ")).toBe("Ama Ndoh");
    expect(searchTerm("KBC-000041")).toBe("KBC-000041");
    expect(searchTerm("+237 675 52")).toBe("+237 675 52");
    expect(searchTerm("Hélène N'Dong")).toBe("Hélène N'Dong");
  });

  it("drops what could change a filter or act as a wildcard", () => {
    expect(searchTerm('a"),status.eq.new,(b')).toBe("a status.eq.new b");
    expect(searchTerm("100%_*\\")).toBe("100");
    expect(searchTerm(["x"])).toBe("");
  });
});
