/**
 * Lazy-loaded client-side OCR utility using tesseract.js.
 * Processes receipt and UPI payment screenshots strictly inside the browser;
 * images are never uploaded to the SpendWise backend.
 */

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/bmp",
];

export async function scanReceiptImage(file, { onProgress, signal } = {}) {
  if (!file) {
    throw new Error("No image file selected.");
  }

  if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    throw new Error("Please select a valid image file (PNG, JPG, or WEBP).");
  }

  if (signal?.aborted) {
    throw new DOMException("OCR scan cancelled", "AbortError");
  }

  onProgress?.(5);

  // Lazy-load Tesseract only when the user actually scans an image
  const tesseractModule = await import("tesseract.js");
  const Tesseract = tesseractModule.default || tesseractModule;

  if (signal?.aborted) {
    throw new DOMException("OCR scan cancelled", "AbortError");
  }

  const worker = await Tesseract.createWorker("eng", 1, {
    logger: (message) => {
      if (
        message?.status === "recognizing text" &&
        typeof message.progress === "number"
      ) {
        onProgress?.(Math.min(99, Math.max(10, Math.round(message.progress * 100))));
      }
    },
  });

  try {
    if (signal?.aborted) {
      throw new DOMException("OCR scan cancelled", "AbortError");
    }

    const result = await worker.recognize(file);
    onProgress?.(100);

    const rawText = result?.data?.text?.trim() || "";
    const rawConfidence = Number(result?.data?.confidence ?? 0);
    const normalizedConfidence = Number.isFinite(rawConfidence)
      ? Math.max(0, Math.min(1, rawConfidence / 100))
      : 0;

    return {
      text: rawText,
      confidence: Math.round(normalizedConfidence * 100) / 100,
    };
  } finally {
    try {
      await worker.terminate();
    } catch {
      // Ignore worker termination cleanup errors
    }
  }
}
