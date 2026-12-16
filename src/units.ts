import type { Preferences } from "./preferences.js";

// Suggested units for the add recipe form, depending on the user's setting.
const METRIC_UNITS = ["g", "kg", "ml", "l"];
const IMPERIAL_UNITS = ["oz", "lb", "fl oz", "cup", "pint"];
const SHARED_UNITS = ["tsp", "tbsp", "pinch"];

export function unitOptions(units: Preferences["units"]): string[] {
  const own = units === "imperial" ? IMPERIAL_UNITS : METRIC_UNITS;
  return [...own, ...SHARED_UNITS];
}

// The example shown greyed out in the empty unit box.
export function exampleUnit(units: Preferences["units"]): string {
  return units === "imperial" ? "oz" : "g";
}
