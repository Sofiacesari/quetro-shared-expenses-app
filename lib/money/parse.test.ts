import { describe, expect, it } from "vitest";
import { parseMoney, parsePercent } from "./parse";

describe("parseMoney (es-AR, the default)", () => {
  it.each([
    ["1.260,50", 126050],
    ["1260,5", 126050],
    ["1260", 126000],
    ["1.260", 126000],
    ["$ 1.260", 126000],
    [",5", 50],
    ["0", 0],
    ["999.999.999,99", 99_999_999_999],
  ])("%s → %i", (input, expected) => {
    expect(parseMoney(input, "ARS")).toBe(expected);
  });

  it.each(["", "abc", "1.26", "1,234,5", "1,505", "12.34.5", "-5", "1,2,3"])("rejects %s", (input) => {
    expect(parseMoney(input, "ARS")).toBeNull();
  });
});

describe("parseMoney (en-US)", () => {
  it("swaps the separators", () => {
    expect(parseMoney("1,260.50", "USD", "en-US")).toBe(126050);
    expect(parseMoney("1.26", "USD", "en-US")).toBe(126);
    expect(parseMoney("1.260", "USD", "en-US")).toBeNull(); // 3 decimals is too many
  });

  it("respects currencies without decimals", () => {
    expect(parseMoney("1.260", "CLP")).toBe(1260);
    expect(parseMoney("1260,5", "CLP")).toBeNull();
  });
});

describe("parsePercent", () => {
  it("reads percentages as basis points", () => {
    expect(parsePercent("33,33")).toBe(3333);
    expect(parsePercent("50%")).toBe(5000);
    expect(parsePercent("33.33", "en-US")).toBe(3333);
    expect(parsePercent("33,333")).toBeNull();
  });
});
