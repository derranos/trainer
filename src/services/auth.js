export function getToken() {
  try { return window.localStorage.getItem("logic_auth_token"); } catch (_) { return null; }
}

export function setToken(token) {
  try { window.localStorage.setItem("logic_auth_token", token); } catch (_) {}
}

export function clearToken() {
  try { window.localStorage.removeItem("logic_auth_token"); } catch (_) {}
  try { window.localStorage.removeItem("logic_user"); } catch (_) {}
}

export function logout() {
  clearToken();
  try { window.dispatchEvent(new Event("logic-auth-change")); } catch (_) {}
}

export function getUser() {
  try {
    const s = window.localStorage.getItem("logic_user");
    const user = s ? JSON.parse(s) : null;
    if (user && user.role !== "admin") {
      clearToken();
      return null;
    }
    return user;
  } catch (_) { return null; }
}

export function setUser(user) {
  try { window.localStorage.setItem("logic_user", JSON.stringify(user)); } catch (_) {}
}

export function clearUser() {
  try { window.localStorage.removeItem("logic_user"); } catch (_) {}
}

export async function login(username, password) {
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || 'Login failed');
  if (payload.token) setToken(payload.token);
  // store brief user info for UI
  if (payload.username || payload.role) setUser({ username: payload.username, role: payload.role });
  return payload;
}

export async function fetchWithAuth(url, options = {}) {
  const headers = options.headers || {};
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetch(url, { ...options, headers });
}
