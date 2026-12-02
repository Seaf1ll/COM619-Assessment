import { describe, it, expect } from "vitest";
import { el, formatDate, formatMonth } from "../../src/dom";

describe("el", () => {
  it("makes an element with a class and text", () => {
    const node = el("p", "note", "Hello");

    expect(node.tagName).toBe("P");
    expect(node.className).toBe("note");
    expect(node.textContent).toBe("Hello");
  });

  it("leaves the class and text empty when they are not given", () => {
    const node = el("div");

    expect(node.className).toBe("");
    expect(node.textContent).toBe("");
  });

  it("shows html in the text as plain text", () => {
    const node = el("p", undefined, "<b>hi</b>");

    expect(node.querySelector("b")).toBeNull();
    expect(node.textContent).toBe("<b>hi</b>");
  });
});

describe("formatDate", () => {
  it("writes the day, month and year", () => {
    expect(formatDate("2026-11-21T12:00:00.000Z")).toBe("21 November 2026");
  });
});

describe("formatMonth", () => {
  it("writes the month and year", () => {
    expect(formatMonth("2026-11-21T12:00:00.000Z")).toBe("November 2026");
  });
});
