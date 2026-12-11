import { describe, expect, it } from "vitest";
import { hitBox, hitHorizontalPlane, hitTransformedBox, pointAt, screenRay } from "../src/math/ray";
import { fromEulerDegrees } from "../src/math/rotation";
import { normalize, vec3 } from "../src/math/vector";
import { expectVec3 } from "./helpers";

const unitBox = { min: vec3(-0.5, -0.5, -0.5), max: vec3(0.5, 0.5, 0.5) };
const identity = fromEulerDegrees(vec3());

describe("screenRay", () => {
  const pose = { eye: vec3(0, 0, 10), target: vec3() };
  const viewport = { width: 200, height: 100, fieldOfView: Math.PI / 2 };

  it("goes straight to the target from the centre of the view", () => {
    const ray = screenRay(pose, viewport, 100, 50);
    expectVec3(ray.origin, pose.eye);
    expectVec3(ray.direction, vec3(0, 0, -1));
  });

  it("goes up at the top edge by half the vertical field of view", () => {
    expectVec3(screenRay(pose, viewport, 100, 0).direction, normalize(vec3(0, 1, -1)));
  });

  it("goes right at the right edge by the aspect ratio", () => {
    expectVec3(screenRay(pose, viewport, 200, 50).direction, normalize(vec3(2, 0, -1)));
  });
});

describe("hitHorizontalPlane", () => {
  it("meets the plane below a ray going down", () => {
    const ray = { origin: vec3(0, 5, 0), direction: normalize(vec3(1, -1, 0)) };
    expectVec3(pointAt(ray, hitHorizontalPlane(ray, 0)!), vec3(5, 0, 0));
  });

  it("misses a plane behind the ray", () => {
    expect(hitHorizontalPlane({ origin: vec3(0, 5, 0), direction: vec3(0, 1, 0) }, 0)).toBeNull();
  });

  it("misses a plane parallel to the ray", () => {
    expect(hitHorizontalPlane({ origin: vec3(0, 5, 0), direction: vec3(1, 0, 0) }, 0)).toBeNull();
  });
});

describe("hitBox", () => {
  it("enters the box at its near face", () => {
    expect(hitBox({ origin: vec3(0, 0, 5), direction: vec3(0, 0, -1) }, unitBox)).toBeCloseTo(4.5);
  });

  it("misses a box to the side", () => {
    expect(hitBox({ origin: vec3(2, 0, 5), direction: vec3(0, 0, -1) }, unitBox)).toBeNull();
  });

  it("misses a box behind the ray", () => {
    expect(hitBox({ origin: vec3(0, 0, 5), direction: vec3(0, 0, 1) }, unitBox)).toBeNull();
  });

  it("hits at once from inside", () => {
    expect(hitBox({ origin: vec3(), direction: vec3(1, 0, 0) }, unitBox)).toBe(0);
  });
});

describe("hitTransformedBox", () => {
  const ray = { origin: vec3(0, 0, 10), direction: vec3(0, 0, -1) };

  it("follows the box where it was moved", () => {
    expect(hitTransformedBox(ray, unitBox, vec3(0, 0, 2), identity, vec3(1, 1, 1))).toBeCloseTo(7.5);
    expect(hitTransformedBox(ray, unitBox, vec3(3, 0, 0), identity, vec3(1, 1, 1))).toBeNull();
  });

  it("measures the distance in world units when the box is scaled", () => {
    expect(hitTransformedBox(ray, unitBox, vec3(), identity, vec3(1, 1, 4))).toBeCloseTo(8);
  });

  it("follows the box where it was turned", () => {
    const longX = vec3(6, 1, 1);
    const side = { origin: vec3(0, 0, 10), direction: vec3(0, 0, -1) };
    expect(hitTransformedBox({ ...side, origin: vec3(2, 0, 10) }, unitBox, vec3(), identity, longX)).toBeCloseTo(9.5);
    expect(hitTransformedBox({ ...side, origin: vec3(2, 0, 10) }, unitBox, vec3(), fromEulerDegrees(vec3(0, 90, 0)), longX)).toBeNull();
    expect(hitTransformedBox(side, unitBox, vec3(), fromEulerDegrees(vec3(0, 90, 0)), longX)).toBeCloseTo(7);
  });
});
