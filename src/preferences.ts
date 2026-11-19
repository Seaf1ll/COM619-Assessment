import { API_BASE_URL } from "./api.js";

export interface Preferences {
  theme: "light" | "dark";
  units: "metric" | "imperial";
}

// What this browser has saved (defaults: light, metric).
export function localPreferences(): Preferences {
  return {
    theme: localStorage.getItem("theme") === "dark" ? "dark" : "light",
    units: localStorage.getItem("units") === "imperial" ? "imperial" : "metric",
  };
}

export function rememberLocally(update: Partial<Preferences>): void {
  if (update.theme) localStorage.setItem("theme", update.theme);
  if (update.units) localStorage.setItem("units", update.units);
}

function authHeader(): Record<string, string> | null {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : null;
}

// The logged-in user's saved settings, or null if not logged in.
export async function fetchPreferences(): Promise<Preferences | null> {
  const auth = authHeader();
  if (!auth) return null;
  const response = await fetch(`${API_BASE_URL}/users/me/preferences`, {
    headers: auth,
  });
  if (!response.ok) return null;
  return response.json();
}

// Always saves on this device; also saves to the account when logged in.
export async function savePreferences(
  update: Partial<Preferences>,
): Promise<"account" | "device"> {
  rememberLocally(update);

  const auth = authHeader();
  if (!auth) return "device";

  const response = await fetch(`${API_BASE_URL}/users/me/preferences`, {
    method: "PUT",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify(update),
  });

  if (response.status === 401) {
    throw new Error(
      "Saved on this device only. Please sign in again to save to your account.",
    );
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? "Could not save to your account");
  }
  return "account";
}