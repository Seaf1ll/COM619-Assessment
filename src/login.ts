import { login, saveSession } from "./api.js";

const form = document.querySelector<HTMLFormElement>("#login-form")!;
const errorBox = document.querySelector<HTMLElement>("#form-error")!;

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.textContent = "";

  const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
  const password = (form.elements.namedItem("password") as HTMLInputElement).value;

  try {
    saveSession(await login(email, password));
    window.location.href = "index.html";
  } catch (error) {
    errorBox.textContent = error instanceof Error ? error.message : "Could not sign in";
  }
});