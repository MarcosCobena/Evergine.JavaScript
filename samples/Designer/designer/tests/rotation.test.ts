import { describe, expect, it } from "vitest";
import { conjugate, fromEulerDegrees, multiplyQuat, rotate } from "../src/math/rotation";
import { vec3 } from "../src/math/vector";
import { expectVec3 } from "./helpers";

describe("rotation", () => {
  it("leaves vectors alone with no rotation", () => {
    expectVec3(rotate(fromEulerDegrees(vec3()), vec3(1, 2, 3)), vec3(1, 2, 3));
  });

  it("turns x into -z with 90 degrees about y", () => {
    expectVec3(rotate(fromEulerDegrees(vec3(0, 90, 0)), vec3(1, 0, 0)), vec3(0, 0, -1));
  });

  it("turns y into z with 90 degrees about x", () => {
    expectVec3(rotate(fromEulerDegrees(vec3(90, 0, 0)), vec3(0, 1, 0)), vec3(0, 0, 1));
  });

  it("applies roll first, then pitch, then yaw", () => {
    const q = fromEulerDegrees(vec3(90, 90, 90));
    const stepByStep = rotate(fromEulerDegrees(vec3(0, 90, 0)), rotate(fromEulerDegrees(vec3(90, 0, 0)), rotate(fromEulerDegrees(vec3(0, 0, 90)), vec3(1, 0, 0))));
    expectVec3(rotate(q, vec3(1, 0, 0)), stepByStep);
  });

  it("undoes a rotation with its conjugate", () => {
    const q = fromEulerDegrees(vec3(30, 45, 60));
    const identity = multiplyQuat(q, conjugate(q));
    expect(identity.w).toBeCloseTo(1);
    expectVec3(rotate(conjugate(q), rotate(q, vec3(1, 2, 3))), vec3(1, 2, 3));
  });
});
