import { getUser, logout } from "./api.js";
export function initSession() {
    const signIn = document.querySelector("#signin-link");
    const join = document.querySelector("#join-link");
    const user = getUser();
    if (!user || !signIn || !join)
        return;
    const menu = document.createElement("details");
    menu.className = "user-menu";
    const summary = document.createElement("summary");
    summary.className = "button secondary";
    summary.textContent = user.displayName;
    const list = document.createElement("div");
    list.className = "user-menu-list";
    const profile = document.createElement("a");
    profile.href = "profile.html";
    profile.textContent = "Profile";
    const out = document.createElement("button");
    out.type = "button";
    out.textContent = "Log out";
    out.addEventListener("click", async () => {
        await logout();
        window.location.href = "login.html";
    });
    list.append(profile, out);
    menu.append(summary, list);
    signIn.replaceWith(menu);
    join.remove();
}
