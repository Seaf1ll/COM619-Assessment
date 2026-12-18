import { googleLogin, saveSession } from "./api.js";
// This Client ID is public, so it is fine to keep in the code.
const GOOGLE_CLIENT_ID = "877052470757-8kuns58posehavmt8j655g8ggeb3g3cp.apps.googleusercontent.com";
function getGoogle() {
    return window.google;
}
function loadGoogle() {
    return new Promise((resolve, reject) => {
        const existing = getGoogle();
        if (existing) {
            resolve(existing);
            return;
        }
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.onload = () => {
            const loaded = getGoogle();
            if (loaded)
                resolve(loaded);
            else
                reject(new Error("Google sign in is not available"));
        };
        script.onerror = () => reject(new Error("Could not load Google sign in"));
        document.head.appendChild(script);
    });
}
// Shows the "Sign in with Google" button. When a user picks an account, the token
// goes to our API, and the normal session is saved just like a password sign in.
export async function setupGoogleButton(container, errorBox, text) {
    try {
        const google = await loadGoogle();
        google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: async (response) => {
                errorBox.textContent = "";
                try {
                    saveSession(await googleLogin(response.credential));
                    window.location.href = "index.html";
                }
                catch (error) {
                    errorBox.textContent =
                        error instanceof Error ? error.message : "Could not sign in with Google";
                }
            },
        });
        google.accounts.id.renderButton(container, {
            theme: "outline",
            size: "large",
            text,
            width: 320,
        });
    }
    catch (error) {
        errorBox.textContent = error instanceof Error ? error.message : "Google sign in failed";
    }
}
