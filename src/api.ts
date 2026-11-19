export const API_BASE_URL = "http://localhost:3000/api";

export interface AuthUser {
  id: number;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  theme?: "light" | "dark";
  units?: "metric" | "imperial";
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

async function postAuth(path: string, body: object): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Something went wrong");
  return data;
}

export function login(email: string, password: string) {
  return postAuth("/auth/login", { email, password });
}

export function register(fullName: string, email: string, password: string) {
  return postAuth("/auth/register", { fullName, email, password });
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem("token", session.token);
  localStorage.setItem("user", JSON.stringify(session.user));
  if(session.user.theme) localStorage.setItem("theme", session.user.theme);
  if(session.user.units) localStorage.setItem("units", session.user.units);
}

export async function logout(): Promise<void> {
  const token = localStorage.getItem("token");
  try {
    if (token) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } finally {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
}

export function getUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem("user");
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}
