export type Theme = "light" | "dark";

// The theme saved on this device (light if nothing saved yet).
export function getTheme(): Theme {
  return localStorage.getItem("theme") === "dark" ? "dark" : "light";
}

// Changes the page's look, and the header button's icon and label to match.
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;

  const button = document.querySelector<HTMLButtonElement>("#theme-toggle");
  if (button) {
    button.textContent = theme === "dark" ? "☀" : "☾";
    button.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
    );
  }
}
