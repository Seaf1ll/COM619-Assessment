import { register, saveSession } from "./api.js";

const form = document.querySelector<HTMLFormElement>("#join-form")!;
const errorBox = document.querySelector<HTMLElement>("#form-error")!;

function field(name: string): string {
  return (form.elements.namedItem(name) as HTMLInputElement).value;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.textContent = "";

  const fullName = field("fullName").trim();
  const email = field("email").trim();
  const password = field("password");

  if (password.length < 8) {
    errorBox.textContent = "Password must be at least 8 characters";
    return;
  }
  if (password !== field("confirmPassword")) {
    errorBox.textContent = "Passwords do not match";
    return;
  }

  try {
    saveSession(await register(fullName, email, password));
    window.location.href = "index.html";
  } catch (error) {
    errorBox.textContent = error instanceof Error ? error.message : "Could not create account";
  }
});