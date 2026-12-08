import { photoSrc } from "./api.js";
import { addComment, deleteComment, deleteRecipe, getRecipe, getUser, setFavourite, setLike, } from "./api.js";
const root = document.querySelector("#recipe-root");
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className)
        node.className = className;
    if (text !== undefined)
        node.textContent = text;
    return node;
}
function formatDate(iso) {
    return new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}
function ingredientText(item) {
    const amount = [item.quantity, item.unit]
        .filter((part) => part !== null && part !== undefined)
        .join(" ");
    return amount ? `${amount} ${item.name}` : item.name;
}
function render(recipe) {
    const user = getUser();
    document.title = `${recipe.name} | Global Cuisine`;
    root.replaceChildren();
    // Top part: photo and summary
    const top = el("section", "recipe-top");
    const photo = recipe.photos.find((p) => p.isThumbnail) ?? recipe.photos[0];
    if (photo) {
        const img = el("img", "recipe-photo");
        img.src = photoSrc(photo.url);
        img.alt = recipe.name;
        top.append(img);
    }
    const info = el("div", "recipe-info");
    info.append(el("p", "recipe-tag", recipe.cuisine));
    info.append(el("h1", undefined, recipe.name));
    if (recipe.description) {
        info.append(el("p", "recipe-description", recipe.description));
    }
    info.append(el("p", "recipe-meta", `${recipe.minutes} minutes in total`));
    const author = el("p", "recipe-author");
    const authorName = recipe.viewer.isOwner
        ? `${recipe.author.displayName} (you)`
        : recipe.author.displayName;
    author.append(el("strong", undefined, authorName), el("span", undefined, `Published ${formatDate(recipe.createdAt)}`), el("span", "recipe-badge", recipe.isPublic ? "Public" : "Private"));
    info.append(author);
    let liked = recipe.viewer.liked;
    let likes = recipe.likes;
    let favourited = recipe.viewer.favourited;
    const actions = el("div", "recipe-actions");
    const like = el("button", "button secondary");
    like.type = "button";
    const favourite = el("button", "button secondary");
    favourite.type = "button";
    const actionError = el("p", "recipe-error");
    const paintButtons = () => {
        like.textContent = `${liked ? "Liked" : "Like"} (${likes})`;
        like.classList.toggle("active", liked);
        favourite.textContent = favourited ? "Favourited" : "Favourite";
        favourite.classList.toggle("active", favourited);
    };
    paintButtons();
    // Guests are sent to sign in first.
    const needLogin = () => {
        if (user)
            return false;
        window.location.href = "login.html";
        return true;
    };
    like.addEventListener("click", async () => {
        if (needLogin())
            return;
        like.disabled = true;
        actionError.textContent = "";
        try {
            const result = await setLike(recipe.id, !liked);
            liked = result.liked;
            likes = result.likes;
            recipe.viewer.liked = liked;
            recipe.likes = likes;
        }
        catch (error) {
            actionError.textContent =
                error instanceof Error ? error.message : "Could not update the like";
        }
        finally {
            like.disabled = false;
            paintButtons();
        }
    });
    favourite.addEventListener("click", async () => {
        if (needLogin())
            return;
        favourite.disabled = true;
        actionError.textContent = "";
        try {
            const result = await setFavourite(recipe.id, !favourited);
            favourited = result.favourited;
            recipe.viewer.favourited = favourited;
        }
        catch (error) {
            actionError.textContent =
                error instanceof Error
                    ? error.message
                    : "Could not update the favourite";
        }
        finally {
            favourite.disabled = false;
            paintButtons();
        }
    });
    actions.append(like, favourite);
    if (recipe.viewer.isOwner) {
        const edit = el("button", "button secondary", "Edit Recipe");
        edit.type = "button";
        edit.addEventListener("click", () => {
            window.location.href = `addRecipe.html?edit=${recipe.id}`;
        });
        const remove = el("button", "button secondary", "Delete");
        remove.type = "button";
        remove.addEventListener("click", async () => {
            if (!window.confirm("Delete this recipe? This cannot be undone."))
                return;
            remove.disabled = true;
            try {
                await deleteRecipe(recipe.id);
                window.location.href = "profile.html";
            }
            catch (error) {
                actionError.textContent =
                    error instanceof Error
                        ? error.message
                        : "Could not delete the recipe";
                remove.disabled = false;
            }
        });
        actions.append(edit, remove);
    }
    info.append(actions);
    info.append(actionError);
    if (!user) {
        const note = el("p", "recipe-signin");
        const link = el("a", undefined, "Sign in");
        link.href = "login.html";
        note.append(link, " to save recipes to your collection.");
        info.append(note);
    }
    top.append(info);
    // Middle part: ingredients and steps
    const body = el("div", "recipe-body");
    const ingredients = el("section", "recipe-ingredients");
    ingredients.append(el("h2", undefined, "Ingredients"));
    if (recipe.ingredients.length === 0) {
        ingredients.append(el("p", "recipe-empty", "No ingredients added yet."));
    }
    else {
        const list = el("ul");
        recipe.ingredients.forEach((item) => list.append(el("li", undefined, ingredientText(item))));
        ingredients.append(list);
    }
    const steps = el("section", "recipe-steps");
    steps.append(el("h2", undefined, "Cooking steps"));
    if (recipe.steps.length === 0) {
        steps.append(el("p", "recipe-empty", "No steps added yet."));
    }
    else {
        const list = el("ol");
        recipe.steps.forEach((step) => list.append(el("li", undefined, step.instruction)));
        steps.append(list);
    }
    body.append(ingredients, steps);
    // Bottom part: comments
    const comments = el("section", "recipe-comments");
    comments.append(el("h2", undefined, `Comments (${recipe.comments.length})`));
    const box = el("div", "comment-box");
    if (user) {
        const label = el("label", undefined, `Comment as ${user.displayName}`);
        label.htmlFor = "comment-text";
        const textarea = el("textarea");
        textarea.id = "comment-text";
        textarea.placeholder = "Write a comment...";
        const post = el("button", "button", "Post Comment");
        post.type = "button";
        const commentError = el("p", "recipe-error");
        post.addEventListener("click", async () => {
            const text = textarea.value.trim();
            if (!text) {
                commentError.textContent = "Write something first.";
                return;
            }
            post.disabled = true;
            commentError.textContent = "";
            try {
                const saved = await addComment(recipe.id, text);
                recipe.comments.unshift(saved);
                render(recipe);
            }
            catch (error) {
                commentError.textContent =
                    error instanceof Error ? error.message : "Could not post the comment";
                post.disabled = false;
            }
        });
        box.append(label, textarea, post, commentError);
    }
    else {
        const message = el("p", "recipe-signin", "Want to join the conversation? ");
        const signIn = el("a", undefined, "Sign In");
        signIn.href = "login.html";
        const join = el("a", undefined, "Join Free");
        join.href = "join.html";
        message.append(signIn, " or ", join, " to leave a comment.");
        box.append(message);
    }
    comments.append(box);
    recipe.comments.forEach((c) => {
        const item = el("article", "comment");
        const head = el("div", "comment-head");
        head.append(el("strong", undefined, c.author.displayName), el("span", undefined, formatDate(c.createdAt)));
        if (user && user.id === c.author.id) {
            const remove = el("button", "comment-delete", "Delete");
            remove.type = "button";
            remove.addEventListener("click", async () => {
                remove.disabled = true;
                try {
                    await deleteComment(c.id);
                    recipe.comments = recipe.comments.filter((x) => x.id !== c.id);
                    render(recipe);
                }
                catch {
                    remove.disabled = false;
                }
            });
            head.append(remove);
        }
        item.append(head, el("p", undefined, c.body));
        comments.append(item);
    });
    root.append(top, body, comments);
}
async function load() {
    const id = Number(new URLSearchParams(window.location.search).get("id"));
    if (!Number.isInteger(id) || id < 1) {
        root.replaceChildren(el("p", "recipe-message", "No recipe was chosen."));
        return;
    }
    try {
        render(await getRecipe(id));
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Could not load the recipe.";
        root.replaceChildren(el("p", "recipe-message", message));
    }
}
void load();
