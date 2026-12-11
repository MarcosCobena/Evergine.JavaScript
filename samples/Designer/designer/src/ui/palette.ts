import { DUPLICATE_OFFSET, SNAP_STEP } from "../input/controller";
import { snap } from "../math/grid";
import { add, vec3, type Vec3 } from "../math/vector";
import { SHAPE_KINDS, type Design, type ShapeKind } from "../model/design";
import type { CameraRig } from "../view/camera";

const LABELS: Record<ShapeKind, string> = {
  cube: "Box",
  sphere: "Sphere",
  cylinder: "Cylinder",
  cone: "Cone",
  torus: "Torus",
  pyramid: "Pyramid",
  capsule: "Capsule",
};

const SIZES: Record<ShapeKind, Vec3> = {
  cube: vec3(2, 2, 2),
  sphere: vec3(2, 2, 2),
  cylinder: vec3(2, 2, 2),
  cone: vec3(2, 2, 2),
  torus: vec3(3, 0.75, 3),
  pyramid: vec3(2, 2, 2),
  capsule: vec3(1.5, 3, 1.5),
};

const COLORS = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#00897b"];

/** The shapes to add: each one lands where the camera looks, on the first free spot of the grid. */
export function createPalette(container: HTMLElement, design: Design, camera: CameraRig): void {
  let added = 0;

  for (const kind of SHAPE_KINDS) {
    const button = document.createElement("button");
    button.className = `shape-button shape-${kind}`;
    button.innerHTML = `<span class="icon"></span><span>${LABELS[kind]}</span>`;
    button.addEventListener("click", () => {
      const target = camera.orbit.target;
      let at = vec3(snap(target.x, SNAP_STEP), 0, snap(target.z, SNAP_STEP));
      while (design.all.some((shape) => shape.position.x === at.x && shape.position.z === at.z)) {
        at = add(at, DUPLICATE_OFFSET);
      }
      const shape = design.add(kind, at, SIZES[kind], COLORS[added++ % COLORS.length]);
      design.select(shape.id);
    });
    container.appendChild(button);
  }
}
