import { register, saveSession } from "./api.js";
import { setupGoogleButton } from "./google.js";
const form = document.querySelector("#join-form");
const errorBox = document.querySelector("#form-error");
const submitButton = form.querySelector("button[type='submit']");
const googleBox = document.querySelector("#google-button");
let busy = false;
function field(name) {
    return form.elements.namedItem(name).value;
}
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy)
        return;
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
    busy = true;
    submitButton.disabled = true;
    submitButton.textContent = "Creating account...";
    try {
        saveSession(await register(fullName, email, password));
        window.location.href = "index.html";
    }
    catch (error) {
        errorBox.textContent = error instanceof Error ? error.message : "Could not create account";
    }
    finally {
        busy = false;
        submitButton.disabled = false;
        submitButton.textContent = "Join Free";
    }
});
if (googleBox)
    void setupGoogleButton(googleBox, errorBox, "signup_with");
