import { describe, expect, it } from "vitest";
import { snap } from "../src/math/grid";

describe("snap", () => {
  it("rounds to the nearest step", () => {
    expect(snap(1.26, 0.5)).toBe(1.5);
    expect(snap(-0.74, 0.5)).toBe(-0.5);
  });

  it("leaves the value alone with no step", () => {
    expect(snap(1.26, 0)).toBe(1.26);
  });
});
