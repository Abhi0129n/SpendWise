import api from "./api";

export async function getDashboardSummary(month) {
  const params = month ? { month } : {};
  const response = await api.get("/api/dashboard/summary", { params });
  return response.data;
}
