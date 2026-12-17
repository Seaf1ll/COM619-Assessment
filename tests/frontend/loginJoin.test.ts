import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  saveSession: vi.fn(),
}));
vi.mock("../../src/api", () => api);

const loginPage = `
  <form id="login-form">
    <input name="email" />
    <input name="password" />
    <p id="form-error"></p>
    <button type="submit">Sign In</button>
  </form>`;

const joinPage = `
  <form id="join-form">
    <input name="fullName" />
    <input name="email" />
    <input name="password" />
    <input name="confirmPassword" />
    <p id="form-error"></p>
    <button type="submit">Join Free</button>
  </form>`;

// Types values into the inputs by their name.
function fill(form: HTMLFormElement, values: Record<string, string>) {
  for (const [name, value] of Object.entries(values)) {
    (form.elements.namedItem(name) as HTMLInputElement).value = value;
  }
}

// Sends a submit like a real click would (and lets the page cancel it).
function submit(form: HTMLFormElement) {
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

// A promise we settle by hand, so we can test "while it is still loading".
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let fakeLocation: { href: string };

beforeEach(() => {
  vi.resetAllMocks();
  vi.resetModules();
  fakeLocation = { href: "" };
  vi.stubGlobal("location", fakeLocation);
  document.body.innerHTML = "";
});

describe("login page", () => {
  async function load() {
    document.body.innerHTML = loginPage;
    await import("../../src/login");
    return {
      form: document.querySelector<HTMLFormElement>("#login-form")!,
      error: document.querySelector<HTMLElement>("#form-error")!,
      button: document.querySelector<HTMLButtonElement>("button")!,
    };
  }

  it("signs in, saves the session and goes to the home page", async () => {
    const { form } = await load();
    const result = { token: "t", user: { displayName: "Ada" } };
    api.login.mockResolvedValue(result);

    fill(form, { email: "ada@example.com", password: "password123" });
    submit(form);

    await vi.waitFor(() => expect(fakeLocation.href).toBe("index.html"));
    expect(api.saveSession).toHaveBeenCalledWith(result);
  });

  it("trims spaces around the email before sending", async () => {
    const { form } = await load();
    api.login.mockResolvedValue({});

    fill(form, { email: "  ada@example.com  ", password: "password123" });
    submit(form);

    await vi.waitFor(() => expect(api.login).toHaveBeenCalled());
    expect(api.login).toHaveBeenCalledWith("ada@example.com", "password123");
  });

  it("shows the server's message when sign in fails", async () => {
    const { form, error } = await load();
    api.login.mockRejectedValue(new Error("Invalid email or password"));

    fill(form, { email: "ada@example.com", password: "wrong" });
    submit(form);

    await vi.waitFor(() =>
      expect(error.textContent).toBe("Invalid email or password"),
    );
    expect(api.saveSession).not.toHaveBeenCalled();
    expect(fakeLocation.href).toBe("");
  });

  it("shows a general message when the error is not a normal Error", async () => {
    const { form, error } = await load();
    api.login.mockRejectedValue("boom");

    submit(form);

    await vi.waitFor(() => expect(error.textContent).toBe("Could not sign in"));
  });

  it("ignores a second submit while the first is still running", async () => {
    // This is the double click guard.
    const { form, button } = await load();
    const pending = deferred<unknown>();
    api.login.mockReturnValue(pending.promise);

    submit(form);
    submit(form);

    expect(api.login).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe("Signing in...");

    pending.reject(new Error("nope"));
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(button.textContent).toBe("Sign In");
  });
});

describe("join page", () => {
  async function load() {
    document.body.innerHTML = joinPage;
    await import("../../src/join");
    return {
      form: document.querySelector<HTMLFormElement>("#join-form")!,
      error: document.querySelector<HTMLElement>("#form-error")!,
      button: document.querySelector<HTMLButtonElement>("button")!,
    };
  }

  const valid = {
    fullName: "  Ada Lovelace ",
    email: " ada@example.com ",
    password: "password123",
    confirmPassword: "password123",
  };

  it("rejects a password shorter than 8 characters", async () => {
    const { form, error } = await load();

    fill(form, { ...valid, password: "short", confirmPassword: "short" });
    submit(form);

    expect(error.textContent).toBe("Password must be at least 8 characters");
    expect(api.register).not.toHaveBeenCalled();
  });

  it("rejects passwords that do not match", async () => {
    const { form, error } = await load();

    fill(form, { ...valid, confirmPassword: "different123" });
    submit(form);

    expect(error.textContent).toBe("Passwords do not match");
    expect(api.register).not.toHaveBeenCalled();
  });

  it("creates the account, saves the session and goes to the home page", async () => {
    const { form } = await load();
    const result = { token: "t", user: { displayName: "Ada Lovelace" } };
    api.register.mockResolvedValue(result);

    fill(form, valid);
    submit(form);

    await vi.waitFor(() => expect(fakeLocation.href).toBe("index.html"));
    // Name and email are trimmed, the password is sent as typed.
    expect(api.register).toHaveBeenCalledWith(
      "Ada Lovelace",
      "ada@example.com",
      "password123",
    );
    expect(api.saveSession).toHaveBeenCalledWith(result);
  });

  it("shows the server's message when the email is already used", async () => {
    const { form, error } = await load();
    api.register.mockRejectedValue(new Error("Email already registered"));

    fill(form, valid);
    submit(form);

    await vi.waitFor(() =>
      expect(error.textContent).toBe("Email already registered"),
    );
    expect(api.saveSession).not.toHaveBeenCalled();
  });

  it("clears the old error when the form is submitted again", async () => {
    const { form, error } = await load();

    fill(form, { ...valid, confirmPassword: "different123" });
    submit(form);
    expect(error.textContent).toBe("Passwords do not match");

    api.register.mockResolvedValue({});
    fill(form, valid);
    submit(form);

    expect(error.textContent).toBe("");
  });

  it("ignores a second submit while the first is still running", async () => {
    const { form, button } = await load();
    const pending = deferred<unknown>();
    api.register.mockReturnValue(pending.promise);

    fill(form, valid);
    submit(form);
    submit(form);

    expect(api.register).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe("Creating account...");

    pending.reject(new Error("nope"));
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(button.textContent).toBe("Join Free");
  });
});
