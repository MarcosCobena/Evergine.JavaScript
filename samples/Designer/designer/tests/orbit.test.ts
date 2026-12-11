import { describe, expect, it } from "vitest";
import { MAX_DISTANCE, MAX_PITCH, MIN_PITCH, pan, poseOf, turn, zoom, type Orbit } from "../src/input/orbit";
import { length, subtract, vec3 } from "../src/math/vector";
import { expectVec3 } from "./helpers";

const orbit: Orbit = { target: vec3(), yaw: 0, pitch: 0, distance: 10 };

describe("orbit", () => {
  it("looks at the target from its distance", () => {
    const pose = poseOf({ ...orbit, pitch: 0.7, yaw: 1.2 });
    expectVec3(pose.target, orbit.target);
    expect(length(subtract(pose.eye, pose.target))).toBeCloseTo(10);
  });

  it("sits on +z with no yaw nor pitch, and on +x with a quarter turn of yaw", () => {
    expectVec3(poseOf(orbit).eye, vec3(0, 0, 10));
    expectVec3(poseOf({ ...orbit, yaw: Math.PI / 2 }).eye, vec3(10, 0, 0));
  });

  it("never goes under the work plane nor over the top", () => {
    expect(turn(orbit, 0, -5).pitch).toBe(MIN_PITCH);
    expect(turn(orbit, 0, 5).pitch).toBe(MAX_PITCH);
  });

  it("keeps its distance between limits when zooming", () => {
    expect(zoom(orbit, 0.5).distance).toBe(5);
    expect(zoom(orbit, 100).distance).toBe(MAX_DISTANCE);
  });

  it("pans across the view: dragging right moves the target left", () => {
    expectVec3(pan(orbit, 1, 0).target, vec3(-1, 0, 0));
    expectVec3(pan(orbit, 0, 1).target, vec3(0, -1, 0));
  });
});
