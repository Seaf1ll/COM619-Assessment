import { describe, it, expect, vi, beforeEach } from "vitest";
import { setupGoogleButton } from "../../src/google";
import { googleLogin, saveSession } from "../../src/api";

// The real api file talks to the server, so the tests swap it for fakes.
vi.mock("../../src/api", () => ({
  googleLogin: vi.fn(),
  saveSession: vi.fn(),
}));

type Callback = (response: { credential: string }) => void;

const session = { token: "t", user: { id: 1, email: "ada@example.com", displayName: "Ada" } };
let sendToken: Callback;
const renderButton = vi.fn();
let container: HTMLElement;
let errorBox: HTMLElement;

// Puts a pretend Google on the page, where the real one would be.
function installFakeGoogle() {
  (window as unknown as { google: unknown }).google = {
    accounts: {
      id: {
        initialize: vi.fn((options: { callback: Callback }) => {
          sendToken = options.callback;
        }),
        renderButton,
      },
    },
  };
}

function googleScript(): HTMLScriptElement {
  return document.head.querySelector<HTMLScriptElement>("script[src*='accounts.google.com']")!;
}

beforeEach(() => {
  vi.clearAllMocks();
  delete (window as unknown as { google?: unknown }).google;
  document.head.querySelectorAll("script").forEach((script) => script.remove());
  container = document.createElement("div");
  errorBox = document.createElement("p");
});

describe("Google sign in button", () => {
  it("draws the button when Google is already loaded", async () => {
    installFakeGoogle();
    await setupGoogleButton(container, errorBox, "signin_with");
    expect(renderButton).toHaveBeenCalledWith(
      container,
      expect.objectContaining({ text: "signin_with" }),
    );
  });

  it("saves the session when Google sends a token", async () => {
    installFakeGoogle();
    vi.mocked(googleLogin).mockResolvedValue(session);
    await setupGoogleButton(container, errorBox, "signup_with");

    sendToken({ credential: "abc" });

    await vi.waitFor(() => expect(saveSession).toHaveBeenCalledWith(session));
    expect(googleLogin).toHaveBeenCalledWith("abc");
  });

  it("shows the error when our server refuses the token", async () => {
    installFakeGoogle();
    vi.mocked(googleLogin).mockRejectedValue(new Error("Could not sign in with Google"));
    await setupGoogleButton(container, errorBox, "signin_with");

    sendToken({ credential: "bad" });

    await vi.waitFor(() => expect(errorBox.textContent).toBe("Could not sign in with Google"));
    expect(saveSession).not.toHaveBeenCalled();
  });

  it("loads the Google script and then draws the button", async () => {
    const pending = setupGoogleButton(container, errorBox, "signin_with");
    installFakeGoogle();
    googleScript().dispatchEvent(new Event("load"));
    await pending;
    expect(renderButton).toHaveBeenCalled();
  });

  it("shows a message when the Google script cannot be loaded", async () => {
    const pending = setupGoogleButton(container, errorBox, "signin_with");
    googleScript().dispatchEvent(new Event("error"));
    await pending;
    expect(errorBox.textContent).toBe("Could not load Google sign in");
  });

  it("shows a message when the script loads but Google is missing", async () => {
    const pending = setupGoogleButton(container, errorBox, "signin_with");
    googleScript().dispatchEvent(new Event("load"));
    await pending;
    expect(errorBox.textContent).toBe("Google sign in is not available");
  });
});
