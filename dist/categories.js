import { getCategoryTiles } from "./api.js";
import { photoSrc } from "./api.js";
const container = document.querySelector("#category-groups");
const groups = [
    { type: "cuisine", title: "Cuisines" },
    { type: "meal", title: "Meals" },
    { type: "foodType", title: "Food types" },
    { type: "preference", title: "Preferences" },
];
// A round arrow button that slides the row of cards left or right.
function arrowButton(direction, grid) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `scroll-button scroll-${direction}`;
    button.textContent = direction === "previous" ? "‹" : "›";
    button.setAttribute("aria-label", direction === "previous"
        ? "Show earlier categories"
        : "Show more categories");
    button.addEventListener("click", () => {
        // Move by most of the visible width, so a few cards slide in at a time.
        const step = grid.clientWidth * 0.8;
        grid.scrollBy({
            left: direction === "previous" ? -step : step,
            behavior: "smooth",
        });
    });
    return button;
}
// Puts the cards between a left arrow and a right arrow.
function makeRow(grid) {
    const row = document.createElement("div");
    row.className = "category-row";
    const previous = arrowButton("previous", grid);
    const next = arrowButton("next", grid);
    row.append(previous, grid, next);
    // An arrow only shows when there is more to see in that direction.
    const update = () => {
        previous.hidden = grid.scrollLeft <= 1;
        next.hidden = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1;
    };
    grid.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    requestAnimationFrame(update); // runs once the row is on the page
    return row;
}
async function showCategories() {
    try {
        const tiles = await getCategoryTiles();
        for (const { type, title } of groups) {
            // A group with no recipes yet is left out.
            if (tiles[type].length === 0)
                continue;
            const section = document.createElement("section");
            section.className = "category-section";
            const heading = document.createElement("h2");
            heading.textContent = title;
            const grid = document.createElement("div");
            grid.className = "category-grid";
            for (const tile of tiles[type]) {
                // Clicking a tile opens the recipes page filtered to this category.
                const link = document.createElement("a");
                link.className = "category-card";
                link.href = `recipes.html?type=${type}&name=${encodeURIComponent(tile.name)}`;
                if (tile.photo) {
                    const image = document.createElement("img");
                    image.src = photoSrc(tile.photo);
                    image.alt = "";
                    link.append(image);
                }
                else {
                    const placeholder = document.createElement("div");
                    placeholder.className = "category-photo";
                    placeholder.textContent = tile.name.charAt(0).toUpperCase();
                    link.append(placeholder);
                }
                const name = document.createElement("span");
                name.className = "category-name";
                name.textContent = tile.name;
                link.append(name);
                grid.append(link);
            }
            section.append(heading, makeRow(grid));
            container.append(section);
        }
        if (container.children.length === 0) {
            container.textContent = "No categories yet. Add a recipe to get started.";
        }
    }
    catch {
        container.textContent = "Could not load the categories. Please try again.";
    }
}
showCategories();
