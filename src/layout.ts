import { initSession } from "./session.js";
import { applyTheme, getTheme } from "./theme.js";
import { savePreferences } from "./preferences.js";

const headerHtml = `
  <div class="container header">
    <a class="brand" href="index.html">Global Cuisine</a>

    <nav aria-label="Main navigation">
      <a href="index.html">Home</a>
      <a href="recipes.html">Explore Recipes</a>
      <a href="categories.html">Categories</a>
    </nav>

    <div class="account">
      <a class="icon" href="recipes.html" aria-label="Search recipes">⌕</a>
      <button type="button" class="icon" id="theme-toggle" aria-label="Switch to dark mode">☾</button>
      <a class="icon" href="settings.html" aria-label="Settings">⚙</a>
      <a class="button secondary" id="signin-link" href="login.html">Sign In</a>
      <a class="button" id="join-link" href="join.html">Join Free</a>
    </div>
  </div>`;

const footerHtml = `
  <div class="container footer">
    <div>
      <a class="brand" href="index.html">Global Cuisine</a>
      <p>
        A place to discover recipes, share flavours,<br />
        and bring the world to your kitchen.
      </p>
    </div>

    <nav aria-label="Footer navigation">
      <a href="index.html">Home</a>
      <a href="recipes.html">Explore Recipes</a>
      <a href="categories.html">Categories</a>
    </nav>
  </div>`;

const header = document.querySelector<HTMLElement>("#site-header");
if (header) header.innerHTML = headerHtml;

const footer = document.querySelector<HTMLElement>("#site-footer");
if (footer) footer.innerHTML = footerHtml;

const currentPage = window.location.pathname.split("/").pop() || "index.html";

document
  .querySelectorAll<HTMLAnchorElement>("#site-header nav a")
  .forEach((link) => {
    if (link.getAttribute("href") === currentPage) {
      link.setAttribute("aria-current", "page");
    }
  });

// Dark mode: show the saved theme and make the moon/sun button switch it.
applyTheme(getTheme());

document.querySelector("#theme-toggle")?.addEventListener("click", () => {
  const next = getTheme() === "dark" ? "light" : "dark";
  applyTheme(next);
  // Saves on this device straight away, and to the account if logged in.
  // If the account save fails, the device setting still works, so we ignore it.
  savePreferences({ theme: next }).catch(() => {});
});

initSession();