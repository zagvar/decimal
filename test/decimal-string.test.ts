import Big from "big.js";
import { describe, expect, it } from "vitest";
import {
  addDecimals,
  canonicalizeDecimalLiteral,
  canonicalizeUnsignedDecimalLiteral,
  compareDecimals,
  decimalScale,
  decimalStringSchema,
  divideDecimals,
  isMultipleOfDecimalIncrement,
  multiplyDecimals,
  negativeDecimalStringSchema,
  normalizeDecimalInput,
  positiveDecimalStringSchema,
  roundDecimalForDisplay,
  signedDecimalStringSchema,
  subtractDecimals,
  toDecimalString,
  toSignedDecimalString,
  truncateDecimal,
} from "../src/index.js";

describe("decimal strings", () => {
  it.each(["0", "1", "195.75", "0.000001"])(
    "accepts canonical unsigned decimal %s",
    (value) => {
      expect(decimalStringSchema.parse(value)).toBe(value);
    },
  );

  it.each(["", "+1", "-1", "01", "1.0", "1.20", "1e-6", "1."])(
    "rejects non-canonical unsigned decimal %s",
    (value) => {
      expect(decimalStringSchema.safeParse(value).success).toBe(false);
    },
  );

  it.each(["-1", "-0.5", "0", "195.75"])(
    "accepts canonical signed decimal %s",
    (value) => {
      expect(signedDecimalStringSchema.parse(value)).toBe(value);
    },
  );

  it.each(["-0", "-0.0", "+1", "-01", "-1.20", "-1e-6"])(
    "rejects non-canonical signed decimal %s",
    (value) => {
      expect(signedDecimalStringSchema.safeParse(value).success).toBe(false);
    },
  );

  it("distinguishes positive and negative values", () => {
    expect(positiveDecimalStringSchema.safeParse("0").success).toBe(false);
    expect(positiveDecimalStringSchema.safeParse("0.000001").success).toBe(
      true,
    );
    expect(negativeDecimalStringSchema.safeParse("-0.000001").success).toBe(
      true,
    );
  });

  it.each(["", " ", "abc", "--1"])(
    "returns validation failures for malformed refined input %s",
    (value) => {
      expect(positiveDecimalStringSchema.safeParse(value).success).toBe(false);
      expect(negativeDecimalStringSchema.safeParse(value).success).toBe(false);
    },
  );

  it("normalizes complete editable unsigned input", () => {
    expect(normalizeDecimalInput("1.20")).toBe("1.2");
    expect(normalizeDecimalInput("0.000")).toBe("0");
    expect(() => normalizeDecimalInput("1.")).toThrow();
  });

  it("performs exact signed decimal arithmetic", () => {
    expect(addDecimals("0.1", "0.2")).toBe("0.3");
    expect(subtractDecimals("0.1", "0.2")).toBe("-0.1");
    expect(multiplyDecimals("-0.1", "0.2")).toBe("-0.02");
    expect(divideDecimals("-1", "8", 4)).toBe("-0.125");
  });

  it("compares and checks increments without floating-point loss", () => {
    expect(compareDecimals("-0.1", "0")).toBe(-1);
    expect(compareDecimals("0.3", "0.300000000000000001")).toBe(-1);
    expect(isMultipleOfDecimalIncrement("0.000003", "0.000001")).toBe(true);
    expect(isMultipleOfDecimalIncrement("0.0000031", "0.000001")).toBe(false);
  });

  it("rounds and truncates with explicit policies", () => {
    expect(roundDecimalForDisplay("1.235", 2)).toBe("1.24");
    expect(truncateDecimal("1.239", 2)).toBe("1.23");
    expect(truncateDecimal("-1.239", 2)).toBe("-1.23");
  });

  it("serializes Big values without exponent notation", () => {
    expect(toDecimalString(new Big("0.000000000000000001"))).toBe(
      "0.000000000000000001",
    );
    expect(toSignedDecimalString(new Big("-0.000000000000000001"))).toBe(
      "-0.000000000000000001",
    );
    expect(() => toDecimalString(new Big("-1"))).toThrow();
  });

  it("calculates decimal scale", () => {
    expect(decimalScale("-195.75")).toBe(2);
    expect(decimalScale("0.000001")).toBe(6);
  });

  it("canonicalizes lossless JSON decimal literals", () => {
    expect(canonicalizeDecimalLiteral("2.370")).toBe("2.37");
    expect(canonicalizeDecimalLiteral("1e-6")).toBe("0.000001");
    expect(canonicalizeDecimalLiteral("-0")).toBe("0");
    expect(canonicalizeUnsignedDecimalLiteral("100.00")).toBe("100");

    expect(() => canonicalizeDecimalLiteral("01")).toThrow();
    expect(() => canonicalizeDecimalLiteral(" 1")).toThrow();
    expect(() => canonicalizeUnsignedDecimalLiteral("-0.5")).toThrow();
  });

  it("bounds source literals and their canonical expansion", () => {
    expect(canonicalizeDecimalLiteral("1e127")).toBe(`1${"0".repeat(127)}`);

    expect(canonicalizeDecimalLiteral("1e-126")).toBe(`0.${"0".repeat(125)}1`);

    expect(canonicalizeDecimalLiteral("-1e126")).toBe(`-1${"0".repeat(126)}`);

    expect(() => canonicalizeDecimalLiteral("1e128")).toThrow(RangeError);
    expect(() => canonicalizeDecimalLiteral("1e-127")).toThrow(RangeError);
    expect(() => canonicalizeDecimalLiteral("-1e127")).toThrow(RangeError);

    expect(() => canonicalizeDecimalLiteral(`1.${"0".repeat(127)}`)).toThrow(
      RangeError,
    );

    expect(() => canonicalizeDecimalLiteral("1e1000000000")).toThrow(
      RangeError,
    );

    expect(() => canonicalizeDecimalLiteral("1e-1000000000")).toThrow(
      RangeError,
    );
  });
});
