const recipes = [];
export const API_BASE_URL = "http://localhost:3000/api";
// Replace the return below with an API request when the backend is ready.
//export async function getRecipes(): Promise<Recipe[]> {
//  return recipes;
//}
export async function getRecipes(category) {
    const url = category
        ? `${API_BASE_URL}/recipes?category=${encodeURIComponent(category)}`
        : `${API_BASE_URL}/recipes`;
    const response = await fetch(url);
    if (!response.ok)
        throw new Error("Could not load the Recipes");
    return response.json();
}
