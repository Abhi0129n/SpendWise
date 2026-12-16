import api from "./api";

export async function getTransactions(filters = {}) {
  const params = {};
  const allowedKeys = [
    "search",
    "category_id",
    "type",
    "start_date",
    "end_date",
    "limit",
    "offset",
  ];

  for (const key of allowedKeys) {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== "") {
      params[key] = value;
    }
  }

  const response = await api.get("/api/transactions", { params });
  return response.data;
}

export async function createTransaction(payload) {
  const response = await api.post("/api/transactions", payload);
  return response.data;
}

export async function updateTransaction(id, payload) {
  const response = await api.put(`/api/transactions/${id}`, payload);
  return response.data;
}

export async function deleteTransaction(id) {
  const response = await api.delete(`/api/transactions/${id}`);
  return response.data;
}

export async function getCategories(type) {
  const params = type ? { type } : {};
  const response = await api.get("/api/categories", { params });
  return response.data;
}

export async function createCategory(payload) {
  const response = await api.post("/api/categories", payload);
  return response.data;
}

export async function deleteCategory(id) {
  const response = await api.delete(`/api/categories/${id}`);
  return response.data;
}
