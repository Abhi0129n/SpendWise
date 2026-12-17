import api from "./api";

/**
 * Predict category and transaction type using the backend ML classifier.
 * Reuses the centralized Axios instance (VITE_API_URL + JWT Bearer token).
 *
 * @param {{ description: string, transaction_type?: "expense" | "income" | null }} payload
 * @returns {Promise<{
 *   predicted_category: string,
 *   predicted_type: "expense" | "income" | null,
 *   confidence: number,
 *   top_3: Array<{ category: string, transaction_type?: string, confidence: number }>,
 *   needs_review: boolean
 * }>}
 */
export async function categorizeTransaction({ description, transaction_type }) {
  const body = { description: String(description || "").trim() };
  if (transaction_type === "expense" || transaction_type === "income") {
    body.transaction_type = transaction_type;
  }
  const response = await api.post("/api/ml/categorize", body);
  return response.data;
}
