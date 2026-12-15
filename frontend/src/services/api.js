import axios from "axios";

export const TOKEN_STORAGE_KEY = "access_token";
export const USER_STORAGE_KEY = "spendwise_user";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const currentPath = window.location.pathname;

    const isAuthAttempt =
      requestUrl.includes("/api/auth/login") ||
      requestUrl.includes("/api/auth/register");
    const isOnAuthPage =
      currentPath === "/login" || currentPath === "/register";

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      window.dispatchEvent(new Event("spendwise:unauthorized"));

      if (!isOnAuthPage) {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  }
);

export function extractApiError(error, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;

  const detail = error.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (typeof first === "string") return first;
    if (first?.msg) {
      const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : null;
      return field ? `${field}: ${first.msg}` : first.msg;
    }
  }

  if (error.code === "ERR_NETWORK" || !error.response) {
    return "Unable to reach the SpendWise server. Please check that the backend is running.";
  }

  return error.message || fallback;
}

export default api;
