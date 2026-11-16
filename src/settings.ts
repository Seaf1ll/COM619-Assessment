import { getUser } from "./api.js";
import { applyTheme } from "./theme.js";
import {
  fetchPreferences,
  localPreferences,
  rememberLocally,
  savePreferences,
  type Preferences,
} from "./preferences.js";

const form = document.querySelector<HTMLFormElement>("#settings-form")!;
const statusText = document.querySelector<HTMLElement>("#settings-status")!;
const errorBox = document.querySelector<HTMLElement>("#form-error")!;
const successBox = document.querySelector<HTMLElement>("#form-success")!;
const submitButton = form.querySelector<HTMLButtonElement>(
  "button[type='submit']",
)!;

const themeChoice = form.elements.namedItem("theme") as RadioNodeList;
const unitsChoice = form.elements.namedItem("units") as RadioNodeList;

function showOnForm(prefs: Preferences): void {
  themeChoice.value = prefs.theme;
  unitsChoice.value = prefs.units;
}

function readForm(): Preferences {
  return {
    theme: themeChoice.value === "dark" ? "dark" : "light",
    units: unitsChoice.value === "imperial" ? "imperial" : "metric",
  };
}

const user = getUser();
statusText.textContent = user
  ? `Signed in as ${user.displayName}. Your settings are saved to your account.`
  : "You are not signed in, so your settings are saved on this device only.";

// Show this device's settings straight away...
showOnForm(localPreferences());

// ...then the account's settings once they arrive.
if (user) {
  fetchPreferences().then((prefs) => {
    if (!prefs) return;
    showOnForm(prefs);
    rememberLocally(prefs);
    applyTheme(prefs.theme);
  });
}

// Preview the theme as soon as an option is clicked.
form.addEventListener("change", () => applyTheme(readForm().theme));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.textContent = "";
  successBox.textContent = "";
  submitButton.disabled = true;

  const prefs = readForm();
  applyTheme(prefs.theme);

  try {
    const where = await savePreferences(prefs);
    successBox.textContent =
      where === "account"
        ? "Saved to your account."
        : "Saved on this device.";
  } catch (error) {
    errorBox.textContent =
      error instanceof Error ? error.message : "Could not save your settings";
  } finally {
    submitButton.disabled = false;
  }
});