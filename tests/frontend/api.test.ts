import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  deleteRecipe,
  getProfile,
  getUser,
  logout,
  saveSession,
  updateProfile,
  updateStoredUser,
} from "../../src/api";

const user = { id: 1, email: "ann@example.com", displayName: "Ann" };

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

function mockFetch(response: object) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("getUser", () => {
  it("returns null when nobody is signed in", () => {
    expect(getUser()).toBeNull();
  });

  it("returns the saved user", () => {
    saveSession({ token: "abc", user });
    expect(getUser()?.displayName).toBe("Ann");
  });

  it("returns null when the saved text is broken", () => {
    localStorage.setItem("user", "{not json");
    expect(getUser()).toBeNull();
  });
});

describe("saveSession", () => {
  it("saves the token and the user", () => {
    saveSession({ token: "abc", user });

    expect(localStorage.getItem("token")).toBe("abc");
    expect(JSON.parse(localStorage.getItem("user")!)).toEqual(user);
  });
});

describe("updateStoredUser", () => {
  it("changes the name and keeps the rest", () => {
    saveSession({ token: "abc", user });
    updateStoredUser({ displayName: "Ann Cook" });

    expect(getUser()?.displayName).toBe("Ann Cook");
    expect(getUser()?.email).toBe("ann@example.com");
  });

  it("does nothing when nobody is signed in", () => {
    updateStoredUser({ displayName: "Ghost" });
    expect(localStorage.getItem("user")).toBeNull();
  });
});

describe("logout", () => {
  it("clears the saved token and user", async () => {
    saveSession({ token: "abc", user });
    mockFetch({ ok: true });

    await logout();

    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("tells the server, with the token", async () => {
    saveSession({ token: "abc", user });
    const fetchMock = mockFetch({ ok: true });

    await logout();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/auth/logout");
    expect(options.headers.Authorization).toBe("Bearer abc");
  });

  it("still clears the browser when the server cannot be reached", async () => {
    saveSession({ token: "abc", user });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    await logout().catch(() => {});

    expect(localStorage.getItem("token")).toBeNull();
  });
});

describe("requests", () => {
  it("deleteRecipe sends DELETE with the token", async () => {
    saveSession({ token: "abc", user });
    const fetchMock = mockFetch({ ok: true });

    await deleteRecipe(5);

    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/recipes/5");
    expect(options.method).toBe("DELETE");
    expect(options.headers.Authorization).toBe("Bearer abc");
  });

  it("updateProfile sends the new name and bio as JSON", async () => {
    saveSession({ token: "abc", user });
    const fetchMock = mockFetch({
      ok: true,
      json: async () => ({ displayName: "A", bio: "B" }),
    });

    const result = await updateProfile("A", "B");

    const [, options] = fetchMock.mock.calls[0];
    expect(options.method).toBe("PUT");
    expect(options.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(options.body)).toEqual({ displayName: "A", bio: "B" });
    expect(result.displayName).toBe("A");
  });

  it("throws the server's message when a request fails", async () => {
    mockFetch({ ok: false, json: async () => ({ error: "Please sign in" }) });

    await expect(getProfile()).rejects.toThrow("Please sign in");
  });
});
