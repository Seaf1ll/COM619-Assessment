import { describe, expect, it } from "vitest";
import { exampleUnit, unitOptions } from "../../src/units";

describe("unit suggestions", () => {
  it("offers metric units to metric users", () => {
    const list = unitOptions("metric");
    expect(list).toContain("g");
    expect(list).toContain("ml");
    expect(list).not.toContain("oz");
  });

  it("offers imperial units to imperial users", () => {
    const list = unitOptions("imperial");
    expect(list).toContain("oz");
    expect(list).toContain("cup");
    expect(list).not.toContain("kg");
  });

  it("offers spoon measures to everyone", () => {
    expect(unitOptions("metric")).toContain("tsp");
    expect(unitOptions("imperial")).toContain("tbsp");
  });

  it("shows a matching example in the empty unit box", () => {
    expect(exampleUnit("metric")).toBe("g");
    expect(exampleUnit("imperial")).toBe("oz");
  });
});
