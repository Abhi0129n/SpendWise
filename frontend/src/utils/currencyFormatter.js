/**
 * Format numeric amounts in Indian Rupees (INR) using Indian numbering system.
 * Example: 125000 -> "₹1,25,000.00" (or without decimals when specified).
 */
export function formatCurrency(amount, options = {}) {
  const {
    currency = "INR",
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
  } = options;

  const numericValue = Number(amount);
  if (Number.isNaN(numericValue)) {
    return currency === "INR" ? "₹0.00" : `0.00 ${currency}`;
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      minimumFractionDigits,
      maximumFractionDigits,
    }).format(numericValue);
  } catch {
    return `₹${numericValue.toLocaleString("en-IN", {
      minimumFractionDigits,
      maximumFractionDigits,
    })}`;
  }
}

/**
 * Format an amount with an explicit + or - sign before the currency symbol
 * (e.g., "+₹51,000.00" or "-₹52,220.00").
 */
export function formatSignedCurrency(amount, sign = "auto", options = {}) {
  const numericValue = Number(amount);
  const safeVal = Number.isNaN(numericValue) ? 0 : numericValue;
  const resolvedSign =
    sign === "plus" || sign === "income"
      ? "+"
      : sign === "minus" || sign === "expense"
      ? "-"
      : safeVal < 0
      ? "-"
      : safeVal > 0
      ? "+"
      : "";

  const formattedAbs = formatCurrency(Math.abs(safeVal), options);
  return `${resolvedSign}${formattedAbs}`;
}

export function formatCompactCurrency(amount) {
  const numericValue = Number(amount);
  if (Number.isNaN(numericValue)) return "₹0";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(numericValue);
}
