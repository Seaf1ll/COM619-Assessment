export interface Recipe {
  id: number;
  cuisine: string;
  name: string;
  photo: string;
  minutes: number;
  likes: number;
}

const recipes: Recipe[] = [];

export const API_BASE_URL = "http://localhost:3000/api";

// Replace the return below with an API request when the backend is ready.
//export async function getRecipes(): Promise<Recipe[]> {
//  return recipes;
//}

export async function getRecipes(category?: string): Promise<Recipe[]> {
  const url = category
    ? `${API_BASE_URL}/recipes?category=${encodeURIComponent(category)}`
    : `${API_BASE_URL}/recipes`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load the Recipes");
  return response.json();
}
