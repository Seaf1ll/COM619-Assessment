export const API_BASE_URL = "http://localhost:3000/api";
async function postAuth(path, body) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok)
        throw new Error(data.error ?? "Something went wrong");
    return data;
}
export function login(email, password) {
    return postAuth("/auth/login", { email, password });
}
export function register(fullName, email, password) {
    return postAuth("/auth/register", { fullName, email, password });
}
export function saveSession(session) {
    localStorage.setItem("token", session.token);
    localStorage.setItem("user", JSON.stringify(session.user));
    if (session.user.theme)
        localStorage.setItem("theme", session.user.theme);
    if (session.user.units)
        localStorage.setItem("units", session.user.units);
}
export async function logout() {
    const token = localStorage.getItem("token");
    try {
        if (token) {
            await fetch(`${API_BASE_URL}/auth/logout`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
            });
        }
    }
    finally {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
    }
}
export function getUser() {
    try {
        const raw = localStorage.getItem("user");
        return raw ? JSON.parse(raw) : null;
    }
    catch {
        return null;
    }
}
export async function getRecipe(id) {
    const token = localStorage.getItem("token");
    const response = await fetch(`${API_BASE_URL}/recipes/${id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (response.status === 404)
        throw new Error("This recipe could not be found.");
    if (!response.ok)
        throw new Error("Could not load the recipe.");
    return response.json();
}
