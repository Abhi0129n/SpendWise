/**
 * Shared client-side transaction parser for:
 * - Natural language quick entry
 * - Indian bank & UPI SMS alerts
 * - Voice speech transcripts
 * - Receipt / UPI screenshot OCR text
 *
 * Independent of React components. Never invents amounts when ambiguous.
 */

const KNOWN_MERCHANTS = [
  { pattern: /\bswiggy\b/i, name: "Swiggy", category: "Food & Dining", type: "expense" },
  { pattern: /\bzomato\b/i, name: "Zomato", category: "Food & Dining", type: "expense" },
  { pattern: /\bblinkit\b/i, name: "Blinkit", category: "Food & Dining", type: "expense" },
  { pattern: /\bzepto\b/i, name: "Zepto", category: "Food & Dining", type: "expense" },
  { pattern: /\bbigbasket\b/i, name: "BigBasket", category: "Food & Dining", type: "expense" },
  { pattern: /\binstamart\b/i, name: "Swiggy Instamart", category: "Food & Dining", type: "expense" },
  { pattern: /\bstarbucks\b/i, name: "Starbucks", category: "Food & Dining", type: "expense" },
  { pattern: /\bmcdonald'?s\b/i, name: "McDonald's", category: "Food & Dining", type: "expense" },
  { pattern: /\bdominos|domino's\b/i, name: "Domino's", category: "Food & Dining", type: "expense" },
  { pattern: /\bkfc\b/i, name: "KFC", category: "Food & Dining", type: "expense" },
  { pattern: /\bdmart|d-mart\b/i, name: "DMart", category: "Shopping", type: "expense" },
  { pattern: /\buber\b/i, name: "Uber", category: "Transportation", type: "expense" },
  { pattern: /\bola\b/i, name: "Ola", category: "Transportation", type: "expense" },
  { pattern: /\brapido\b/i, name: "Rapido", category: "Transportation", type: "expense" },
  { pattern: /\birctc\b/i, name: "IRCTC", category: "Transportation", type: "expense" },
  { pattern: /\bmetro\b/i, name: "Metro", category: "Transportation", type: "expense" },
  { pattern: /\bindigo\b/i, name: "IndiGo", category: "Transportation", type: "expense" },
  { pattern: /\bamazon\b/i, name: "Amazon", category: "Shopping", type: "expense" },
  { pattern: /\bflipkart\b/i, name: "Flipkart", category: "Shopping", type: "expense" },
  { pattern: /\bmyntra\b/i, name: "Myntra", category: "Shopping", type: "expense" },
  { pattern: /\bajio\b/i, name: "Ajio", category: "Shopping", type: "expense" },
  { pattern: /\bnykaa\b/i, name: "Nykaa", category: "Shopping", type: "expense" },
  { pattern: /\bnetflix\b/i, name: "Netflix", category: "Entertainment", type: "expense" },
  { pattern: /\bspotify\b/i, name: "Spotify", category: "Entertainment", type: "expense" },
  { pattern: /\bbookmyshow\b/i, name: "BookMyShow", category: "Entertainment", type: "expense" },
  { pattern: /\bhotstar\b/i, name: "Hotstar", category: "Entertainment", type: "expense" },
  { pattern: /\bjio\b/i, name: "Jio", category: "Bills & Utilities", type: "expense" },
  { pattern: /\bairtel\b/i, name: "Airtel", category: "Bills & Utilities", type: "expense" },
  { pattern: /\bbescom\b/i, name: "BESCOM", category: "Bills & Utilities", type: "expense" },
  { pattern: /\btata\s*power\b/i, name: "Tata Power", category: "Bills & Utilities", type: "expense" },
  { pattern: /\bapollo\b/i, name: "Apollo Pharmacy", category: "Health & Medical", type: "expense" },
  { pattern: /\b1mg|tata\s*1mg\b/i, name: "Tata 1mg", category: "Health & Medical", type: "expense" },
  { pattern: /\bpharmeasy\b/i, name: "PharmEasy", category: "Health & Medical", type: "expense" },
  { pattern: /\bcult\.?fit\b/i, name: "Cult.fit", category: "Health & Medical", type: "expense" },
];

const EXPENSE_KEYWORD_CATEGORIES = [
  { pattern: /\b(lunch|dinner|breakfast|snacks?|coffee|tea|tea\s*shop|cafe|restaurant|food|grocer(?:y|ies)|meal|biryani|pizza|burger|bakery|milk|vegetables?|fruits?)\b/i, category: "Food & Dining" },
  { pattern: /\b(uber|ola|cab|taxi|auto|rickshaw|bus|train|flight|petrol|diesel|fuel|parking|toll|metro|commute|travel|trip)\b/i, category: "Transportation" },
  { pattern: /\b(electric(?:ity)?|water\s*bill|gas\s*bill|broadband|wifi|internet|recharge|mobile\s*bill|postpaid|dth|utility|utilities|bill)\b/i, category: "Bills & Utilities" },
  { pattern: /\b(rent|maintenance|house|home\s*repair|plumber|electrician|furniture|society)\b/i, category: "Rent & Housing" },
  { pattern: /\b(shop(?:ping)?|clothes|shoes|shirt|dress|mall|electronics|laptop|phone|gift)\b/i, category: "Shopping" },
  { pattern: /\b(doctor|hospital|clinic|medicine|pharmacy|medical|health|dental|checkup|lab|test|gym)\b/i, category: "Health & Medical" },
  { pattern: /\b(movie|cinema|concert|game|gaming|subscription|ott|party|entertainment)\b/i, category: "Entertainment" },
  { pattern: /\b(course|tuition|school|college|books?|exam|udemy|coursera|education|fees)\b/i, category: "Education" },
];

const INCOME_KEYWORD_CATEGORIES = [
  { pattern: /\b(salary|payroll|stipend|wages?|paycheck)\b/i, category: "Salary" },
  { pattern: /\b(freelance|consulting|client|gig|project\s*fee|invoice)\b/i, category: "Freelance" },
  { pattern: /\b(dividend|interest|mutual\s*fund|stock|sip\s*redeem|investment|returns?)\b/i, category: "Investments" },
  { pattern: /\b(refund|cashback|reimbursement|reversal|returned)\b/i, category: "Refunds" },
];

const INCOME_SIGNAL_REGEX =
  /\b(credited|credit(?:ed)?\s+to|received|earned|salary|payroll|stipend|freelance|income|refund(?:ed)?|cashback|reimbursement|dividend|interest\s+credited|bonus|deposited)\b/i;

const EXPENSE_SIGNAL_REGEX =
  /\b(debited|debit(?:ed)?\s+from|spent|paid|bought|purchased|payment\s+of|sent\s+to|transferred\s+to|withdrawn|charged|billed|order(?:ed)?|upi\s*dr|dr\.?\s*from)\b/i;

const MONTH_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function formatLocalDateISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildValidISODate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const candidate = new Date(y, m - 1, d);
  if (
    candidate.getFullYear() !== y ||
    candidate.getMonth() !== m - 1 ||
    candidate.getDate() !== d
  ) {
    return null;
  }
  return formatLocalDateISO(candidate);
}

/**
 * Extract transaction date as YYYY-MM-DD, falling back to today when omitted.
 */
export function extractTransactionDate(text, referenceDate = new Date()) {
  if (!text) return formatLocalDateISO(referenceDate);

  if (/\byesterday\b/i.test(text)) {
    const prev = new Date(referenceDate);
    prev.setDate(prev.getDate() - 1);
    return formatLocalDateISO(prev);
  }
  if (/\btoday\b/i.test(text)) {
    return formatLocalDateISO(referenceDate);
  }

  // ISO format: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const built = buildValidISODate(isoMatch[1], isoMatch[2], isoMatch[3]);
    if (built) return built;
  }

  // Indian DMY format: DD-MM-YYYY, DD/MM/YYYY, DD-MM-YY, DD/MM/YY
  const dmyMatch = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (dmyMatch) {
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    const built = buildValidISODate(year, dmyMatch[2], dmyMatch[1]);
    if (built) return built;
  }

  // Named month: "17 Dec 2026" or "17 Dec" or "Dec 17, 2026"
  const dMonY = text.match(
    /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[,\s]*(\d{2,4})?\b/i
  );
  if (dMonY) {
    const month = MONTH_MAP[dMonY[2].toLowerCase()];
    let year = dMonY[3] ? Number(dMonY[3]) : referenceDate.getFullYear();
    if (year < 100) year += 2000;
    const built = buildValidISODate(year, month, dMonY[1]);
    if (built) return built;
  }

  const monDY = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?[,\s]*(\d{2,4})?\b/i
  );
  if (monDY) {
    const month = MONTH_MAP[monDY[1].toLowerCase()];
    let year = monDY[3] ? Number(monDY[3]) : referenceDate.getFullYear();
    if (year < 100) year += 2000;
    const built = buildValidISODate(year, month, monDY[2]);
    if (built) return built;
  }

  return formatLocalDateISO(referenceDate);
}

/**
 * Strip non-monetary numeric noise (account numbers, dates, times, UTR/ref IDs)
 * before searching for monetary amounts.
 */
function maskNonMonetaryNumbers(rawText) {
  let masked = rawText;
  // Dates
  masked = masked.replace(/\b20\d{2}[-/]\d{1,2}[-/]\d{1,2}\b/g, " ");
  masked = masked.replace(/\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g, " ");
  // Times like 14:30 or 09:15 AM
  masked = masked.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?\b/gi, " ");
  // Masked account/card numbers: XX1234, *1234, xxxx1234, A/c 123456
  masked = masked.replace(/\b(?:a\/c|acct?|account|card)\s*(?:no\.?|number)?\s*[:#-]?\s*[x*\d-]{3,}/gi, " ");
  masked = masked.replace(/[x*]{2,}\d{2,8}\b/gi, " ");
  // Long reference / UTR / transaction / phone numbers (7+ consecutive digits)
  masked = masked.replace(/\b(?:utr|ref(?:erence)?|txn|txnid|order|id|upi\s*id|rrn)\s*[:#-]?\s*[a-z0-9-]{4,}/gi, " ");
  masked = masked.replace(/\b\d{7,}\b/g, " ");
  return masked;
}

function parseNumericToken(token) {
  if (!token) return null;
  const cleaned = token.replace(/,/g, "").trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0 || num > 100000000) return null;
  return Math.round(num * 100) / 100;
}

/**
 * Extract the most reliable transaction amount from text, or null if missing/ambiguous.
 */
export function extractTransactionAmount(rawText, source = "quick_entry") {
  if (!rawText || typeof rawText !== "string") return { amount: null, ambiguous: false };

  // Keep a masked copy so A/c numbers, dates, and UTR IDs do not confuse extraction
  const text = maskNonMonetaryNumbers(rawText);

  // 1. Receipt / OCR Total priority lines (when OCR text has multiple line items)
  if (source === "ocr") {
    const totalLinePatterns = [
      /(?:grand\s*total|net\s*payable|amount\s*paid|total\s*paid|paid\s*successfully|bill\s*total|total\s*amount|total)\s*[:\-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/gi,
      /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:paid|debited|sent|completed)/gi,
    ];
    for (const regex of totalLinePatterns) {
      const matches = [...text.matchAll(regex)];
      if (matches.length > 0) {
        const last = matches[matches.length - 1];
        const parsed = parseNumericToken(last[1]);
        if (parsed !== null) return { amount: parsed, ambiguous: false };
      }
    }
  }

  // 2. Explicit currency-prefixed amounts: ₹250, Rs. 450, INR 25,000.50
  const currencyRegex =
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\b/gi;
  const currencyMatches = [...text.matchAll(currencyRegex)]
    .map((m) => parseNumericToken(m[1]))
    .filter((v) => v !== null);

  if (currencyMatches.length === 1) {
    return { amount: currencyMatches[0], ambiguous: false };
  }
  if (currencyMatches.length > 1) {
    // Pick the first currency amount when SMS has "debited Rs 450 ... Avl Bal Rs 12000"
    const balStripped = text.replace(
      /\b(?:avl\.?\s*bal(?:ance)?|avail(?:able)?\s*bal(?:ance)?|closing\s*bal(?:ance)?|bal(?:ance)?)\s*[:\-]?\s*(?:rs\.?|inr|₹)?\s*[\d,]+(?:\.\d{1,2})?/gi,
      " "
    );
    const nonBalMatches = [...balStripped.matchAll(currencyRegex)]
      .map((m) => parseNumericToken(m[1]))
      .filter((v) => v !== null);
    if (nonBalMatches.length === 1) {
      return { amount: nonBalMatches[0], ambiguous: false };
    }
    if (nonBalMatches.length > 1 && source === "sms") {
      return { amount: nonBalMatches[0], ambiguous: false };
    }
    if (source === "ocr" && nonBalMatches.length > 0) {
      return { amount: Math.max(...nonBalMatches), ambiguous: false };
    }
    return { amount: null, ambiguous: true };
  }

  // 3. Action-adjacent numbers: "Spent 250", "Salary 50000", "for 850", "500 rupees"
  const contextualPatterns = [
    /\b(?:spent|paid|received|credited|debited|earned|bought|sent|for|of|salary|bonus|refund|amount)\s+(?:of\s+)?([\d,]+(?:\.\d{1,2})?)\b/i,
    /\b([\d,]+(?:\.\d{1,2})?)\s*(?:rupees?|bucks|rs)\b/i,
  ];
  for (const pattern of contextualPatterns) {
    const m = text.match(pattern);
    if (m) {
      const parsed = parseNumericToken(m[1]);
      if (parsed !== null) return { amount: parsed, ambiguous: false };
    }
  }

  // 4. Bare standalone numbers only if unambiguous (exactly one valid number in text)
  const bareNumbers = [...text.matchAll(/\b([\d,]+(?:\.\d{1,2})?)\b/g)]
    .map((m) => parseNumericToken(m[1]))
    .filter((v) => v !== null);

  if (bareNumbers.length === 1) {
    return { amount: bareNumbers[0], ambiguous: false };
  }

  return { amount: null, ambiguous: bareNumbers.length > 1 };
}

function detectMerchant(text) {
  for (const entry of KNOWN_MERCHANTS) {
    if (entry.pattern.test(text)) {
      return entry;
    }
  }

  // Try extracting merchant/recipient from "to <MERCHANT>" or "at <MERCHANT>" or "from <SOURCE>"
  const recipientMatch = text.match(
    /\b(?:to|at|from)\s+([A-Za-z][A-Za-z0-9&'._\-\s]{1,36}?)(?=\s+(?:on|for|via|ref|utr|upi|a\/c|acct|account|as|rs\.?|inr|₹|\d{2}[-/]\d{2}|$)|[.,;\n]|$)/i
  );
  if (recipientMatch) {
    const raw = recipientMatch[1].trim();
    if (
      raw &&
      !/^(your|your\s+account|a\/c|my|my\s+account|account|bank|upi|imps|neft|me|work|home)$/i.test(
        raw
      )
    ) {
      return { name: cleanTitleCase(raw), category: null, type: null };
    }
  }

  return null;
}

function cleanTitleCase(str) {
  const trimmed = str.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";
  // Preserve uppercase brand/merchant tokens like ZOMATO or KFC if short, or tidy mixed case
  if (trimmed === trimmed.toUpperCase() && trimmed.length <= 12) {
    return trimmed;
  }
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function detectTransactionType(text, merchantMatch) {
  const hasIncome = INCOME_SIGNAL_REGEX.test(text);
  const hasExpense = EXPENSE_SIGNAL_REGEX.test(text);

  if (hasIncome && !hasExpense) return "income";
  if (hasExpense && !hasIncome) return "expense";
  if (hasIncome && hasExpense) {
    // e.g. "Refund credited for spent order" -> credited usually wins when explicit
    return /\b(credited|received|salary|refund)\b/i.test(text)
      ? "income"
      : "expense";
  }
  if (merchantMatch?.type) return merchantMatch.type;

  return "expense";
}

function suggestCategory(text, transactionType, merchantMatch) {
  if (transactionType === "income") {
    for (const rule of INCOME_KEYWORD_CATEGORIES) {
      if (rule.pattern.test(text)) return rule.category;
    }
    return "Other Income";
  }

  if (merchantMatch?.category) return merchantMatch.category;

  for (const rule of EXPENSE_KEYWORD_CATEGORIES) {
    if (rule.pattern.test(text)) return rule.category;
  }
  return "Other Expense";
}

function buildDescription(rawText, merchantMatch, transactionType) {
  const text = rawText.replace(/\s+/g, " ").trim();

  // SMS format: prioritize merchant or purpose
  if (/\b(?:debited|credited|a\/c|acct|upi|imps|neft|utr|ref)\b/i.test(text)) {
    if (merchantMatch?.name) {
      return merchantMatch.name;
    }
    if (/\bsalary\b/i.test(text)) {
      return "Salary";
    }
  }

  // Natural language patterns
  const onForMatch = text.match(
    /\b(?:on|for)\s+([A-Za-z0-9&'.,\-\s]{2,60}?)(?=\s+(?:yesterday|today|on\s+\d|at\s+rs|for\s+(?:rs|inr|₹|\d)|with\s+rs|$)|$)/i
  );
  if (onForMatch) {
    let candidate = onForMatch[1]
      .replace(/\b(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d{1,2})?/gi, "")
      .replace(/\b\d+(?:\.\d{1,2})?\b/g, "")
      .trim();
    if (candidate.length >= 2) {
      return cleanTitleCase(candidate);
    }
  }

  if (merchantMatch?.name) {
    return merchantMatch.name;
  }

  if (transactionType === "income") {
    if (/\bsalary\b/i.test(text)) return "Salary";
    if (/\bfreelance\b/i.test(text)) return "Freelance work";
    if (/\brefund\b/i.test(text)) return "Refund";
  }

  // Strip currency, amounts, dates, and filler verbs to produce a clean fallback description
  let stripped = maskNonMonetaryNumbers(text)
    .replace(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?/gi, " ")
    .replace(/\b[\d,]+(?:\.\d{1,2})?\b/g, " ")
    .replace(
      /\b(spent|paid|bought|purchased|received|credited|debited|payment|of|to|from|on|for|as|by|via|rupees?|bucks|yesterday|today|your|my|account|a\/c)\b/gi,
      " "
    )
    .replace(/[.,:;!?]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (stripped.length >= 2) {
    return cleanTitleCase(stripped.slice(0, 80));
  }

  return text.slice(0, 80);
}

/**
 * Parse natural language, Indian bank/UPI SMS, voice transcript, or OCR text.
 *
 * @param {string} rawInput
 * @param {"quick_entry"|"sms"|"voice"|"ocr"} [source="quick_entry"]
 * @returns {{
 *   amount: number | null,
 *   transaction_type: "expense" | "income",
 *   description: string,
 *   merchant: string | null,
 *   date: string,
 *   category: string,
 *   source: string,
 *   confidence: number,
 *   ambiguousAmount: boolean
 * }}
 */
export function parseTransactionInput(rawInput, source = "quick_entry") {
  const text = typeof rawInput === "string" ? rawInput.trim() : "";
  const effectiveSource =
    source === "quick_entry" &&
    /\b(?:a\/c|acct|debited|credited|utr|imps|neft)\b/i.test(text)
      ? "sms"
      : source;

  const { amount, ambiguous } = extractTransactionAmount(text, effectiveSource);
  const merchantMatch = detectMerchant(text);
  const transactionType = detectTransactionType(text, merchantMatch);
  const date = extractTransactionDate(text);
  const category = suggestCategory(text, transactionType, merchantMatch);
  const description = text
    ? buildDescription(text, merchantMatch, transactionType)
    : "";

  let confidence = 0.4;
  if (amount !== null) confidence += 0.25;
  if (merchantMatch) confidence += 0.15;
  if (
    INCOME_SIGNAL_REGEX.test(text) ||
    EXPENSE_SIGNAL_REGEX.test(text)
  ) {
    confidence += 0.1;
  }
  if (category !== "Other Expense" && category !== "Other Income") {
    confidence += 0.05;
  }
  if (ambiguous) confidence = Math.min(confidence, 0.45);
  confidence = Math.round(Math.min(0.98, confidence) * 100) / 100;

  return {
    amount,
    transaction_type: transactionType,
    description,
    merchant: merchantMatch?.name || null,
    date,
    category,
    source: effectiveSource,
    confidence,
    ambiguousAmount: ambiguous,
  };
}
