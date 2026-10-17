import { Router } from "express";

// Same shape as the frontend's Recipe interface.
interface Recipe {
  id: number;
  cuisine: string;
  name: string;
  photo: string;
  minutes: number;
  likes: number;
}

// Temporary data. The database replaces this later. the ids are numbers here we can change them later to words if we want.
const recipes: Recipe[] = [
  { id: 1, cuisine: "Italian", name: "Lemon garlic shrimp pasta", photo: "assets/pasta.jpg", minutes: 25, likes: 172 },
  { id: 2, cuisine: "Nigerian", name: "Jollof rice with chicken and plantain", photo: "assets/nigerian.jpg", minutes: 60, likes: 92 },
  { id: 3, cuisine: "Indian", name: "Chickpea curry with naan", photo: "assets/indian.jpg", minutes: 35, likes: 75 },
];

const router = Router();

// GET /api/recipes            -> all recipes
// GET /api/recipes?category=X -> only that cuisine
router.get("/", (req, res) => {
  const category = req.query.category;

  if (typeof category === "string") {
    res.json(recipes.filter((r) => r.cuisine === category));
    return;
  }

  res.json(recipes);
});

export default router;