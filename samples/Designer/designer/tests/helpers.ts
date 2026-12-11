import { expect } from "vitest";
import type { Vec3 } from "../src/math/vector";

export function expectVec3(actual: Vec3, expected: Vec3): void {
  expect(actual.x).toBeCloseTo(expected.x);
  expect(actual.y).toBeCloseTo(expected.y);
  expect(actual.z).toBeCloseTo(expected.z);
}
