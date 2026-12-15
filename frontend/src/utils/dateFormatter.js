const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Format an ISO date ("YYYY-MM-DD") or ISO datetime string cleanly without
 * introducing off-by-one-day shifts from local timezone conversion.
 */
export function formatDate(dateInput) {
  if (!dateInput) return "—";

  if (typeof dateInput === "string") {
    const dateOnlyMatch = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch;
      const monthIndex = Number(month) - 1;
      const monthLabel = MONTH_NAMES[monthIndex] ?? month;
      return `${Number(day)} ${monthLabel} ${year}`;
    }
  }

  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return String(dateInput);

  const day = parsed.getUTCDate();
  const monthLabel = MONTH_NAMES[parsed.getUTCMonth()];
  const year = parsed.getUTCFullYear();
  return `${day} ${monthLabel} ${year}`;
}

/**
 * Extract "YYYY-MM-DD" safely for HTML date inputs without timezone shifts.
 */
export function toISODateInput(dateInput) {
  if (!dateInput) return "";
  if (typeof dateInput === "string") {
    const match = dateInput.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Return current local date in "YYYY-MM-DD" format.
 */
export function getTodayISO() {
  return toISODateInput(new Date());
}

/**
 * Return current month in "YYYY-MM" format.
 */
export function getCurrentMonthISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}
