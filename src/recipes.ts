export interface Recipe {
  id: string;
  cuisine: string;
  name: string;
  photo: string;
  minutes: number;
  likes: number;
}

//Generated placeholder data for now. Only exists till the database is implemented.
const recipes: Recipe[] = [
  { id: "chicken", cuisine: "International", name: "Lemony roast chicken with crispy potatoes", photo: "assets/chicken.jpg", minutes: 80, likes: 128 },
  { id: "beans", cuisine: "International", name: "Roasted tomato & butter bean bowls", photo: "assets/beans.jpg", minutes: 35, likes: 96 },
  { id: "crumble", cuisine: "International", name: "Brown butter apple crumble", photo: "assets/crumble.jpg", minutes: 45, likes: 85 },
  { id: "pasta", cuisine: "Italian", name: "Lemon garlic shrimp pasta", photo: "assets/pasta.jpg", minutes: 25, likes: 172 },
  { id: "quinoa", cuisine: "International", name: "Roasted vegetable quinoa bowls", photo: "assets/quinoa.jpg", minutes: 40, likes: 106 },
  { id: "tomato-soup", cuisine: "International", name: "Creamy tomato soup with crusty bread", photo: "assets/tomato-soup.jpg", minutes: 35, likes: 54 },
  { id: "breakfast", cuisine: "International", name: "Morning smoothie bowls with granola", photo: "assets/breakfast.jpg", minutes: 15, likes: 67 },
  { id: "lentil-soup", cuisine: "Indian", name: "Spicy lentil soup with lemon", photo: "assets/lentil-soup.jpg", minutes: 30, likes: 68 },
  { id: "cookies", cuisine: "International", name: "Classic chocolate chip cookies", photo: "assets/cookies.jpg", minutes: 25, likes: 140 },
  { id: "nigerian", cuisine: "Nigerian", name: "Jollof rice with chicken and plantain", photo: "assets/nigerian.jpg", minutes: 60, likes: 92 },
  { id: "indian", cuisine: "Indian", name: "Chickpea curry with naan", photo: "assets/indian.jpg", minutes: 35, likes: 75 }
];

export const API_BASE_URL = "http://localhost:3000/api";

// Replace the return below with an API request when the backend is ready.
export async function getRecipes(): Promise<Recipe[]> {
  return recipes;
}
