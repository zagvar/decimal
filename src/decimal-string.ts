import Big from "big.js";
import { z } from "zod";

/**
 * A canonical unsigned base-10 decimal string.
 *
 * Examples: "0", "42", "195.75", "0.000001".
 */
export type DecimalString = string;

/**
 * A canonical signed base-10 decimal string.
 *
 * Examples: "-1.25", "0", "195.75".
 * Negative zero is not canonical.
 */
export type SignedDecimalString = string;

const maxDecimalLength = 128;

const canonicalUnsignedDecimalPattern = /^(?:0|[1-9]\d*)(?:\.\d*[1-9])?$/;

const canonicalSignedDecimalPattern =
  /^(?:0|-?(?:(?:[1-9]\d*)(?:\.\d*[1-9])?|0\.\d*[1-9]))$/;

const editableUnsignedDecimalPattern = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

const decimalLiteralPattern = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

export const decimalStringSchema = z
  .string()
  .max(maxDecimalLength)
  .regex(canonicalUnsignedDecimalPattern, {
    message:
      "Expected a canonical unsigned decimal string without exponent notation or trailing zeros.",
  });

export const nonNegativeDecimalStringSchema = decimalStringSchema;

/** Runtime schema for a canonical unsigned decimal greater than zero. */
export const positiveDecimalStringSchema = decimalStringSchema.refine(
  (value) => value !== "0",
  { message: "Expected a positive decimal string." },
);

export const signedDecimalStringSchema = z
  .string()
  .max(maxDecimalLength)
  .regex(canonicalSignedDecimalPattern, {
    message:
      "Expected a canonical decimal string without exponent notation, trailing zeros, or negative zero.",
  });

/** Runtime schema for a canonical decimal less than zero. */
export const negativeDecimalStringSchema = signedDecimalStringSchema.refine(
  (value) => value.startsWith("-"),
  { message: "Expected a negative decimal string." },
);

/**
 * Converts complete unsigned editable input into its canonical representation.
 *
 * Incomplete text such as "1." remains a UI concern and is intentionally
 * rejected here.
 */
export function normalizeDecimalInput(value: string): DecimalString {
  if (!editableUnsignedDecimalPattern.test(value)) {
    throw new RangeError(
      "Expected an unsigned decimal input without exponent notation or leading zeros.",
    );
  }

  const [integer = "0", fraction] = value.split(".");
  const normalizedFraction = fraction?.replace(/0+$/, "");

  return decimalStringSchema.parse(
    normalizedFraction === undefined || normalizedFraction === ""
      ? integer
      : `${integer}.${normalizedFraction}`,
  );
}

/**
 * Converts a JSON-compatible decimal literal into a canonical signed decimal.
 *
 * This accepts source representations such as "2.370" and "1e-6", then
 * removes formatting that is not valid in the public canonical contract.
 */
export function canonicalizeDecimalLiteral(value: string): SignedDecimalString {
  return toSignedDecimalString(parseDecimalLiteral(value));
}

/**
 * Converts a non-negative JSON-compatible decimal literal into a canonical
 * unsigned decimal.
 */
export function canonicalizeUnsignedDecimalLiteral(
  value: string,
): DecimalString {
  return toDecimalString(parseDecimalLiteral(value));
}

export function decimalScale(value: SignedDecimalString): number {
  const parsed = signedDecimalStringSchema.parse(value);
  const decimalPointIndex = parsed.indexOf(".");

  return decimalPointIndex === -1 ? 0 : parsed.length - decimalPointIndex - 1;
}

export function compareDecimals(
  left: SignedDecimalString,
  right: SignedDecimalString,
): -1 | 0 | 1 {
  const comparison = toBig(left).cmp(toBig(right));

  return comparison < 0 ? -1 : comparison > 0 ? 1 : 0;
}

export function addDecimals(
  left: SignedDecimalString,
  right: SignedDecimalString,
): SignedDecimalString {
  return toSignedDecimalString(toBig(left).plus(toBig(right)));
}

export function subtractDecimals(
  left: SignedDecimalString,
  right: SignedDecimalString,
): SignedDecimalString {
  return toSignedDecimalString(toBig(left).minus(toBig(right)));
}

export function multiplyDecimals(
  left: SignedDecimalString,
  right: SignedDecimalString,
): SignedDecimalString {
  return toSignedDecimalString(toBig(left).times(toBig(right)));
}

export function divideDecimals(
  dividend: SignedDecimalString,
  divisor: SignedDecimalString,
  decimalPlaces: number,
): SignedDecimalString {
  assertDecimalPlaces(decimalPlaces);

  const divisorValue = toBig(divisor);

  if (divisorValue.eq(0)) {
    throw new RangeError("Cannot divide by zero.");
  }

  const DivisionBig = Big();
  DivisionBig.DP = decimalPlaces;
  DivisionBig.RM = Big.roundDown;

  return toSignedDecimalString(
    new DivisionBig(signedDecimalStringSchema.parse(dividend)).div(
      new DivisionBig(signedDecimalStringSchema.parse(divisor)),
    ),
  );
}

export function isMultipleOfDecimalIncrement(
  value: SignedDecimalString,
  increment: DecimalString,
): boolean {
  return toBig(value)
    .mod(toBig(positiveDecimalStringSchema.parse(increment)))
    .eq(0);
}

export function roundDecimalForDisplay(
  value: SignedDecimalString,
  decimalPlaces: number,
): SignedDecimalString {
  assertDecimalPlaces(decimalPlaces);

  return toSignedDecimalString(
    toBig(value).round(decimalPlaces, Big.roundHalfUp),
  );
}

export function truncateDecimal(
  value: SignedDecimalString,
  decimalPlaces: number,
): SignedDecimalString {
  assertDecimalPlaces(decimalPlaces);

  return toSignedDecimalString(
    toBig(value).round(decimalPlaces, Big.roundDown),
  );
}

export function toDecimalString(value: Big): DecimalString {
  return decimalStringSchema.parse(normalizeBigOutput(value));
}

export function toSignedDecimalString(value: Big): SignedDecimalString {
  return signedDecimalStringSchema.parse(normalizeBigOutput(value));
}

function assertDecimalPlaces(decimalPlaces: number): void {
  if (!Number.isSafeInteger(decimalPlaces) || decimalPlaces < 0) {
    throw new RangeError("decimalPlaces must be a non-negative safe integer.");
  }
}

function normalizeBigOutput(value: Big): string {
  const result = value.toFixed();

  return result === "-0" ? "0" : result;
}

function toBig(value: SignedDecimalString): Big {
  return new Big(signedDecimalStringSchema.parse(value));
}

function parseDecimalLiteral(value: string): Big {
  if (value.length > maxDecimalLength || !decimalLiteralPattern.test(value)) {
    throw new RangeError(
      `Expected a JSON-compatible decimal literal of at most ${maxDecimalLength} characters without whitespace or leading zeros.`,
    );
  }

  const parsed = new Big(value);

  if (getFixedDecimalLength(parsed) > maxDecimalLength) {
    throw new RangeError(
      `Expected a decimal literal whose canonical representation is at most ${maxDecimalLength} characters.`,
    );
  }

  return parsed;
}

/**
 * Calculates the size of Big.js `toFixed()` output without constructing it.
 *
 * This prevents a compact literal such as `1e1000000000` from allocating an
 * enormous expanded string before the canonical length limit is enforced.
 */
function getFixedDecimalLength(value: Big): number {
  if (value.c[0] === 0) {
    return 1;
  }

  const signLength = value.s < 0 ? 1 : 0;

  if (value.e < 0) {
    return signLength + 2 + (-value.e - 1) + value.c.length;
  }

  const integerLength = value.e + 1;

  if (integerLength >= value.c.length) {
    return signLength + integerLength;
  }

  return signLength + value.c.length + 1;
}
