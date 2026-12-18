// On your laptop the site talks to your own server. On the live site it talks to the hosted one.
const LIVE_API_URL = "https://global-cuisine-api-production.up.railway.app/api";
const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
export const API_BASE_URL = isLocal ? "http://localhost:3000/api" : LIVE_API_URL;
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
async function send(method, path, body) {
    const token = localStorage.getItem("token");
    const headers = {};
    if (body)
        headers["Content-Type"] = "application/json";
    if (token)
        headers["Authorization"] = `Bearer ${token}`;
    const response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Something went wrong");
    }
    return response;
}
export async function setLike(recipeId, liked) {
    const response = await send(liked ? "POST" : "DELETE", `/recipes/${recipeId}/like`);
    return (await response.json());
}
export async function setFavourite(recipeId, favourited) {
    const response = await send(favourited ? "POST" : "DELETE", `/recipes/${recipeId}/favourite`);
    return (await response.json());
}
export async function addComment(recipeId, body) {
    const response = await send("POST", `/recipes/${recipeId}/comments`, {
        body,
    });
    return (await response.json());
}
export async function deleteComment(commentId) {
    await send("DELETE", `/comments/${commentId}`);
}
export async function createRecipe(recipe) {
    const response = await send("POST", "/recipes", recipe);
    return (await response.json());
}
export async function updateRecipe(id, recipe) {
    const response = await send("PUT", `/recipes/${id}`, recipe);
    return (await response.json());
}
// Sends the chosen image file to the server and returns the address it was saved at.
export async function uploadPhoto(file) {
    const token = localStorage.getItem("token");
    const response = await fetch(`${API_BASE_URL}/photos`, {
        method: "POST",
        headers: {
            "Content-Type": file.type,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: file,
    });
    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Could not upload the photo");
    }
    const data = (await response.json());
    return data.url;
}
// Uploaded photos are saved as "/api/photos/12". This puts the server address in
// front, so it works on localhost and on the live site. Old links are left alone.
export function photoSrc(url) {
    if (url.startsWith("/api/"))
        return API_BASE_URL.replace(/\/api$/, "") + url;
    return url;
}
export async function getProfile() {
    return (await send("GET", "/users/me/profile")).json();
}
export async function getMyRecipes() {
    return (await send("GET", "/users/me/recipes")).json();
}
export async function getSavedRecipes() {
    return (await send("GET", "/users/me/favourites")).json();
}
export async function getPopularRecipes() {
    return (await send("GET", "/recipes/popular")).json();
}
export async function updateProfile(displayName, bio, avatarUrl) {
    const response = await send("PUT", "/users/me", {
        displayName,
        bio,
        avatarUrl,
    });
    return (await response.json());
}
export async function deleteRecipe(id) {
    await send("DELETE", `/recipes/${id}`);
}
export function updateStoredUser(changes) {
    const user = getUser();
    if (user)
        localStorage.setItem("user", JSON.stringify({ ...user, ...changes }));
}
export async function getCategoryTiles() {
    const response = await fetch(`${API_BASE_URL}/categories`);
    if (!response.ok)
        throw new Error("Could not load the categories");
    return (await response.json());
}
export async function getCategoryOptions() {
    const response = await fetch(`${API_BASE_URL}/categories/options`);
    if (!response.ok)
        throw new Error("Could not load the category options");
    return (await response.json());
}
export function googleLogin(credential) {
    return postAuth("/auth/google", { credential });
}
