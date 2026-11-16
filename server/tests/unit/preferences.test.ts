import { describe, it, expect } from "vitest";
import { parsePreferences } from "../../src/lib/preferences";

describe("parsePreferences", () => {
  it("accepts a valid theme", () => {
    expect(parsePreferences({ theme: "dark" })).toEqual({
      ok: true,
      value: { theme: "dark" },
    });
  });

  it("accepts theme and units together", () => {
    expect(parsePreferences({ theme: "light", units: "imperial" })).toEqual({
      ok: true,
      value: { theme: "light", units: "imperial" },
    });
  });

  it("rejects a theme that doesn't exist", () => {
    expect(parsePreferences({ theme: "purple" }).ok).toBe(false);
  });

  it("rejects units that don't exist", () => {
    expect(parsePreferences({ units: "furlongs" }).ok).toBe(false);
  });

  it("rejects an empty or missing body", () => {
    expect(parsePreferences({}).ok).toBe(false);
    expect(parsePreferences(undefined).ok).toBe(false);
  });
});