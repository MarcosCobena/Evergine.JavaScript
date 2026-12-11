import { cross, scale, add, vec3, type Vec3 } from "./vector";

export interface Quat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

const DEGREES = Math.PI / 180;

const axisAngle = (axis: Vec3, radians: number): Quat => {
  const s = Math.sin(radians / 2);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(radians / 2) };
};

export const multiplyQuat = (a: Quat, b: Quat): Quat => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});

export const conjugate = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

/** Turns about Y, then X, then Z, all in degrees: yaw, pitch and roll, as Evergine composes them. */
export const fromEulerDegrees = (degrees: Vec3): Quat =>
  multiplyQuat(
    multiplyQuat(axisAngle(vec3(0, 1, 0), degrees.y * DEGREES), axisAngle(vec3(1, 0, 0), degrees.x * DEGREES)),
    axisAngle(vec3(0, 0, 1), degrees.z * DEGREES),
  );

export const rotate = (q: Quat, v: Vec3): Vec3 => {
  const u = vec3(q.x, q.y, q.z);
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q.w)), cross(u, t));
};
