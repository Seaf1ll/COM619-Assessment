import { login, saveSession } from "./api.js";
import { setupGoogleButton } from "./google.js";

const form = document.querySelector<HTMLFormElement>("#login-form")!;
const errorBox = document.querySelector<HTMLElement>("#form-error")!;
const submitButton = form.querySelector<HTMLButtonElement>("button[type='submit']")!;
const googleBox = document.querySelector<HTMLElement>("#google-button");
let busy = false;

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  submitButton.disabled = true;
  submitButton.textContent = "Signing in...";
  errorBox.textContent = "";

  const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
  const password = (form.elements.namedItem("password") as HTMLInputElement).value;

  try {
    saveSession(await login(email, password));
    window.location.href = "index.html";
  } catch (error) {
    errorBox.textContent = error instanceof Error ? error.message : "Could not sign in";
  } finally {
    busy = false;
    submitButton.disabled = false;
    submitButton.textContent = "Sign In";
  }
});

if (googleBox) void setupGoogleButton(googleBox, errorBox, "signin_with");
