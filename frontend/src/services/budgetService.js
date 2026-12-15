import api from "./api";

export async function getBudgets() {
  const response = await api.get("/api/budgets");
  return response.data;
}

export async function createBudget(payload) {
  const response = await api.post("/api/budgets", payload);
  return response.data;
}
