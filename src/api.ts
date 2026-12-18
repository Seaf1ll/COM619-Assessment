// On your laptop the site talks to your own server. On the live site it talks to the hosted one.
const LIVE_API_URL = "https://global-cuisine-api-production.up.railway.app/api";
const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);

export const API_BASE_URL = isLocal ? "http://localhost:3000/api" : LIVE_API_URL;

export interface AuthUser {
  id: number;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  theme?: "light" | "dark";
  units?: "metric" | "imperial";
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

async function postAuth(path: string, body: object): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Something went wrong");
  return data;
}

export function login(email: string, password: string) {
  return postAuth("/auth/login", { email, password });
}

export function register(fullName: string, email: string, password: string) {
  return postAuth("/auth/register", { fullName, email, password });
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem("token", session.token);
  localStorage.setItem("user", JSON.stringify(session.user));
  if (session.user.theme) localStorage.setItem("theme", session.user.theme);
  if (session.user.units) localStorage.setItem("units", session.user.units);
}

export async function logout(): Promise<void> {
  const token = localStorage.getItem("token");
  try {
    if (token) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } finally {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
}

export function getUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem("user");
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export interface RecipeDetail {
  id: number;
  name: string;
  description: string | null;
  cuisine: string;
  minutes: number;
  isPublic: boolean;
  createdAt: string;
  author: { id: number; displayName: string; avatarUrl: string | null };
  photos: { url: string; isThumbnail: boolean }[];
  ingredients: { name: string; quantity: number | null; unit: string | null }[];
  steps: { stepNumber: number; instruction: string }[];
  categories: { id: number; name: string; type: string }[];
  comments: {
    id: number;
    body: string;
    createdAt: string;
    author: { id: number; displayName: string; avatarUrl: string | null };
  }[];
  likes: number;
  favourites: number;
  viewer: { isOwner: boolean; liked: boolean; favourited: boolean };
}

export async function getRecipe(id: number): Promise<RecipeDetail> {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API_BASE_URL}/recipes/${id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (response.status === 404) throw new Error("This recipe could not be found.");
  if (!response.ok) throw new Error("Could not load the recipe.");
  return response.json();
}

async function send(method: string, path: string, body?: object): Promise<Response> {
  const token = localStorage.getItem("token");
  const headers: Record<string, string> = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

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

export async function setLike(recipeId: number, liked: boolean) {
  const response = await send(liked ? "POST" : "DELETE", `/recipes/${recipeId}/like`);
  return (await response.json()) as { liked: boolean; likes: number };
}

export async function setFavourite(recipeId: number, favourited: boolean) {
  const response = await send(favourited ? "POST" : "DELETE", `/recipes/${recipeId}/favourite`);
  return (await response.json()) as { favourited: boolean };
}

export async function addComment(recipeId: number, body: string) {
  const response = await send("POST", `/recipes/${recipeId}/comments`, {
    body,
  });
  return (await response.json()) as RecipeDetail["comments"][number];
}

export async function deleteComment(commentId: number): Promise<void> {
  await send("DELETE", `/comments/${commentId}`);
}

export interface NewRecipe {
  name: string;
  description: string;
  cuisineId: number;
  categoryIds: number[];
  minutes: number;
  isPublic: boolean;
  ingredients: { name: string; quantity: number | null; unit: string }[];
  steps: string[];
  photoUrl?: string;
}

export async function createRecipe(recipe: NewRecipe): Promise<{ id: number }> {
  const response = await send("POST", "/recipes", recipe);
  return (await response.json()) as { id: number };
}

export async function updateRecipe(id: number, recipe: NewRecipe): Promise<{ id: number }> {
  const response = await send("PUT", `/recipes/${id}`, recipe);
  return (await response.json()) as { id: number };
}

// Sends the chosen image file to the server and returns the address it was saved at.
export async function uploadPhoto(file: File): Promise<string> {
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
  const data = (await response.json()) as { url: string };
  return data.url;
}

// Uploaded photos are saved as "/api/photos/12". This puts the server address in
// front, so it works on localhost and on the live site. Old links are left alone.
export function photoSrc(url: string): string {
  if (url.startsWith("/api/")) return API_BASE_URL.replace(/\/api$/, "") + url;
  return url;
}

export interface RecipeSummary {
  id: number;
  cuisine: string;
  name: string;
  photo: string;
  minutes: number;
  likes: number;
  isPublic?: boolean;
}

export interface Profile {
  id: number;
  displayName: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
  stats: { recipes: number; likes: number; saved: number };
}

export async function getProfile(): Promise<Profile> {
  return (await send("GET", "/users/me/profile")).json();
}

export async function getMyRecipes(): Promise<RecipeSummary[]> {
  return (await send("GET", "/users/me/recipes")).json();
}

export async function getSavedRecipes(): Promise<RecipeSummary[]> {
  return (await send("GET", "/users/me/favourites")).json();
}

export async function getPopularRecipes(): Promise<RecipeSummary[]> {
  return (await send("GET", "/recipes/popular")).json();
}

export async function updateProfile(displayName: string, bio: string, avatarUrl?: string) {
  const response = await send("PUT", "/users/me", {
    displayName,
    bio,
    avatarUrl,
  });
  return (await response.json()) as {
    displayName: string;
    bio: string | null;
    avatarUrl: string | null;
  };
}

export async function deleteRecipe(id: number): Promise<void> {
  await send("DELETE", `/recipes/${id}`);
}

export function updateStoredUser(changes: Partial<AuthUser>): void {
  const user = getUser();
  if (user) localStorage.setItem("user", JSON.stringify({ ...user, ...changes }));
}

// ----- Categories -----

export type CategoryType = "cuisine" | "meal" | "foodType" | "preference";

// For the categories page: only categories that have a public recipe.
export interface CategoryTile {
  name: string;
  photo: string;
}
export type CategoryTiles = Record<CategoryType, CategoryTile[]>;

// For the add recipe form: every category with its id.
export interface CategoryOption {
  id: number;
  name: string;
}
export type CategoryOptions = Record<CategoryType, CategoryOption[]>;

export async function getCategoryTiles(): Promise<CategoryTiles> {
  const response = await fetch(`${API_BASE_URL}/categories`);
  if (!response.ok) throw new Error("Could not load the categories");
  return (await response.json()) as CategoryTiles;
}

export async function getCategoryOptions(): Promise<CategoryOptions> {
  const response = await fetch(`${API_BASE_URL}/categories/options`);
  if (!response.ok) throw new Error("Could not load the category options");
  return (await response.json()) as CategoryOptions;
}

export function googleLogin(credential: string) {
  return postAuth("/auth/google", { credential });
}
