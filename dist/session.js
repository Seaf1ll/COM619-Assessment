import { getUser, logout } from "./api.js";
import { photoSrc } from "./api.js";
function initials(name) {
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}
export function initSession() {
    const signIn = document.querySelector("#signin-link");
    const join = document.querySelector("#join-link");
    const user = getUser();
    if (!user || !signIn || !join)
        return;
    const addRecipe = document.createElement("a");
    addRecipe.className = "button";
    addRecipe.href = "addRecipe.html";
    addRecipe.textContent = "+ Add Recipe";
    const profile = document.createElement("a");
    profile.className = "profile-pill";
    profile.href = "profile.html";
    let avatar;
    if (user.avatarUrl) {
        const img = document.createElement("img");
        img.src = photoSrc(user.avatarUrl);
        img.alt = "";
        avatar = img;
    }
    else {
        avatar = document.createElement("span");
        avatar.textContent = initials(user.displayName);
    }
    avatar.className = "avatar";
    const name = document.createElement("span");
    name.className = "profile-name";
    name.title = user.displayName;
    name.textContent = user.displayName;
    profile.append(avatar, name);
    const out = document.createElement("button");
    out.type = "button";
    out.className = "button secondary";
    out.textContent = "Sign Out";
    out.addEventListener("click", async () => {
        await logout();
        window.location.href = "login.html";
    });
    signIn.replaceWith(addRecipe, profile, out);
    join.remove();
}
