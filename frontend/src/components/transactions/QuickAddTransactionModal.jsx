import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { extractApiError } from "../../services/api";
import { categorizeTransaction } from "../../services/mlService";
import {
  createTransaction,
  getCategories,
} from "../../services/transactionService";
import { getTodayISO } from "../../utils/dateFormatter";
import { scanReceiptImage } from "../../utils/ocrScanner";
import { parseTransactionInput } from "../../utils/transactionParser";
import { isRequired, validateTransactionAmount } from "../../utils/validators";
import CategoryIcon from "../common/CategoryIcon";
import ErrorMessage from "../common/ErrorMessage";

const CATEGORY_ALIAS_MAP = {
  "food & drink": "food & dining",
  food: "food & dining",
  dining: "food & dining",
  groceries: "food & dining",
  transport: "transportation",
  trips: "transportation",
  travel: "transportation",
  "health & beauty": "health & medical",
  health: "health & medical",
  medical: "health & medical",
  sport: "health & medical",
  home: "rent & housing",
  housing: "rent & housing",
  rent: "rent & housing",
  bills: "bills & utilities",
  utilities: "bills & utilities",
  other: "other expense",
  income: "other income",
};

function findBestMatchingCategory(categories, suggestedName, targetType) {
  if (!Array.isArray(categories) || categories.length === 0 || !suggestedName) {
    return null;
  }
  const normalizedTarget = suggestedName.trim().toLowerCase();
  const aliased = CATEGORY_ALIAS_MAP[normalizedTarget] || normalizedTarget;

  const pool = categories.filter((c) => !targetType || c.type === targetType);
  const exact = pool.find(
    (c) =>
      c.name.trim().toLowerCase() === normalizedTarget ||
      c.name.trim().toLowerCase() === aliased
  );
  if (exact) return exact;

  return (
    pool.find((c) => {
      const catLower = c.name.trim().toLowerCase();
      return (
        catLower.includes(normalizedTarget) ||
        normalizedTarget.includes(catLower) ||
        catLower.includes(aliased)
      );
    }) || null
  );
}

export default function QuickAddTransactionModal({
  isOpen,
  onClose,
  initialQuickText = "",
  initialSource = "quick_entry",
}) {
  // Smart Quick-Entry states
  const [quickText, setQuickText] = useState("");
  const [isParsingML, setIsParsingML] = useState(false);
  const [parsedSummary, setParsedSummary] = useState(null);
  const [mlPrediction, setMlPrediction] = useState(null);
  const [mlWarning, setMlWarning] = useState("");
  const [needsCategoryReview, setNeedsCategoryReview] = useState(false);

  // OCR states
  const [ocrImageUrl, setOcrImageUrl] = useState("");
  const [ocrProgress, setOcrProgress] = useState(0);
  const [isScanningOcr, setIsScanningOcr] = useState(false);
  const [ocrWarning, setOcrWarning] = useState("");
  const ocrAbortRef = useRef(null);
  const cameraInputRef = useRef(null);
  const uploadInputRef = useRef(null);

  // Standard Transaction Form states (preserved intact)
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [transactionDate, setTransactionDate] = useState(getTodayISO);
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");

  const [categories, setCategories] = useState([]);
  const categoriesRef = useRef([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const parseRequestSeqRef = useRef(0);
  const handledShareTextRef = useRef("");

  const clearOcrPreview = useCallback(() => {
    if (ocrAbortRef.current) {
      ocrAbortRef.current.abort();
      ocrAbortRef.current = null;
    }
    setOcrImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
    setIsScanningOcr(false);
    setOcrProgress(0);
    setOcrWarning("");
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (uploadInputRef.current) uploadInputRef.current.value = "";
  }, []);

  // Core parser + ML categorizer pipeline
  const runParseAndCategorize = useCallback(
    async (rawInput, source = "quick_entry", availableCategories = null) => {
      const text = String(rawInput || "").trim();
      if (!text) return;

      const reqId = ++parseRequestSeqRef.current;
      const catList = availableCategories || categoriesRef.current;

      // 1. Local parser extraction (never invents ambiguous amounts)
      const parsed = parseTransactionInput(text, source);
      setParsedSummary(parsed);
      setMlWarning("");
      setNeedsCategoryReview(false);
      setMlPrediction(null);

      // 2. Populate form fields immediately from local parse
      let activeType = parsed.transaction_type || "expense";
      setType(activeType);

      if (parsed.amount !== null) {
        setAmount(String(parsed.amount));
        setFieldErrors((p) => ({ ...p, amount: "" }));
      }
      if (parsed.date) {
        setTransactionDate(parsed.date);
        setFieldErrors((p) => ({ ...p, transaction_date: "" }));
      }

      const effectiveDescription = parsed.description || text.slice(0, 100);
      setDescription(effectiveDescription);
      setFieldErrors((p) => ({ ...p, description: "" }));

      if (parsed.ambiguousAmount) {
        setMlWarning(
          "Multiple or unclear amounts detected — please verify the amount field."
        );
      }

      // Apply local category fallback immediately while ML endpoint responds
      const localMatch = findBestMatchingCategory(
        catList,
        parsed.category,
        activeType
      );
      if (localMatch) {
        setCategoryId(String(localMatch.id));
        setFieldErrors((p) => ({ ...p, category_id: "" }));
      }

      // 3. Call existing backend ML categorization endpoint with JWT Bearer auth
      setIsParsingML(true);
      try {
        const mlResult = await categorizeTransaction({
          description: effectiveDescription,
        });

        // Ignore stale responses if the user triggered a newer parse
        if (reqId !== parseRequestSeqRef.current) return;

        setMlPrediction(mlResult);

        const predictedType =
          mlResult?.predicted_type === "income" ||
          mlResult?.predicted_type === "expense"
            ? mlResult.predicted_type
            : activeType;

        setType(predictedType);

        const mlCategoryMatch = findBestMatchingCategory(
          categoriesRef.current,
          mlResult?.predicted_category,
          predictedType
        );

        if (mlCategoryMatch) {
          setCategoryId(String(mlCategoryMatch.id));
          setFieldErrors((p) => ({ ...p, category_id: "" }));
        } else {
          const fallbackForPredictedType = findBestMatchingCategory(
            categoriesRef.current,
            parsed.category,
            predictedType
          );
          if (fallbackForPredictedType) {
            setCategoryId(String(fallbackForPredictedType.id));
          } else {
            setCategoryId("");
          }
        }

        const isLowConfidence =
          Boolean(mlResult?.needs_review) ||
          Number(mlResult?.confidence ?? 0) < 0.6;
        setNeedsCategoryReview(isLowConfidence);
      } catch (err) {
        if (reqId !== parseRequestSeqRef.current) return;
        // Keep locally parsed data and local category suggestion on ML failure
        setNeedsCategoryReview(true);
        setMlWarning(
          `ML categorization unavailable (${extractApiError(
            err,
            "using local suggestion"
          )}). Please verify the category before saving.`
        );
      } finally {
        if (reqId === parseRequestSeqRef.current) {
          setIsParsingML(false);
        }
      }
    },
    []
  );

  // Voice Input hook (Web Speech API, en-IN)
  const {
    isSupported: isVoiceSupported,
    isListening,
    transcript: voiceTranscript,
    error: voiceError,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoiceInput({
    lang: "en-IN",
    onFinalTranscript: (spokenText) => {
      setQuickText(spokenText);
      runParseAndCategorize(spokenText, "voice");
    },
  });

  // Load categories when modal opens & handle shared Android SMS text if supplied
  useEffect(() => {
    if (!isOpen) {
      handledShareTextRef.current = "";
      return;
    }

    let active = true;
    setApiError("");
    setFieldErrors({});
    setTransactionDate(getTodayISO());

    const loadCategories = async () => {
      try {
        const [exp, inc] = await Promise.all([
          getCategories("expense"),
          getCategories("income"),
        ]);
        if (!active) return;
        const combined = [
          ...(Array.isArray(exp) ? exp : []),
          ...(Array.isArray(inc) ? inc : []),
        ];
        categoriesRef.current = combined;
        setCategories(combined);

        if (
          initialQuickText &&
          handledShareTextRef.current !== initialQuickText
        ) {
          handledShareTextRef.current = initialQuickText;
          setQuickText(initialQuickText);
          runParseAndCategorize(initialQuickText, initialSource, combined);
        }
      } catch {
        if (
          active &&
          initialQuickText &&
          handledShareTextRef.current !== initialQuickText
        ) {
          handledShareTextRef.current = initialQuickText;
          setQuickText(initialQuickText);
          runParseAndCategorize(initialQuickText, initialSource, []);
        }
      }
    };

    loadCategories();
    return () => {
      active = false;
    };
  }, [isOpen, initialQuickText, initialSource, runParseAndCategorize]);

  // Clean up voice and OCR workers when modal closes
  useEffect(() => {
    if (!isOpen) {
      stopListening();
      resetTranscript();
      clearOcrPreview();
    }
  }, [isOpen, stopListening, resetTranscript, clearOcrPreview]);

  const handleClose = () => {
    if (isSubmitting) return;
    stopListening();
    clearOcrPreview();
    onClose();
  };

  const handleImageSelected = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    clearOcrPreview();
    const previewUrl = URL.createObjectURL(file);
    setOcrImageUrl(previewUrl);
    setOcrProgress(5);
    setIsScanningOcr(true);
    setOcrWarning("");

    const controller = new AbortController();
    ocrAbortRef.current = controller;

    try {
      const { text, confidence } = await scanReceiptImage(file, {
        onProgress: (pct) => setOcrProgress(pct),
        signal: controller.signal,
      });

      if (!text) {
        setOcrWarning(
          "Could not read clear text from this image. Please enter or edit details manually."
        );
        return;
      }

      setQuickText(text);
      if (confidence < 0.65) {
        setOcrWarning(
          `OCR confidence is low (${Math.round(
            confidence * 100
          )}%). Please carefully verify the extracted amount, date, and category.`
        );
      }

      await runParseAndCategorize(text, "ocr");
    } catch (err) {
      if (err?.name !== "AbortError") {
        setOcrWarning(
          err?.message ||
            "Failed to scan image. You can still type or paste details manually."
        );
      }
    } finally {
      setIsScanningOcr(false);
      ocrAbortRef.current = null;
    }
  };

  if (!isOpen) return null;

  const filteredCategories = categories.filter(
    (c) => !c.type || c.type === type
  );

  const handleTypeChange = (nextType) => {
    setType(nextType);
    setCategoryId("");
    setFieldErrors((prev) => ({ ...prev, category_id: "" }));
  };

  const validate = () => {
    const errors = {};
    const amountErr = validateTransactionAmount(amount);
    if (amountErr) errors.amount = amountErr;
    if (!isRequired(categoryId))
      errors.category_id = "Please choose a category.";
    if (!isRequired(description))
      errors.description = "Description is required.";
    if (!isRequired(transactionDate))
      errors.transaction_date = "Date is required.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await createTransaction({
        category_id: Number(categoryId),
        type,
        amount: Number(amount),
        currency: "INR",
        description: description.trim(),
        notes: notes.trim(),
        transaction_date: transactionDate,
      });

      setQuickText("");
      setParsedSummary(null);
      setMlPrediction(null);
      setMlWarning("");
      setNeedsCategoryReview(false);
      clearOcrPreview();
      setAmount("");
      setCategoryId("");
      setDescription("");
      setNotes("");
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
      onClose();
    } catch (err) {
      setApiError(extractApiError(err, "Unable to save transaction."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-tx-title"
    >
      <div
        className="fixed inset-0"
        onClick={handleClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-sw-fade-up max-h-[92vh] flex flex-col">
        <div className="sw-gradient-header flex items-center justify-between px-5 py-4 text-white">
          <div>
            <h3 id="quick-add-tx-title" className="text-base font-bold">
              Add Transaction
            </h3>
            <p className="text-xs text-white/80">
              Type, paste SMS, speak, or scan a receipt
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="overflow-y-auto p-4 sm:p-5 space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          {/* SMART QUICK-ENTRY BAR */}
          <div className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/6 dark:bg-[#10B981]/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="smart-quick-entry"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Smart Quick-Entry</span>
              </label>
              <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                NL · Bank/UPI SMS · Voice · OCR
              </span>
            </div>

            <div className="relative">
              <textarea
                id="smart-quick-entry"
                rows={2}
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData?.getData("text");
                  if (pasted && pasted.trim()) {
                    setTimeout(() => {
                      runParseAndCategorize(pasted, "quick_entry");
                    }, 0);
                  }
                }}
                placeholder='Try "Spent 250 on Swiggy lunch", "Salary 50000", or paste bank/UPI SMS'
                className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 py-2.5 pl-3 pr-11 text-sm text-[#16253B] dark:text-white placeholder:text-[#64748B]/80 focus:border-[#10B981] focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
              />

              {/* Mic button inside Quick-Entry box */}
              {isVoiceSupported ? (
                <button
                  type="button"
                  onClick={isListening ? stopListening : startListening}
                  aria-label={
                    isListening ? "Stop voice input" : "Start voice input"
                  }
                  title={
                    isListening
                      ? "Listening... tap to stop"
                      : "Speak transaction (en-IN)"
                  }
                  className={`absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg transition-all ${
                    isListening
                      ? "bg-[#E53935] text-white animate-pulse shadow-sm"
                      : "bg-[#F5F7FA] dark:bg-slate-800 text-[#16253B] dark:text-slate-200 hover:bg-[#10B981]/15 hover:text-[#10B981]"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              ) : null}
            </div>

            {/* Voice listening banner / error */}
            {isListening ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#E53935]/10 px-3 py-1.5 text-xs font-semibold text-[#E53935]">
                <span className="flex items-center gap-2 truncate">
                  <span className="h-2 w-2 rounded-full bg-[#E53935] animate-ping" />
                  {voiceTranscript
                    ? `Listening: "${voiceTranscript}"`
                    : "Listening (en-IN)... speak now"}
                </span>
                <button
                  type="button"
                  onClick={stopListening}
                  className="shrink-0 underline"
                >
                  Stop
                </button>
              </div>
            ) : null}

            {voiceError ? (
              <p className="text-xs text-[#E53935] font-medium">{voiceError}</p>
            ) : null}

            {/* Action bar: Camera OCR, Upload OCR, Parse & Predict */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageSelected}
                  className="hidden"
                />
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelected}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={isScanningOcr}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#16253B] dark:text-slate-200 hover:border-[#10B981] active:scale-95 disabled:opacity-50 transition-all"
                  title="Take photo of receipt or bill"
                >
                  <Camera className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Camera</span>
                </button>

                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  disabled={isScanningOcr}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#16253B] dark:text-slate-200 hover:border-[#10B981] active:scale-95 disabled:opacity-50 transition-all"
                  title="Upload receipt or UPI screenshot"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Scan Screenshot</span>
                </button>
              </div>

              <button
                type="button"
                disabled={!quickText.trim() || isParsingML}
                onClick={() => runParseAndCategorize(quickText, "quick_entry")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] dark:bg-[#10B981] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:opacity-90 active:scale-95 disabled:opacity-45 transition-all"
              >
                {isParsingML ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Parse &amp; Predict</span>
                  </>
                )}
              </button>
            </div>

            {/* OCR Image Preview & Progress */}
            {ocrImageUrl ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={ocrImageUrl}
                      alt="Selected receipt preview"
                      className="h-11 w-11 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#16253B] dark:text-white truncate">
                        {isScanningOcr
                          ? `Scanning receipt locally (${ocrProgress}%)...`
                          : "Receipt scanned locally"}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Images stay on your device (client-side OCR)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearOcrPreview}
                    aria-label="Remove scanned image"
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#E53935]/10 hover:text-[#E53935]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {isScanningOcr ? (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#10B981] transition-all duration-200"
                      style={{ width: `${ocrProgress}%` }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {ocrWarning ? (
              <p className="flex items-start gap-1.5 rounded-xl bg-[#F2B51D]/15 px-3 py-2 text-xs font-medium text-[#8a6204] dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#F2B51D]" />
                <span>{ocrWarning}</span>
              </p>
            ) : null}

            {/* Parsed + ML Preview Chip */}
            {parsedSummary || mlPrediction ? (
              <div className="rounded-xl bg-white/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-bold text-[#059669] dark:text-[#34D399]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {mlPrediction
                      ? `ML Predicted: ${mlPrediction.predicted_category} (${Math.round(
                          Number(mlPrediction.confidence ?? 0) * 100
                        )}%)`
                      : `Parsed (${parsedSummary?.source})`}
                  </span>
                  {parsedSummary?.merchant ? (
                    <span className="text-[11px] text-[#64748B]">
                      Merchant: <strong>{parsedSummary.merchant}</strong>
                    </span>
                  ) : null}
                </div>

                {Array.isArray(mlPrediction?.top_3) &&
                mlPrediction.top_3.length > 1 &&
                needsCategoryReview ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-[#64748B]">
                      Top suggestions:
                    </span>
                    {mlPrediction.top_3.map((item) => (
                      <button
                        key={item.category}
                        type="button"
                        onClick={() => {
                          const targetType = item.transaction_type || type;
                          setType(targetType);
                          const match = findBestMatchingCategory(
                            categories,
                            item.category,
                            targetType
                          );
                          if (match) {
                            setCategoryId(String(match.id));
                            setNeedsCategoryReview(false);
                            setFieldErrors((p) => ({ ...p, category_id: "" }));
                          }
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-[#16253B] dark:text-slate-200 hover:border-[#10B981]"
                      >
                        {item.category} ({Math.round(item.confidence * 100)}%)
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {mlWarning ? (
              <p className="flex items-start gap-1.5 rounded-xl bg-[#F2B51D]/15 px-3 py-2 text-xs font-medium text-[#8a6204] dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#F2B51D]" />
                <span>{mlWarning}</span>
              </p>
            ) : null}
          </div>

          <ErrorMessage message={apiError} />

          {/* Income / Expense Toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F7FA] dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => handleTypeChange("expense")}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                type === "expense"
                  ? "bg-[#E53935] text-white shadow-xs"
                  : "text-[#64748B] hover:text-[#16253B] dark:hover:text-white"
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("income")}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                type === "income"
                  ? "bg-[#10B981] text-white shadow-xs"
                  : "text-[#64748B] hover:text-[#16253B] dark:hover:text-white"
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="quick-amount"
                className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
              >
                Amount (₹)
              </label>
              <input
                id="quick-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setFieldErrors((p) => ({ ...p, amount: "" }));
                }}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-base font-bold text-[#16253B] dark:text-white focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
              />
              {fieldErrors.amount ? (
                <p className="mt-1 text-xs text-[#E53935]">{fieldErrors.amount}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="quick-date"
                className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
              >
                Date
              </label>
              <input
                id="quick-date"
                type="date"
                value={transactionDate}
                onChange={(e) => {
                  setTransactionDate(e.target.value);
                  setFieldErrors((p) => ({ ...p, transaction_date: "" }));
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm font-medium text-[#16253B] dark:text-white focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
              />
              {fieldErrors.transaction_date ? (
                <p className="mt-1 text-xs text-[#E53935]">
                  {fieldErrors.transaction_date}
                </p>
              ) : null}
            </div>
          </div>

          {/* Category Section (highlighted when needs_review or low confidence) */}
          <div
            className={`rounded-2xl transition-all ${
              needsCategoryReview
                ? "border-2 border-[#F2B51D] bg-[#F2B51D]/8 p-3"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="quick-category"
                className="block text-xs font-semibold uppercase tracking-wider text-[#64748B]"
              >
                Category
              </label>
              {needsCategoryReview ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9c7006] dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#F2B51D]" />
                  Low confidence — please verify category
                </span>
              ) : null}
            </div>

            {filteredCategories.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-0.5">
                {filteredCategories.map((cat) => {
                  const selected = String(cat.id) === String(categoryId);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoryId(String(cat.id));
                        setNeedsCategoryReview(false);
                        setFieldErrors((p) => ({ ...p, category_id: "" }));
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition-all active:scale-95 ${
                        selected
                          ? "border-[#10B981] bg-[#10B981]/10 ring-2 ring-[#10B981]/25"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-slate-300"
                      }`}
                    >
                      <CategoryIcon name={cat.name} color={cat.color} size="sm" />
                      <span className="w-full truncate text-[11px] font-semibold text-[#16253B] dark:text-slate-200">
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <select
                id="quick-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setNeedsCategoryReview(false);
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              >
                <option value="">No categories loaded</option>
              </select>
            )}
            {fieldErrors.category_id ? (
              <p className="mt-1 text-xs text-[#E53935]">
                {fieldErrors.category_id}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="quick-description"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
            >
              Description
            </label>
            <input
              id="quick-description"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setFieldErrors((p) => ({ ...p, description: "" }));
              }}
              placeholder="e.g., Groceries, Coffee, Salary"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
            />
            {fieldErrors.description ? (
              <p className="mt-1 text-xs text-[#E53935]">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="quick-notes"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
            >
              Notes <span className="font-normal">(optional)</span>
            </label>
            <input
              id="quick-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any extra context"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] py-3 text-sm font-bold text-white shadow-md shadow-[#10B981]/30 hover:bg-[#059669] active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {isSubmitting ? "Saving Transaction..." : "Save Transaction"}
          </button>
        </form>
      </div>
    </div>
  );
}
