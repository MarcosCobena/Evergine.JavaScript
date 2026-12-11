import type { Box } from "../math/ray";
import type { Quat } from "../math/rotation";
import { vec3, type Vec3 } from "../math/vector";

export const toVector3 = (v: Vec3): Evergine.Vector3 => new Evergine.Vector3(v.x, v.y, v.z);

export const toQuaternion = (q: Quat): Evergine.Quaternion => new Evergine.Quaternion(q.x, q.y, q.z, q.w);

interface WireBox {
  min: Vec3;
  max: Vec3;
}

export const toBox = (box: WireBox): Box => ({
  min: vec3(box.min.x, box.min.y, box.min.z),
  max: vec3(box.max.x, box.max.y, box.max.z),
});
