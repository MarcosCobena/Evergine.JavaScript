import { snap } from "../math/grid";
import { hitHorizontalPlane, pointAt, screenRay, type Ray } from "../math/ray";
import { add, subtract, vec3, type Vec3 } from "../math/vector";
import type { Design } from "../model/design";
import { pick } from "../model/placement";
import type { CameraRig } from "../view/camera";
import type { ShapesView } from "../view/shapes";
import { pan, turn, zoom } from "./orbit";

export const SNAP_STEP = 0.5;
export const DUPLICATE_OFFSET = vec3(1, 0, 1);
const TURN_PER_PIXEL = 0.008;

type Gesture =
  | { kind: "move"; id: string; height: number; grabbed: Vec3; start: Vec3 }
  | { kind: "turn" | "pan"; x: number; y: number };

/**
 * Turns the mouse and the keyboard into changes to the design and the camera, with the DOM's own events: the left
 * button selects and drags shapes over the work plane, the right one turns the camera, the right with Shift or the
 * middle one pans it, and the wheel zooms.
 */
export function connectInput(canvas: HTMLCanvasElement, design: Design, shapes: ShapesView, camera: CameraRig): void {
  let gesture: Gesture | null = null;

  const rayAt = (event: MouseEvent): Ray =>
    screenRay(camera.pose, { width: canvas.clientWidth, height: canvas.clientHeight, fieldOfView: camera.fieldOfView }, event.offsetX, event.offsetY);

  const onPlane = (ray: Ray, height: number): Vec3 | null => {
    const distance = hitHorizontalPlane(ray, height);
    return distance === null ? null : pointAt(ray, distance);
  };

  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  canvas.addEventListener("pointerdown", (event) => {
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);

    if (event.button === 1 || (event.button === 2 && event.shiftKey)) {
      gesture = { kind: "pan", x: event.clientX, y: event.clientY };
      return;
    }
    if (event.button === 2) {
      gesture = { kind: "turn", x: event.clientX, y: event.clientY };
      return;
    }
    if (event.button !== 0) {
      return;
    }

    const ray = rayAt(event);
    const hit = pick(ray, design.all, (shape) => shapes.boxOf(shape));
    if (!hit) {
      design.select(null);
      return;
    }
    design.select(hit.shape.id);
    const height = hit.shape.position.y;
    const grabbed = onPlane(ray, height) ?? pointAt(ray, hit.distance);
    gesture = { kind: "move", id: hit.shape.id, height, grabbed, start: hit.shape.position };
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!gesture) {
      return;
    }
    if (gesture.kind === "move") {
      const point = onPlane(rayAt(event), gesture.height);
      if (!point) {
        return;
      }
      const moved = add(gesture.start, subtract(point, gesture.grabbed));
      const position = vec3(snap(moved.x, SNAP_STEP), gesture.start.y, snap(moved.z, SNAP_STEP));
      const current = design.get(gesture.id)!.position;
      if (position.x !== current.x || position.z !== current.z) {
        design.update(gesture.id, { position });
      }
      return;
    }

    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    if (gesture.kind === "turn") {
      camera.orbit = turn(camera.orbit, dx * TURN_PER_PIXEL, dy * TURN_PER_PIXEL);
    } else {
      const unitsPerPixel = (2 * camera.orbit.distance * Math.tan(camera.fieldOfView / 2)) / canvas.clientHeight;
      camera.orbit = pan(camera.orbit, dx * unitsPerPixel, -dy * unitsPerPixel);
    }
  });

  const end = (event: PointerEvent) => {
    gesture = null;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      camera.orbit = zoom(camera.orbit, Math.exp(event.deltaY * 0.001));
    },
    { passive: false },
  );

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
      return;
    }
    const selected = design.selected;
    if (event.key === "Escape") {
      design.select(null);
    } else if (selected && (event.key === "Delete" || event.key === "Backspace")) {
      event.preventDefault();
      design.remove(selected.id);
    } else if (selected && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") {
      event.preventDefault();
      design.duplicate(selected.id, DUPLICATE_OFFSET);
    }
  });
}
