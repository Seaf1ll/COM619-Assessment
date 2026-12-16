import {
  createRecipe,
  getCategoryOptions,
  getRecipe,
  getUser,
  photoSrc,
  updateRecipe,
  uploadPhoto,
  type NewRecipe,
  type RecipeDetail,
} from "./api.js";
// NEW: the saved metric or imperial setting
import {
  fetchPreferences,
  localPreferences,
  rememberLocally,
  type Preferences,
} from "./preferences.js";
import { exampleUnit, unitOptions } from "./units.js";

// Only signed in people can add recipes.
if (!getUser()) {
  window.location.href = "login.html";
}

// addRecipe.html?edit=12 means: change recipe 12 instead of making a new one.
const editParam = Number(
  new URLSearchParams(window.location.search).get("edit"),
);
const editId = Number.isInteger(editParam) && editParam > 0 ? editParam : null;

const form = document.querySelector<HTMLFormElement>("#recipe-form")!;
const ingredientRows = document.querySelector<HTMLElement>("#ingredient-rows")!;
const stepRows = document.querySelector<HTMLElement>("#step-rows")!;
const categoryBox = document.querySelector<HTMLElement>("#category-options")!;
const errorBox = document.querySelector<HTMLElement>("#form-error")!;
const photoInput = document.querySelector<HTMLInputElement>("#photo")!;
const photoPreview =
  document.querySelector<HTMLImageElement>("#photo-preview")!;
const unitList = document.querySelector<HTMLDataListElement>("#units")!;
const submitButton = form.querySelector<HTMLButtonElement>(
  "button[type='submit']",
)!;
const submitLabel = editId ? "Save Changes" : "Publish Recipe";
let busy = false;

// True when an edited recipe already has a photo, so a new one is not needed.
let hasExistingPhoto = false;

// NEW: the unit system this person chose in Settings (this device's value first).
let currentUnits: Preferences["units"] = localPreferences().units;

const categoryTitles = {
  meal: "Meal type (choose at least one)",
  foodType: "Food type",
  preference: "Preference",
} as const;

// NEW: fill the unit suggestions to match the chosen system.
function applyUnits(units: Preferences["units"]): void {
  currentUnits = units;
  unitList.replaceChildren(
    ...unitOptions(units).map((name) => {
      const option = document.createElement("option");
      option.value = name;
      return option;
    }),
  );
  ingredientRows
    .querySelectorAll<HTMLInputElement>(".ing-unit")
    .forEach((box) => {
      box.placeholder = exampleUnit(units);
    });
}

function input(
  className: string,
  placeholder: string,
  type = "text",
): HTMLInputElement {
  const node = document.createElement("input");
  node.className = className;
  node.type = type;
  node.placeholder = placeholder;
  return node;
}

function removeButton(
  row: HTMLElement,
  container: HTMLElement,
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "row-remove";
  button.textContent = "Remove";
  button.addEventListener("click", () => {
    // Always keep at least one row.
    if (container.children.length > 1) row.remove();
  });
  return button;
}

function addIngredientRow(item?: {
  quantity: number | null;
  unit: string | null;
  name: string;
}): void {
  const row = document.createElement("div");
  row.className = "ingredient-row";

  const quantity = input("ing-quantity", "500", "number");
  quantity.min = "0";
  quantity.step = "any";
  quantity.setAttribute("aria-label", "Amount");

  const unit = input("ing-unit", exampleUnit(currentUnits));
  unit.setAttribute("list", "units");
  unit.setAttribute("aria-label", "Unit");

  const name = input("ing-name", "Long-grain rice");
  name.setAttribute("aria-label", "Ingredient");

  // When editing, the row starts filled in.
  if (item) {
    quantity.value = item.quantity === null ? "" : String(item.quantity);
    unit.value = item.unit ?? "";
    name.value = item.name;
  }

  row.append(quantity, unit, name, removeButton(row, ingredientRows));
  ingredientRows.append(row);
}

function addStepRow(instruction = ""): void {
  const row = document.createElement("div");
  row.className = "step-row";
  const text = document.createElement("textarea");
  text.className = "step-text";
  text.rows = 2;
  text.placeholder = "Describe what to do in this step...";
  text.value = instruction;
  row.append(text, removeButton(row, stepRows));
  stepRows.append(row);
}

async function loadCategoryOptions(): Promise<void> {
  try {
    const options = await getCategoryOptions();

    const select = document.querySelector<HTMLSelectElement>("#cuisine")!;
    for (const option of options.cuisine) {
      const item = document.createElement("option");
      item.value = String(option.id);
      item.textContent = option.name;
      select.append(item);
    }

    for (const key of ["meal", "foodType", "preference"] as const) {
      const group = document.createElement("fieldset");
      group.className = "category-group";
      const legend = document.createElement("legend");
      legend.textContent = categoryTitles[key];
      group.append(legend);

      for (const option of options[key]) {
        const label = document.createElement("label");
        label.className = "category-check";
        const box = document.createElement("input");
        box.type = "checkbox";
        box.name = "category";
        box.value = String(option.id);
        // Remember which kind of category this is, so the form can check
        // that at least one meal type is ticked.
        box.dataset.type = key;
        label.append(box, ` ${option.name}`);
        group.append(label);
      }
      categoryBox.append(group);
    }
  } catch {
    categoryBox.textContent =
      "Categories could not be loaded. Please refresh the page.";
  }
}

// Edit mode: put the saved recipe into the form.
function fillForm(recipe: RecipeDetail): void {
  form.querySelector<HTMLInputElement>("#name")!.value = recipe.name;
  form.querySelector<HTMLTextAreaElement>("#description")!.value =
    recipe.description ?? "";
  form.querySelector<HTMLInputElement>("#minutes")!.value = String(
    recipe.minutes,
  );
  form.querySelector<HTMLInputElement>(
    `input[name='privacy'][value='${recipe.isPublic ? "public" : "private"}']`,
  )!.checked = true;

  const cuisine = recipe.categories.find((c) => c.type === "cuisine");
  if (cuisine) {
    form.querySelector<HTMLSelectElement>("#cuisine")!.value = String(
      cuisine.id,
    );
  }

  const tickedIds = recipe.categories
    .filter((c) => c.type !== "cuisine")
    .map((c) => String(c.id));
  form
    .querySelectorAll<HTMLInputElement>("input[name='category']")
    .forEach((box) => {
      box.checked = tickedIds.includes(box.value);
    });

  ingredientRows.replaceChildren();
  recipe.ingredients.forEach((item) => addIngredientRow(item));
  if (recipe.ingredients.length === 0) addIngredientRow();

  stepRows.replaceChildren();
  recipe.steps.forEach((step) => addStepRow(step.instruction));
  if (recipe.steps.length === 0) addStepRow();

  // Show the current photo. Choosing a new file replaces it.
  const photo = recipe.photos.find((p) => p.isThumbnail) ?? recipe.photos[0];
  if (photo) {
    photoPreview.src = photoSrc(photo.url);
    photoPreview.hidden = false;
    hasExistingPhoto = true;
  }
}

async function startEditing(id: number): Promise<void> {
  document.title = "Edit Recipe | Global Cuisine";
  document.querySelector("h1")!.textContent = "Edit Your Recipe";
  document.querySelector(".add-intro")!.textContent =
    "Change anything you like, then save. Choose a new photo only if you want to replace the current one.";
  submitButton.textContent = submitLabel;
  document
    .querySelector<HTMLAnchorElement>(".add-actions a")!
    .setAttribute("href", `recipeDetails.html?id=${id}`);

  try {
    const recipe = await getRecipe(id);
    if (!recipe.viewer.isOwner) {
      errorBox.textContent = "You can only edit your own recipes.";
      submitButton.disabled = true;
      return;
    }
    fillForm(recipe);
  } catch (error) {
    errorBox.textContent =
      error instanceof Error ? error.message : "Could not load the recipe.";
    submitButton.disabled = true;
  }
}

function collect(): NewRecipe {
  const data = new FormData(form);

  const ingredients = [
    ...ingredientRows.querySelectorAll<HTMLElement>(".ingredient-row"),
  ]
    .map((row) => {
      const quantityText = row
        .querySelector<HTMLInputElement>(".ing-quantity")!
        .value.trim();
      const quantity = quantityText === "" ? null : Number(quantityText);
      return {
        name: row.querySelector<HTMLInputElement>(".ing-name")!.value.trim(),
        quantity: quantity !== null && Number.isNaN(quantity) ? null : quantity,
        unit: row.querySelector<HTMLInputElement>(".ing-unit")!.value.trim(),
      };
    })
    .filter((item) => item.name);

  const steps = [
    ...stepRows.querySelectorAll<HTMLTextAreaElement>(".step-text"),
  ]
    .map((text) => text.value.trim())
    .filter(Boolean);

  const categoryIds = [
    ...form.querySelectorAll<HTMLInputElement>(
      "input[name='category']:checked",
    ),
  ].map((box) => Number(box.value));

  return {
    name: String(data.get("name") ?? "").trim(),
    description: String(data.get("description") ?? "").trim(),
    cuisineId: Number(data.get("cuisine")),
    minutes: Number(data.get("minutes")),
    isPublic: data.get("privacy") !== "private",
    ingredients,
    steps,
    categoryIds,
  };
}

// True when at least one meal type (Breakfast, Lunch...) is ticked.
function hasMealType(): boolean {
  return (
    form.querySelector("input[name='category'][data-type='meal']:checked") !==
    null
  );
}

// Same rules as the server, so people get a clear message before sending.
function check(recipe: NewRecipe): string | null {
  if (!recipe.name) return "Give your recipe a title.";
  if (!recipe.description) return "Add a short description.";
  if (recipe.description.length > 500)
    return "The description can be up to 500 characters.";
  if (!Number.isInteger(recipe.cuisineId) || recipe.cuisineId < 1)
    return "Choose a cuisine.";
  if (!Number.isInteger(recipe.minutes) || recipe.minutes < 1) {
    return "Enter the total time as a whole number of minutes.";
  }
  if (!hasMealType())
    return "Choose at least one meal type, such as Breakfast or Dinner.";
  if (!photoInput.files?.[0] && !hasExistingPhoto)
    return "Add a photo of your dish.";
  if (recipe.ingredients.length === 0) return "Add at least one ingredient.";
  if (recipe.steps.length === 0) return "Add at least one step.";
  return null;
}

document
  .querySelector("#add-ingredient")!
  .addEventListener("click", () => addIngredientRow());
document
  .querySelector("#add-step")!
  .addEventListener("click", () => addStepRow());

// Start with a few empty rows.
for (let i = 0; i < 3; i++) addIngredientRow();
for (let i = 0; i < 2; i++) addStepRow();

// NEW: show this device's unit system now, then the account's once it arrives.
applyUnits(currentUnits);
if (getUser()) {
  fetchPreferences().then((prefs) => {
    if (!prefs) return;
    rememberLocally(prefs);
    applyUnits(prefs.units);
  });
}

// The category boxes must exist before an edited recipe can tick them.
void (async () => {
  await loadCategoryOptions();
  if (editId) await startEditing(editId);
})();

// Show a preview as soon as a photo is chosen, and stop files over 1 MB early.
photoInput.addEventListener("change", () => {
  errorBox.textContent = "";
  const file = photoInput.files?.[0];
  if (!file) {
    // In edit mode the old photo is still there, so keep showing it.
    photoPreview.hidden = !hasExistingPhoto;
    return;
  }
  if (file.size > 1024 * 1024) {
    errorBox.textContent =
      "That photo is over 1 MB. Please choose a smaller one.";
    photoInput.value = "";
    photoPreview.hidden = !hasExistingPhoto;
    return;
  }
  photoPreview.src = URL.createObjectURL(file);
  photoPreview.hidden = false;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  errorBox.textContent = "";

  const recipe = collect();
  const problem = check(recipe);
  if (problem) {
    errorBox.textContent = problem;
    return;
  }

  busy = true;
  submitButton.disabled = true;
  submitButton.textContent = editId ? "Saving..." : "Publishing...";

  try {
    const file = photoInput.files?.[0];
    if (file) recipe.photoUrl = await uploadPhoto(file);

    if (editId) {
      await updateRecipe(editId, recipe);
      window.location.href = `recipeDetails.html?id=${editId}`;
    } else {
      const created = await createRecipe(recipe);
      window.location.href = `recipeDetails.html?id=${created.id}`;
    }
  } catch (error) {
    errorBox.textContent =
      error instanceof Error ? error.message : "Could not save the recipe";
    busy = false;
    submitButton.disabled = false;
    submitButton.textContent = submitLabel;
  }
});
