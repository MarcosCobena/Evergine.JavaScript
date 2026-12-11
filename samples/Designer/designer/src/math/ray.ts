import { conjugate, rotate, type Quat } from "./rotation";
import { add, cross, divide, dot, multiply, normalize, scale, subtract, vec3, type Vec3 } from "./vector";

export interface Ray {
  readonly origin: Vec3;
  readonly direction: Vec3;
}

export interface Box {
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface Pose {
  readonly eye: Vec3;
  readonly target: Vec3;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
  /** Vertical field of view, in radians. */
  readonly fieldOfView: number;
}

const UP = vec3(0, 1, 0);

export const pointAt = (ray: Ray, distance: number): Vec3 => add(ray.origin, scale(ray.direction, distance));

/** The ray through a point of the view, in pixels from its top left corner. */
export function screenRay(pose: Pose, viewport: Viewport, px: number, py: number): Ray {
  const forward = normalize(subtract(pose.target, pose.eye));
  const right = normalize(cross(forward, UP));
  const up = cross(right, forward);
  const halfHeight = Math.tan(viewport.fieldOfView / 2);
  const halfWidth = halfHeight * (viewport.width / viewport.height);
  const nx = (2 * px) / viewport.width - 1;
  const ny = 1 - (2 * py) / viewport.height;
  const direction = normalize(add(forward, add(scale(right, nx * halfWidth), scale(up, ny * halfHeight))));
  return { origin: pose.eye, direction };
}

/** How far along the ray it meets the horizontal plane at that height, or null if it never does ahead. */
export function hitHorizontalPlane(ray: Ray, height: number): number | null {
  if (Math.abs(ray.direction.y) < 1e-9) {
    return null;
  }
  const distance = (height - ray.origin.y) / ray.direction.y;
  return distance >= 0 ? distance : null;
}

/** How far along the ray it enters the box, or null if it misses it. */
export function hitBox(ray: Ray, box: Box): number | null {
  let near = -Infinity;
  let far = Infinity;
  for (const axis of ["x", "y", "z"] as const) {
    const origin = ray.origin[axis];
    const direction = ray.direction[axis];
    if (Math.abs(direction) < 1e-12) {
      if (origin < box.min[axis] || origin > box.max[axis]) {
        return null;
      }
      continue;
    }
    const a = (box.min[axis] - origin) / direction;
    const b = (box.max[axis] - origin) / direction;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  if (near > far || far < 0) {
    return null;
  }
  return Math.max(near, 0);
}

/**
 * How far along the ray it enters a box that has been scaled, turned and moved, in that order, or null if it misses
 * it. The distance is along the original ray, so hits on different boxes compare.
 */
export function hitTransformedBox(ray: Ray, box: Box, position: Vec3, orientation: Quat, scaling: Vec3): number | null {
  const inverse = conjugate(orientation);
  const local: Ray = {
    origin: divide(rotate(inverse, subtract(ray.origin, position)), scaling),
    direction: divide(rotate(inverse, ray.direction), scaling),
  };
  const localDistance = hitBox(local, box);
  if (localDistance === null) {
    return null;
  }
  const hit = add(position, rotate(orientation, multiply(add(local.origin, scale(local.direction, localDistance)), scaling)));
  return dot(subtract(hit, ray.origin), ray.direction);
}
