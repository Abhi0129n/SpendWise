import api, { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from "./api";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(accessToken, user) {
  if (accessToken) {
    localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  }
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  }
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export async function registerUser({ email, password, full_name, currency = "INR" }) {
  const response = await api.post("/api/auth/register", {
    email,
    password,
    full_name,
    currency,
  });
  return response.data;
}

export async function loginUser({ email, password }) {
  const response = await api.post("/api/auth/login", {
    email,
    password,
  });
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await api.get("/api/auth/me");
  return response.data;
}
