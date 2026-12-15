const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email) {
  return typeof email === "string" && EMAIL_REGEX.test(email.trim());
}

export function isRequired(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return true;
}

export function isValidPassword(password, minLength = 8) {
  return typeof password === "string" && password.length >= minLength;
}

export function isPositiveAmount(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
}

export function validateBudgetAmount(value) {
  if (!isRequired(value)) return "Budget amount is required.";
  if (!isPositiveAmount(value)) return "Budget amount must be greater than zero.";
  return "";
}

export function validateTransactionAmount(value) {
  if (!isRequired(value)) return "Amount is required.";
  if (!isPositiveAmount(value)) return "Amount must be greater than zero.";
  return "";
}
