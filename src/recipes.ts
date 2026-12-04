export interface Recipe {
  id: number;
  cuisine: string;
  name: string;
  photo: string;
  minutes: number;
  likes: number;
}

const recipes: Recipe[] = [];

import { API_BASE_URL } from "./api.js";
export { API_BASE_URL };

// Replace the return below with an API request when the backend is ready.
//export async function getRecipes(): Promise<Recipe[]> {
//  return recipes;
//}

export async function getRecipes(
  filter: { category?: string; type?: string; name?: string } = {},
): Promise<Recipe[]> {
  const params = new URLSearchParams();
  if (filter.category) params.set("category", filter.category);
  if (filter.type && filter.name) {
    params.set("type", filter.type);
    params.set("name", filter.name);
  }
  const query = params.toString();
  const response = await fetch(
    `${API_BASE_URL}/recipes${query ? `?${query}` : ""}`,
  );
  if (!response.ok) throw new Error("Could not load the Recipes");
  return response.json();
}
