import { describe, it, expect, vi, afterEach } from "vitest";
import { photoSrc, uploadPhoto } from "../../src/api";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("photoSrc", () => {
  it("adds the server address to an uploaded photo", () => {
    expect(photoSrc("/api/photos/5")).toBe(
      "http://localhost:3000/api/photos/5",
    );
  });

  it("leaves old photo paths alone", () => {
    expect(photoSrc("assets/recipes/pad-thai.jpg")).toBe(
      "assets/recipes/pad-thai.jpg",
    );
  });

  it("leaves full web links alone", () => {
    expect(photoSrc("https://example.com/dish.jpg")).toBe(
      "https://example.com/dish.jpg",
    );
  });
});

describe("uploadPhoto", () => {
  it("sends the file with the login token and returns the address", async () => {
    localStorage.setItem("token", "abc");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ url: "/api/photos/5" }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["x"], "dish.png", { type: "image/png" });

    const url = await uploadPhoto(file);

    expect(url).toBe("/api/photos/5");
    const [address, options] = fetchMock.mock.calls[0];
    expect(address).toBe("http://localhost:3000/api/photos");
    expect(options.method).toBe("POST");
    expect(options.headers["Content-Type"]).toBe("image/png");
    expect(options.headers.Authorization).toBe("Bearer abc");
    expect(options.body).toBe(file);
  });

  it("throws the server's message when the upload fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: "That image is over 1 MB" }),
      }),
    );
    const file = new File(["x"], "dish.png", { type: "image/png" });

    await expect(uploadPhoto(file)).rejects.toThrow("That image is over 1 MB");
  });
});
