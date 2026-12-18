import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  API_BASE_URL,
  addComment,
  createRecipe,
  deleteComment,
  deleteRecipe,
  getCategoryOptions,
  getCategoryTiles,
  getMyRecipes,
  getPopularRecipes,
  getProfile,
  getRecipe,
  getSavedRecipes,
  getUser,
  googleLogin,
  setFavourite,
  setLike,
  updateProfile,
  updateRecipe,
  updateStoredUser,
  uploadPhoto,
} from "../../src/api";

// A pretend fetch, so the tests never talk to the real server.
const fetchMock = vi.fn();

function reply(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

// A failed reply whose body is not valid JSON.
function replyWithoutJson(status: number) {
  fetchMock.mockResolvedValueOnce({
    ok: false,
    status,
    json: async () => {
      throw new Error("no json");
    },
  });
}

function lastCall(): [string, RequestInit] {
  return fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as [string, RequestInit];
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  localStorage.clear();
  localStorage.setItem("token", "tok");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getRecipe", () => {
  it("loads a recipe and sends the token", async () => {
    reply({ id: 5 });
    expect(await getRecipe(5)).toEqual({ id: 5 });
    const [url, options] = lastCall();
    expect(url).toBe(`${API_BASE_URL}/recipes/5`);
    expect(options.headers).toEqual({ Authorization: "Bearer tok" });
  });

  it("sends no token when nobody is signed in", async () => {
    localStorage.removeItem("token");
    reply({ id: 5 });
    await getRecipe(5);
    expect(lastCall()[1].headers).toEqual({});
  });

  it("says the recipe was not found on a 404", async () => {
    reply({}, 404);
    await expect(getRecipe(5)).rejects.toThrow("This recipe could not be found.");
  });

  it("says the recipe could not load on other errors", async () => {
    reply({}, 500);
    await expect(getRecipe(5)).rejects.toThrow("Could not load the recipe.");
  });
});

describe("likes, favourites and comments", () => {
  it("likes and unlikes a recipe", async () => {
    reply({ liked: true, likes: 3 });
    expect(await setLike(7, true)).toEqual({ liked: true, likes: 3 });
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/recipes/7/like`);
    expect(lastCall()[1].method).toBe("POST");

    reply({ liked: false, likes: 2 });
    await setLike(7, false);
    expect(lastCall()[1].method).toBe("DELETE");
  });

  it("saves and removes a favourite", async () => {
    reply({ favourited: true });
    expect(await setFavourite(7, true)).toEqual({ favourited: true });
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/recipes/7/favourite`);
    expect(lastCall()[1].method).toBe("POST");

    reply({ favourited: false });
    await setFavourite(7, false);
    expect(lastCall()[1].method).toBe("DELETE");
  });

  it("adds a comment", async () => {
    reply({ id: 1, body: "Yum" });
    expect(await addComment(7, "Yum")).toEqual({ id: 1, body: "Yum" });
    const [url, options] = lastCall();
    expect(url).toBe(`${API_BASE_URL}/recipes/7/comments`);
    expect(options.method).toBe("POST");
    expect(options.body).toBe(JSON.stringify({ body: "Yum" }));
  });

  it("deletes a comment", async () => {
    reply({});
    await deleteComment(9);
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/comments/9`);
    expect(lastCall()[1].method).toBe("DELETE");
  });

  it("shows the message the server sent when a call fails", async () => {
    reply({ error: "Nope" }, 400);
    await expect(setLike(7, true)).rejects.toThrow("Nope");
  });

  it("uses a general message when the failed reply has no message", async () => {
    replyWithoutJson(500);
    await expect(setLike(7, true)).rejects.toThrow("Something went wrong");
  });
});

describe("recipes", () => {
  const recipe = {
    name: "Jollof",
    description: "Rice",
    cuisineId: 1,
    categoryIds: [2],
    minutes: 40,
    isPublic: true,
    ingredients: [{ name: "Rice", quantity: 2, unit: "cup" }],
    steps: ["Cook it"],
  };

  it("creates a recipe", async () => {
    reply({ id: 11 });
    expect(await createRecipe(recipe)).toEqual({ id: 11 });
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/recipes`);
    expect(lastCall()[1].method).toBe("POST");
  });

  it("updates a recipe", async () => {
    reply({ id: 3 });
    expect(await updateRecipe(3, recipe)).toEqual({ id: 3 });
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/recipes/3`);
    expect(lastCall()[1].method).toBe("PUT");
  });

  it("deletes a recipe", async () => {
    reply({});
    await deleteRecipe(4);
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/recipes/4`);
    expect(lastCall()[1].method).toBe("DELETE");
  });

  it("loads the popular recipes", async () => {
    reply([{ id: 1 }]);
    expect(await getPopularRecipes()).toEqual([{ id: 1 }]);
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/recipes/popular`);
  });
});

describe("photos", () => {
  const file = new File(["x"], "dish.png", { type: "image/png" });

  it("uploads a photo and returns its address", async () => {
    reply({ url: "/api/photos/1" });
    expect(await uploadPhoto(file)).toBe("/api/photos/1");
    const [url, options] = lastCall();
    expect(url).toBe(`${API_BASE_URL}/photos`);
    expect(options.headers).toEqual({ "Content-Type": "image/png", Authorization: "Bearer tok" });
    expect(options.body).toBe(file);
  });

  it("shows the server message when the upload fails", async () => {
    reply({ error: "Too big" }, 413);
    await expect(uploadPhoto(file)).rejects.toThrow("Too big");
  });

  it("uses a general message when the failed upload has no message", async () => {
    replyWithoutJson(500);
    await expect(uploadPhoto(file)).rejects.toThrow("Could not upload the photo");
  });
});

describe("profile", () => {
  it("loads the profile", async () => {
    reply({ id: 1 });
    expect(await getProfile()).toEqual({ id: 1 });
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/users/me/profile`);
  });

  it("loads my recipes and my saved recipes", async () => {
    reply([{ id: 1 }]);
    expect(await getMyRecipes()).toEqual([{ id: 1 }]);
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/users/me/recipes`);

    reply([{ id: 2 }]);
    expect(await getSavedRecipes()).toEqual([{ id: 2 }]);
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/users/me/favourites`);
  });

  it("updates the profile", async () => {
    reply({ displayName: "Ada", bio: "Cook", avatarUrl: null });
    await updateProfile("Ada", "Cook");
    const [url, options] = lastCall();
    expect(url).toBe(`${API_BASE_URL}/users/me`);
    expect(options.method).toBe("PUT");
    expect(options.body).toBe(JSON.stringify({ displayName: "Ada", bio: "Cook" }));
  });

  it("keeps the saved user up to date", () => {
    localStorage.setItem("user", JSON.stringify({ id: 1, email: "a@b.com", displayName: "Ada" }));
    updateStoredUser({ displayName: "Ada L" });
    expect(getUser()?.displayName).toBe("Ada L");
    expect(getUser()?.email).toBe("a@b.com");
  });

  it("does nothing when nobody is signed in", () => {
    updateStoredUser({ displayName: "Ghost" });
    expect(getUser()).toBeNull();
  });
});

describe("categories", () => {
  it("loads the category tiles", async () => {
    reply({ cuisine: [] });
    expect(await getCategoryTiles()).toEqual({ cuisine: [] });
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/categories`);
  });

  it("says the tiles could not load", async () => {
    reply({}, 500);
    await expect(getCategoryTiles()).rejects.toThrow("Could not load the categories");
  });

  it("loads the category options", async () => {
    reply({ meal: [] });
    expect(await getCategoryOptions()).toEqual({ meal: [] });
    expect(lastCall()[0]).toBe(`${API_BASE_URL}/categories/options`);
  });

  it("says the options could not load", async () => {
    reply({}, 500);
    await expect(getCategoryOptions()).rejects.toThrow("Could not load the category options");
  });
});

describe("googleLogin", () => {
  it("sends the Google token to our server", async () => {
    reply({ token: "t", user: { id: 1 } });
    expect(await googleLogin("abc")).toEqual({ token: "t", user: { id: 1 } });
    const [url, options] = lastCall();
    expect(url).toBe(`${API_BASE_URL}/auth/google`);
    expect(options.body).toBe(JSON.stringify({ credential: "abc" }));
  });

  it("shows the error when the server refuses", async () => {
    reply({ error: "Could not sign in with Google" }, 401);
    await expect(googleLogin("bad")).rejects.toThrow("Could not sign in with Google");
  });
});
