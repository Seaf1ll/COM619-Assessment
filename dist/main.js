import { getRecipes } from "./recipes.js";
import { getPopularRecipes, photoSrc } from "./api.js";
const categoryLink = (name) => "recipes.html?category=" + encodeURIComponent(name);
function categoryCard(name, image) {
    const link = document.createElement("a");
    link.className = "category-card";
    link.href = categoryLink(name);
    const photo = document.createElement("img");
    photo.src = photoSrc(image);
    photo.alt = "";
    photo.loading = "lazy";
    const label = document.createElement("span");
    label.textContent = name;
    link.append(photo, label);
    return link;
}
const currentPage = location.pathname.split("/").pop() || "index.html";
document.querySelectorAll("header nav a").forEach((link) => {
    if (link.getAttribute("href") === currentPage)
        link.setAttribute("aria-current", "page");
});
// The type of cuisine is a property of the recipe, not a seperate entity. Important for implementing database
function renderCuisines(recipes) {
    const cuisines = new Map();
    for (const recipe of recipes) {
        if (!cuisines.has(recipe.cuisine))
            cuisines.set(recipe.cuisine, recipe.photo);
    }
    for (const selector of ["#popular", "#categories"]) {
        const container = document.querySelector(selector);
        if (!container)
            continue;
        const cards = [...cuisines].map(([name, photo]) => categoryCard(name, photo));
        container.replaceChildren(...cards);
    }
}
//rendering each recipe
function recipeCard(recipe) {
    const card = document.createElement("article");
    card.className = "recipe-card";
    const photo = document.createElement("img");
    photo.src = photoSrc(recipe.photo);
    photo.alt = recipe.name;
    photo.loading = "lazy";
    const body = document.createElement("div");
    body.className = "card-body";
    const label = document.createElement("p");
    label.className = "eyebrow";
    label.textContent = recipe.cuisine;
    const heading = document.createElement("h2");
    const link = document.createElement("a");
    link.href = "recipeDetails.html?id=" + recipe.id;
    link.textContent = recipe.name;
    heading.append(link);
    const meta = document.createElement("div");
    meta.className = "recipe-meta";
    const time = document.createElement("span");
    time.textContent = "◷ " + recipe.minutes + " minutes";
    const likes = document.createElement("span");
    likes.textContent = "♡ " + recipe.likes + " likes";
    meta.append(time, likes);
    body.append(label, heading, meta);
    card.append(photo, body);
    return card;
}
const query = new URLSearchParams(location.search);
getRecipes({
    category: query.get("category") ?? undefined,
    type: query.get("type") ?? undefined,
    name: query.get("name") ?? undefined,
}).then((recipes) => {
    renderCuisines(recipes);
    const grid = document.querySelector("#recipes");
    if (grid)
        grid.replaceChildren(...recipes.map(recipeCard));
});
// Home page: the most popular recipes.
const popularBox = document.querySelector("#popular-recipes");
if (popularBox) {
    getPopularRecipes()
        .then((recipes) => popularBox.replaceChildren(...recipes.map(recipeCard)))
        .catch(() => {
        popularBox.textContent = "Popular recipes could not be loaded.";
    });
}
