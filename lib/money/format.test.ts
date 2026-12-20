import { describe, expect, it } from "vitest";
import { formatMoney, formatMoneyParts, toDecimalString } from "./format";

describe("toDecimalString", () => {
  it("converts minor units exactly", () => {
    expect(toDecimalString(126050, 2)).toBe("1260.50");
    expect(toDecimalString(5, 2)).toBe("0.05");
    expect(toDecimalString(0, 2)).toBe("0.00");
    expect(toDecimalString(-1001, 2)).toBe("-10.01");
    expect(toDecimalString(1260, 0)).toBe("1260");
  });

  it("handles the largest allowed amount without precision loss", () => {
    expect(toDecimalString(99_999_999_999, 2)).toBe("999999999.99");
  });

  it("rejects non-integers", () => {
    expect(() => toDecimalString(10.5, 2)).toThrow();
  });
});

describe("formatMoney (Argentine format by default)", () => {
  it("uses dot thousands and comma decimals", () => {
    expect(formatMoney(126050, "ARS")).toBe("$1.260,50");
  });

  it("hides zero cents by default, like the moodboard", () => {
    expect(formatMoney(126000, "ARS")).toBe("$1.260");
    expect(formatMoney(126000, "ARS", { trimZeroCents: false })).toBe("$1.260,00");
  });

  it("never rounds through floats", () => {
    // 0.1 + 0.2 style values stay exact because we never divide as a float.
    expect(formatMoney(30, "ARS")).toBe("$0,30");
    expect(formatMoney(99_999_999_999, "ARS")).toBe("$999.999.999,99");
  });

  it("supports other locales and currencies", () => {
    expect(formatMoney(126050, "USD", { locale: "en-US" })).toBe("$1,260.50");
    expect(formatMoney(126050, "CLP")).toBe("$126.050");
  });
});

describe("formatMoneyParts", () => {
  it("splits an amount for the hero display with raised cents", () => {
    expect(formatMoneyParts(1268042, "ARS")).toEqual({
      prefix: "$",
      integer: "12.680",
      decimalSeparator: ",",
      fraction: "42",
      suffix: "",
    });
  });
});
