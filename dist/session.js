import { getUser, logout } from "./api.js";
const nav = document.querySelector("#auth-nav");
if (nav) {
    const user = getUser();
    if (user) {
        const greeting = document.createElement("span");
        greeting.textContent = `Hi, ${user.displayName}`;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Log out";
        button.addEventListener("click", () => {
            logout();
            window.location.href = "login.html";
        });
        nav.append(greeting, button);
    }
    else {
        const link = document.createElement("a");
        link.href = "login.html";
        link.textContent = "Sign in";
        nav.append(link);
    }
}
