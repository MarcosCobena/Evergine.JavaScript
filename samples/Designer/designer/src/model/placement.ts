import type { Box, Ray } from "../math/ray";
import { hitTransformedBox } from "../math/ray";
import { fromEulerDegrees, rotate, type Quat } from "../math/rotation";
import { add, divide, multiply, scale, subtract, vec3, type Vec3 } from "../math/vector";
import type { Shape } from "./design";

/** Where an entity goes for its mesh, whose own bounds are box, to fill a shape. */
export interface Placement {
  readonly position: Vec3;
  readonly orientation: Quat;
  readonly scaling: Vec3;
}

export function placementOf(shape: Shape, box: Box): Placement {
  const extent = subtract(box.max, box.min);
  const scaling = divide(shape.size, extent);
  const orientation = fromEulerDegrees(shape.rotation);
  const centre = add(shape.position, vec3(0, shape.size.y / 2, 0));
  const meshCentre = multiply(scale(add(box.min, box.max), 0.5), scaling);
  return { position: subtract(centre, rotate(orientation, meshCentre)), orientation, scaling };
}

/** The shape the ray meets first, with how far along it, or null if it meets none. */
export function pick(
  ray: Ray,
  shapes: readonly Shape[],
  boxOf: (shape: Shape) => Box,
): { shape: Shape; distance: number } | null {
  let nearest: { shape: Shape; distance: number } | null = null;
  for (const shape of shapes) {
    const box = boxOf(shape);
    const { position, orientation, scaling } = placementOf(shape, box);
    const distance = hitTransformedBox(ray, box, position, orientation, scaling);
    if (distance !== null && (nearest === null || distance < nearest.distance)) {
      nearest = { shape, distance };
    }
  }
  return nearest;
}
