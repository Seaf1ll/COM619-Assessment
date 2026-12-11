import { describe, it, expect, beforeEach, vi } from "vitest";

// Fake versions of the server calls, so no real server is needed.
const api = vi.hoisted(() => ({
  getUser: vi.fn(),
  getProfile: vi.fn(),
  getMyRecipes: vi.fn(),
  getSavedRecipes: vi.fn(),
  deleteRecipe: vi.fn(),
  setFavourite: vi.fn(),
  updateProfile: vi.fn(),
  updateStoredUser: vi.fn(),
}));
vi.mock("../../src/api", () => api);

const profileData = {
  id: 1,
  displayName: "Ann Cook",
  email: "ann@example.com",
  bio: "Home cook",
  avatarUrl: null,
  createdAt: "2026-10-04T12:00:00.000Z",
  stats: { recipes: 2, likes: 5, saved: 1 },
};
const mine = [
  {
    id: 10,
    cuisine: "Nigerian",
    name: "Jollof",
    photo: "",
    minutes: 60,
    likes: 3,
    isPublic: true,
  },
  {
    id: 11,
    cuisine: "Italian",
    name: "Secret pasta",
    photo: "",
    minutes: 30,
    likes: 0,
    isPublic: false,
  },
];
const saved = [
  { id: 20, cuisine: "Indian", name: "Dal", photo: "", minutes: 40, likes: 7 },
];

const cards = () => document.querySelectorAll(".recipe-card");
const tabs = () => document.querySelectorAll<HTMLButtonElement>(".profile-tab");
const pageText = () => document.body.textContent ?? "";

async function openPage() {
  document.body.innerHTML = '<div id="profile-root"></div>';
  vi.resetModules();
  await import("../../src/profile");
  await vi.waitFor(() =>
    expect(document.querySelector(".profile-banner")).not.toBeNull(),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  api.getUser.mockReturnValue({
    id: 1,
    email: "ann@example.com",
    displayName: "Ann Cook",
  });
  api.getProfile.mockResolvedValue(structuredClone(profileData));
  api.getMyRecipes.mockResolvedValue(structuredClone(mine));
  api.getSavedRecipes.mockResolvedValue(structuredClone(saved));
});

describe("profile page", () => {
  it("shows the name, bio and numbers", async () => {
    await openPage();

    expect(pageText()).toContain("Ann Cook");
    expect(pageText()).toContain("Home cook");
    expect(pageText()).toContain("2 recipes published");
    expect(pageText()).toContain("5 total likes");
  });

  it("shows my recipes first, with Public and Private labels", async () => {
    await openPage();

    expect(cards()).toHaveLength(2);
    expect(pageText()).toContain("Public · Nigerian");
    expect(pageText()).toContain("Private · Italian");
    expect(tabs()[0]?.textContent).toBe("My Recipes (2)");
  });

  it("links each card to its recipe page", async () => {
    await openPage();

    const link = document.querySelector<HTMLAnchorElement>(".recipe-card h2 a");
    expect(link?.getAttribute("href")).toBe("recipeDetails.html?id=10");
  });

  it("switches to the saved recipes", async () => {
    await openPage();
    tabs()[1]?.click();

    expect(cards()).toHaveLength(1);
    expect(pageText()).toContain("Dal");
    expect(tabs()[1]?.textContent).toBe("Saved / Favourites (1)");
  });

  it("shows a message when you have no recipes", async () => {
    api.getMyRecipes.mockResolvedValue([]);
    await openPage();

    expect(pageText()).toContain("You have not added any recipes yet.");
  });

  it("deletes a recipe after you say yes", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    api.deleteRecipe.mockResolvedValue(undefined);
    await openPage();

    document.querySelector<HTMLButtonElement>(".card-action")!.click();

    await vi.waitFor(() => expect(cards()).toHaveLength(1));
    expect(api.deleteRecipe).toHaveBeenCalledWith(10);
  });

  it("does not delete when you say no", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    await openPage();

    document.querySelector<HTMLButtonElement>(".card-action")!.click();

    expect(api.deleteRecipe).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(2);
  });

  it("removes a saved recipe", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    api.setFavourite.mockResolvedValue({ favourited: false });
    await openPage();
    tabs()[1]?.click();

    document.querySelector<HTMLButtonElement>(".card-action")!.click();

    await vi.waitFor(() =>
      expect(pageText()).toContain("You have not saved any recipes yet."),
    );
    expect(api.setFavourite).toHaveBeenCalledWith(20, false);
  });

  it("saves a new name and bio", async () => {
    api.updateProfile.mockResolvedValue({
      displayName: "Zed Baker",
      bio: "New bio",
    });
    await openPage();

    document
      .querySelector<HTMLButtonElement>(".profile-banner button")!
      .click();
    (document.querySelector("#edit-name") as HTMLInputElement).value =
      "Zed Baker";
    (document.querySelector("#edit-bio") as HTMLTextAreaElement).value =
      "New bio";
    document
      .querySelector(".profile-edit")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

    await vi.waitFor(() => expect(pageText()).toContain("Zed Baker"));
    expect(api.updateProfile).toHaveBeenCalledWith(
      "Zed Baker",
      "New bio",
      undefined,
    );
    expect(api.updateStoredUser).toHaveBeenCalledWith({
      displayName: "Zed Baker",
    });
  });

  it("shows the error and keeps the form when saving fails", async () => {
    api.updateProfile.mockRejectedValue(
      new Error("Your name must be 1 to 50 characters"),
    );
    await openPage();

    document
      .querySelector<HTMLButtonElement>(".profile-banner button")!
      .click();
    document
      .querySelector(".profile-edit")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

    await vi.waitFor(() =>
      expect(pageText()).toContain("Your name must be 1 to 50 characters"),
    );
    expect(document.querySelector(".profile-edit")).not.toBeNull();
  });
});
