import { login, saveSession } from "./api.js";
const form = document.querySelector("#login-form");
const errorBox = document.querySelector("#form-error");
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.textContent = "";
    const email = form.elements.namedItem("email").value.trim();
    const password = form.elements.namedItem("password").value;
    try {
        saveSession(await login(email, password));
        window.location.href = "index.html";
    }
    catch (error) {
        errorBox.textContent = error instanceof Error ? error.message : "Could not sign in";
    }
});
