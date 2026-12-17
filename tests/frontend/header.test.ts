import { beforeEach, describe, expect, it, vi } from "vitest";

// Fake versions of the modules the header depends on.
// vi.hoisted makes them available before the imports run.
const api = vi.hoisted(() => ({
  getUser: vi.fn(),
  logout: vi.fn(),
  photoSrc: (url: string) => url,
}));
const theme = vi.hoisted(() => ({ applyTheme: vi.fn(), getTheme: vi.fn() }));
const prefs = vi.hoisted(() => ({ savePreferences: vi.fn() }));

vi.mock("../../src/api", () => api);
vi.mock("../../src/theme", () => theme);
vi.mock("../../src/preferences", () => prefs);

import { initSession } from "../../src/session";

const guestHeader = `
  <a id="signin-link" href="login.html">Sign In</a>
  <a id="join-link" href="join.html">Join Free</a>`;

beforeEach(() => {
  vi.resetAllMocks();
  vi.resetModules();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
  theme.getTheme.mockReturnValue("light");
  prefs.savePreferences.mockResolvedValue(undefined);
});

describe("initSession (the account part of the header)", () => {
  it("leaves Sign In and Join Free alone for a guest", () => {
    // A guest has no saved user, so nothing should change.
    document.body.innerHTML = guestHeader;
    api.getUser.mockReturnValue(null);

    initSession();

    expect(document.querySelector("#signin-link")).not.toBeNull();
    expect(document.querySelector("#join-link")).not.toBeNull();
    expect(document.body.textContent).not.toContain("Sign Out");
  });

  it("shows Add Recipe, the profile pill and Sign Out when signed in", () => {
    // A signed in user swaps Sign In for three new items and loses Join Free.
    document.body.innerHTML = guestHeader;
    api.getUser.mockReturnValue({ displayName: "Ada Lovelace" });

    initSession();

    expect(document.querySelector("#signin-link")).toBeNull();
    expect(document.querySelector("#join-link")).toBeNull();
    expect(
      document.querySelector<HTMLAnchorElement>("a[href='addRecipe.html']")
        ?.textContent,
    ).toBe("+ Add Recipe");
    expect(document.querySelector(".profile-pill")?.textContent).toContain(
      "Ada Lovelace",
    );
    expect(document.body.textContent).toContain("Sign Out");
  });

  it("shows initials when the user has no picture", () => {
    // Two words give two letters, in capitals.
    document.body.innerHTML = guestHeader;
    api.getUser.mockReturnValue({ displayName: "ada lovelace" });

    initSession();

    expect(document.querySelector(".avatar")?.textContent).toBe("AL");
  });

  it("shows the picture when the user has one", () => {
    // With an avatarUrl we want an <img>, not letters.
    document.body.innerHTML = guestHeader;
    api.getUser.mockReturnValue({
      displayName: "Ada Lovelace",
      avatarUrl: "https://example.com/ada.png",
    });

    initSession();

    const img = document.querySelector<HTMLImageElement>("img.avatar");
    expect(img?.src).toBe("https://example.com/ada.png");
  });

  it("logs out and goes to the login page when Sign Out is clicked", async () => {
    // We replace location so jsdom does not try to really navigate.
    const fakeLocation = { href: "" };
    vi.stubGlobal("location", fakeLocation);
    document.body.innerHTML = guestHeader;
    api.getUser.mockReturnValue({ displayName: "Ada Lovelace" });
    api.logout.mockResolvedValue(undefined);

    initSession();
    const signOut = [...document.querySelectorAll("button")].find(
      (b) => b.textContent === "Sign Out",
    )!;
    signOut.click();

    await vi.waitFor(() => expect(fakeLocation.href).toBe("login.html"));
    expect(api.logout).toHaveBeenCalledOnce();
  });
});

describe("layout (the shared header and footer)", () => {
  const page = `<div id="site-header"></div><div id="site-footer"></div>`;

  it("builds the header and footer on the page", async () => {
    vi.stubGlobal("location", { pathname: "/index.html", href: "" });
    document.body.innerHTML = page;
    api.getUser.mockReturnValue(null);

    await import("../../src/layout");

    expect(document.querySelector("#site-header .brand")?.textContent).toBe(
      "Global Cuisine",
    );
    expect(document.querySelector("#site-footer")?.textContent).toContain(
      "bring the world to your kitchen",
    );
  });

  it("marks only the link for the current page", async () => {
    // On recipes.html, "Explore Recipes" should be the current page.
    vi.stubGlobal("location", { pathname: "/recipes.html", href: "" });
    document.body.innerHTML = page;
    api.getUser.mockReturnValue(null);

    await import("../../src/layout");

    const current = document.querySelectorAll("#site-header [aria-current]");
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe("Explore Recipes");
  });

  it("treats the bare site address as the home page", async () => {
    // A path of "/" has no file name, so the code falls back to index.html.
    vi.stubGlobal("location", { pathname: "/", href: "" });
    document.body.innerHTML = page;
    api.getUser.mockReturnValue(null);

    await import("../../src/layout");

    expect(
      document.querySelector("#site-header [aria-current]")?.textContent,
    ).toBe("Home");
  });

  it("shows the signed in header when a user is saved", async () => {
    // Layout calls initSession at the end, so the two parts work together.
    vi.stubGlobal("location", { pathname: "/index.html", href: "" });
    document.body.innerHTML = page;
    api.getUser.mockReturnValue({ displayName: "Ada Lovelace" });

    await import("../../src/layout");

    expect(document.querySelector("#site-header")?.textContent).toContain(
      "Sign Out",
    );
    expect(document.querySelector("#join-link")).toBeNull();
  });

  it("switches the theme and saves it when the moon button is clicked", async () => {
    // Theme is "light", so a click should go to "dark" and save that.
    vi.stubGlobal("location", { pathname: "/index.html", href: "" });
    document.body.innerHTML = page;
    api.getUser.mockReturnValue(null);

    await import("../../src/layout");
    document.querySelector<HTMLButtonElement>("#theme-toggle")!.click();

    expect(theme.applyTheme).toHaveBeenLastCalledWith("dark");
    expect(prefs.savePreferences).toHaveBeenCalledWith({ theme: "dark" });
  });

  it("still switches the theme if saving to the account fails", async () => {
    // The device setting should work even when the server save fails.
    vi.stubGlobal("location", { pathname: "/index.html", href: "" });
    document.body.innerHTML = page;
    api.getUser.mockReturnValue(null);
    prefs.savePreferences.mockRejectedValue(new Error("offline"));

    await import("../../src/layout");
    document.querySelector<HTMLButtonElement>("#theme-toggle")!.click();

    expect(theme.applyTheme).toHaveBeenLastCalledWith("dark");
  });
});
