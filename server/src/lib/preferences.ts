export const THEMES = ["light", "dark"] as const;
export const UNITS = ["metric", "imperial"] as const;

export type Theme = (typeof THEMES)[number];
export type Units = (typeof UNITS)[number];

export interface PreferencesUpdate {
  theme?: Theme;
  units?: Units;
}

export type ParseResult =
  | { ok: true; value: PreferencesUpdate }
  | { ok: false; error: string };

// Checks what the browser sent. Only "light"/"dark" and
// "metric"/"imperial" are allowed, and at least one must be there.
export function parsePreferences(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Send theme and/or units" };
  }
  const { theme, units } = body as Record<string, unknown>;
  const value: PreferencesUpdate = {};

  if (theme !== undefined) {
    if (!THEMES.includes(theme as Theme)) {
      return { ok: false, error: 'theme must be "light" or "dark"' };
    }
    value.theme = theme as Theme;
  }

  if (units !== undefined) {
    if (!UNITS.includes(units as Units)) {
      return { ok: false, error: 'units must be "metric" or "imperial"' };
    }
    value.units = units as Units;
  }

  if (value.theme === undefined && value.units === undefined) {
    return { ok: false, error: "Send theme and/or units" };
  }
  return { ok: true, value };
}