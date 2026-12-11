import type { Pose } from "../math/ray";
import { add, cross, normalize, scale, subtract, vec3, type Vec3 } from "../math/vector";

/** A camera that turns around a target, as in Tinkercad. Angles are in radians. */
export interface Orbit {
  readonly target: Vec3;
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
}

export const MIN_PITCH = 0.05;
export const MAX_PITCH = Math.PI / 2 - 0.05;
export const MIN_DISTANCE = 2;
export const MAX_DISTANCE = 80;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export function poseOf(orbit: Orbit): Pose {
  const offset = vec3(
    Math.cos(orbit.pitch) * Math.sin(orbit.yaw),
    Math.sin(orbit.pitch),
    Math.cos(orbit.pitch) * Math.cos(orbit.yaw),
  );
  return { eye: add(orbit.target, scale(offset, orbit.distance)), target: orbit.target };
}

/** Turns around the target; dx and dy are in radians. The camera never goes below the work plane or over the top. */
export const turn = (orbit: Orbit, dx: number, dy: number): Orbit => ({
  ...orbit,
  yaw: orbit.yaw - dx,
  pitch: clamp(orbit.pitch + dy, MIN_PITCH, MAX_PITCH),
});

/** Moves the target across the view, in world units: right and up as the camera sees them. */
export function pan(orbit: Orbit, right: number, up: number): Orbit {
  const pose = poseOf(orbit);
  const forward = normalize(subtract(pose.target, pose.eye));
  const sideways = normalize(cross(forward, vec3(0, 1, 0)));
  const upwards = cross(sideways, forward);
  return { ...orbit, target: add(orbit.target, add(scale(sideways, -right), scale(upwards, -up))) };
}

/** Gets closer for a factor under one and farther for one over it. */
export const zoom = (orbit: Orbit, factor: number): Orbit => ({
  ...orbit,
  distance: clamp(orbit.distance * factor, MIN_DISTANCE, MAX_DISTANCE),
});
