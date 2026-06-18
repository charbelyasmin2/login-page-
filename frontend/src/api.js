const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Small fetch wrapper that adds the JSON header, the auth token (if present),
// and throws an Error with the server's message on failure.
async function request(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export const api = {
  signup: (payload) => request("/auth/signup", { method: "POST", body: payload }),
  login: (payload) => request("/auth/login", { method: "POST", body: payload }),
  verifyLoginCode: (email, code) =>
    request("/auth/login/verify", { method: "POST", body: { email, code } }),
  me: (token) => request("/auth/me", { token }),
  verify: (verifyToken) => request(`/auth/verify/${verifyToken}`),
  resendVerification: (token) =>
    request("/auth/resend-verification", { method: "POST", token }),
  logoutAll: (token) => request("/auth/logout-all", { method: "POST", token }),
  forgotPassword: (email) =>
    request("/auth/forgot-password", { method: "POST", body: { email } }),
  resetPassword: (token, password) =>
    request("/auth/reset-password", { method: "POST", body: { token, password } }),
};
