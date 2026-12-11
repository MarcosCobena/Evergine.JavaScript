import { describe, expect, it } from "vitest";
import type { Shape } from "../src/model/design";
import { pick, placementOf } from "../src/model/placement";
import { vec3 } from "../src/math/vector";
import { expectVec3 } from "./helpers";

const centred = { min: vec3(-0.5, -0.5, -0.5), max: vec3(0.5, 0.5, 0.5) };
const standing = { min: vec3(-0.5, 0, -0.5), max: vec3(0.5, 1, 0.5) };

const shape = (overrides: Partial<Shape> = {}): Shape => ({
  id: "a", kind: "cube", position: vec3(), rotation: vec3(), size: vec3(2, 4, 2), color: "#ffffff", ...overrides,
});

describe("placementOf", () => {
  it("scales the mesh to the shape's size", () => {
    expectVec3(placementOf(shape(), centred).scaling, vec3(2, 4, 2));
  });

  it("rests a centred mesh on the work plane", () => {
    expectVec3(placementOf(shape(), centred).position, vec3(0, 2, 0));
  });

  it("rests a mesh whose origin is at its base on the work plane", () => {
    expectVec3(placementOf(shape({ position: vec3(1, 3, 1) }), standing).position, vec3(1, 3, 1));
  });

  it("turns a mesh about the centre of the shape", () => {
    const turned = placementOf(shape({ rotation: vec3(90, 0, 0) }), standing);
    expectVec3(turned.position, vec3(0, 2, -2));
  });
});

describe("pick", () => {
  const down = { origin: vec3(0, 10, 0), direction: vec3(0, -1, 0) };
  const boxOf = () => centred;

  it("picks the nearest shape the ray meets", () => {
    const low = shape({ id: "low" });
    const high = shape({ id: "high", position: vec3(0, 4, 0) });
    expect(pick(down, [low, high], boxOf)).toMatchObject({ shape: high, distance: 2 });
  });

  it("picks nothing when the ray misses every shape", () => {
    expect(pick(down, [shape({ position: vec3(5, 0, 0) })], boxOf)).toBeNull();
  });
});
