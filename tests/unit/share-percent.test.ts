import { describe, expect, it } from "vitest";
import {
  autofillRemainingPercent,
  formatSharePercent,
  parseSharePercent,
  sumSharePercents,
} from "@/lib/share-percent";

describe("parseSharePercent", () => {
  it("accepts whole and decimal values with optional symbols", () => {
    expect(parseSharePercent("60")).toBe(60);
    expect(parseSharePercent("33.34")).toBe(33.34);
    expect(parseSharePercent(" 60% ")).toBe(60);
    expect(parseSharePercent("1,000")).toBe(null);
  });

  it("rejects blank, invalid and out-of-range values", () => {
    expect(parseSharePercent("")).toBe(null);
    expect(parseSharePercent("   ")).toBe(null);
    expect(parseSharePercent("abc")).toBe(null);
    expect(parseSharePercent("-1")).toBe(null);
    expect(parseSharePercent("100.01")).toBe(null);
  });

  it("accepts the boundaries", () => {
    expect(parseSharePercent("0")).toBe(0);
    expect(parseSharePercent("100")).toBe(100);
  });
});

describe("formatSharePercent", () => {
  it("rounds to two decimals and drops trailing zeros", () => {
    expect(formatSharePercent(40)).toBe("40");
    expect(formatSharePercent(33.339999999999996)).toBe("33.34");
    expect(formatSharePercent(0.5)).toBe("0.5");
  });
});

describe("sumSharePercents", () => {
  it("sums valid values and ignores blanks", () => {
    expect(sumSharePercents(["60", ""])).toBe(60);
    expect(sumSharePercents(["33.33", "33.33", "33.34"])).toBe(100);
    expect(sumSharePercents(["60", "abc"])).toBe(60);
  });
});

describe("autofillRemainingPercent", () => {
  it("fills the other shareholder for the common two-person split", () => {
    expect(autofillRemainingPercent(["60", ""])).toEqual({ index: 1, value: "40" });
    expect(autofillRemainingPercent(["", "70"])).toEqual({ index: 0, value: "30" });
  });

  it("fills the only empty field for three or more shareholders", () => {
    expect(autofillRemainingPercent(["50", "30", ""])).toEqual({ index: 2, value: "20" });
    expect(autofillRemainingPercent(["50", "", "20"])).toEqual({ index: 1, value: "30" });
  });

  it("handles decimals without floating-point noise", () => {
    expect(autofillRemainingPercent(["33.33", "33.33", ""])).toEqual({
      index: 2,
      value: "33.34",
    });
  });

  it("does not guess when more than one field is empty", () => {
    expect(autofillRemainingPercent(["60", "", ""])).toBe(null);
    expect(autofillRemainingPercent(["", ""])).toBe(null);
  });

  it("does not fill zero or overflow", () => {
    expect(autofillRemainingPercent(["60", "40", ""])).toBe(null);
    expect(autofillRemainingPercent(["100", ""])).toBe(null);
    expect(autofillRemainingPercent(["110", ""])).toBe(null);
  });

  it("does not fill when a non-empty value is invalid", () => {
    expect(autofillRemainingPercent(["60", "abc"])).toBe(null);
    expect(autofillRemainingPercent(["60", "101"])).toBe(null);
  });

  it("allows a 0% holder to leave 100% for the other field", () => {
    expect(autofillRemainingPercent(["0", ""])).toEqual({ index: 1, value: "100" });
  });
});
