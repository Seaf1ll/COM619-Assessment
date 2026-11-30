import { deleteRecipe, getMyRecipes, getProfile, getSavedRecipes, getUser, setFavourite, updateProfile, updateStoredUser, } from "./api.js";
import { el, formatMonth } from "./dom.js";
// Only signed in people have a profile.
if (!getUser()) {
    window.location.href = "login.html";
}
const root = document.querySelector("#profile-root");
let profile = null;
let myRecipes = [];
let saved = [];
let tab = "mine";
function initials(name) {
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}
function editForm() {
    const current = profile;
    const form = el("form", "profile-edit");
    const nameLabel = el("label", undefined, "Name");
    nameLabel.htmlFor = "edit-name";
    const name = el("input");
    name.id = "edit-name";
    name.maxLength = 50;
    name.value = current.displayName;
    const bioLabel = el("label", undefined, "Bio");
    bioLabel.htmlFor = "edit-bio";
    const bio = el("textarea");
    bio.id = "edit-bio";
    bio.rows = 3;
    bio.maxLength = 500;
    bio.value = current.bio ?? "";
    const error = el("p", "profile-error");
    const save = el("button", "button", "Save");
    save.type = "submit";
    const cancel = el("button", "button secondary", "Cancel");
    cancel.type = "button";
    cancel.addEventListener("click", draw);
    const actions = el("div", "profile-edit-actions");
    actions.append(save, cancel);
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        save.disabled = true;
        error.textContent = "";
        try {
            const updated = await updateProfile(name.value.trim(), bio.value.trim());
            profile = {
                ...current,
                displayName: updated.displayName,
                bio: updated.bio,
            };
            updateStoredUser({ displayName: updated.displayName });
            draw();
        }
        catch (problem) {
            error.textContent =
                problem instanceof Error
                    ? problem.message
                    : "Could not save your profile";
            save.disabled = false;
        }
    });
    form.append(nameLabel, name, bioLabel, bio, error, actions);
    return form;
}
function banner() {
    const current = profile;
    const section = el("section", "profile-banner");
    let avatar;
    if (current.avatarUrl) {
        const img = el("img");
        img.src = current.avatarUrl;
        img.alt = "";
        avatar = img;
    }
    else {
        avatar = el("span", undefined, initials(current.displayName));
    }
    avatar.classList.add("profile-avatar");
    const text = el("div", "profile-text");
    text.append(el("h1", undefined, current.displayName), el("p", "profile-bio", current.bio ?? "Add a short bio to tell people about your cooking."), el("p", "profile-stats", `Member since ${formatMonth(current.createdAt)} · ${current.stats.recipes} recipes published · ${current.stats.likes} total likes`));
    const edit = el("button", "button secondary", "Edit Profile");
    edit.type = "button";
    edit.addEventListener("click", () => section.replaceChildren(editForm()));
    section.append(avatar, text, edit);
    return section;
}
function tabs() {
    const bar = el("div", "profile-tabs");
    const make = (key, label) => {
        const button = el("button", key === tab ? "profile-tab active" : "profile-tab", label);
        button.type = "button";
        button.addEventListener("click", () => {
            tab = key;
            draw();
        });
        return button;
    };
    const add = el("a", "profile-add", "+ Add New Recipe");
    add.href = "addRecipe.html";
    bar.append(make("mine", `My Recipes (${myRecipes.length})`), make("saved", `Saved / Favourites (${saved.length})`), add);
    return bar;
}
function card(recipe, mode) {
    const article = el("article", "recipe-card");
    if (recipe.photo) {
        const img = el("img");
        img.src = recipe.photo;
        img.alt = recipe.name;
        img.loading = "lazy";
        article.append(img);
    }
    const body = el("div", "card-body");
    const label = mode === "mine"
        ? `${recipe.isPublic ? "Public" : "Private"} · ${recipe.cuisine}`
        : recipe.cuisine;
    const heading = el("h2");
    const link = el("a", undefined, recipe.name);
    link.href = `recipeDetails.html?id=${recipe.id}`;
    heading.append(link);
    const meta = el("div", "recipe-meta");
    meta.append(el("span", undefined, `◷ ${recipe.minutes} minutes`), el("span", undefined, `♡ ${recipe.likes} likes`));
    const actions = el("div", "card-actions");
    const remove = el("button", "card-action danger", mode === "mine" ? "Delete" : "Remove");
    remove.type = "button";
    remove.addEventListener("click", async () => {
        const question = mode === "mine"
            ? "Delete this recipe? This cannot be undone."
            : "Remove this recipe from your saved list?";
        if (!window.confirm(question))
            return;
        remove.disabled = true;
        try {
            if (mode === "mine") {
                await deleteRecipe(recipe.id);
                myRecipes = myRecipes.filter((r) => r.id !== recipe.id);
                if (profile)
                    profile.stats.recipes = myRecipes.length;
            }
            else {
                await setFavourite(recipe.id, false);
                saved = saved.filter((r) => r.id !== recipe.id);
            }
            draw();
        }
        catch {
            remove.disabled = false;
        }
    });
    actions.append(remove);
    body.append(el("p", "eyebrow", label), heading, meta, actions);
    article.append(body);
    return article;
}
function draw() {
    if (!profile)
        return;
    const list = tab === "mine" ? myRecipes : saved;
    let content;
    if (list.length === 0) {
        content = el("p", "profile-message", tab === "mine"
            ? "You have not added any recipes yet."
            : "You have not saved any recipes yet.");
    }
    else {
        content = el("div", "profile-grid");
        list.forEach((recipe) => content.append(card(recipe, tab)));
    }
    root.replaceChildren(banner(), tabs(), content);
}
async function load() {
    try {
        [profile, myRecipes, saved] = await Promise.all([
            getProfile(),
            getMyRecipes(),
            getSavedRecipes(),
        ]);
        draw();
    }
    catch (error) {
        root.replaceChildren(el("p", "profile-message", error instanceof Error ? error.message : "Could not load your profile."));
    }
}
void load();
