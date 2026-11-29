/**
 * Shareholder percentage helpers.
 *
 * Kept pure and UI-free so the onboarding form and unit tests share the same
 * parsing, rounding and auto-fill rules.
 */

/** Parse a percentage input. Returns null for blank, invalid or out-of-range values. */
export function parseSharePercent(value: string | null | undefined): number | null {
  const text = String(value ?? "")
    .trim()
    .replace(/%/g, "")
    .replace(/,/g, "");
  if (!text) return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return n;
}

/** Round to two decimals and drop trailing zeros (40 → "40", 33.34 → "33.34"). */
export function formatSharePercent(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

/** Sum of all valid percentages; blank or invalid entries count as zero. */
export function sumSharePercents(values: Array<string | null | undefined>): number {
  return values.reduce((total, value) => total + (parseSharePercent(value) ?? 0), 0);
}

export type PercentAutofill = {
  index: number;
  value: string;
};

/**
 * Suggest a value for the only empty shareholder field.
 *
 * Rules:
 * - every non-empty field must be a valid percentage
 * - exactly one field may be empty
 * - the total of the other fields must be below 100
 * - the remainder must be greater than zero (never auto-fill 0)
 *
 * Returning null means "leave it to the user".
 */
export function autofillRemainingPercent(
  values: Array<string | null | undefined>
): PercentAutofill | null {
  const trimmed = values.map((value) => String(value ?? "").trim());
  const parsed = trimmed.map(parseSharePercent);

  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] && parsed[i] == null) return null;
  }

  const emptyIndexes = trimmed
    .map((value, index) => (value === "" ? index : -1))
    .filter((index) => index >= 0);
  if (emptyIndexes.length !== 1) return null;

  const total = parsed.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  if (total >= 100) return null;

  const remainder = Math.round((100 - total) * 100) / 100;
  if (remainder <= 0) return null;

  return { index: emptyIndexes[0], value: formatSharePercent(remainder) };
}
