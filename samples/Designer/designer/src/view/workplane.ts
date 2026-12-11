import type { EngineTypes } from "../engine/types";
import { vec3 } from "../math/vector";
import { Bar } from "./bars";
import type { Materials } from "./materials";

export const WORKPLANE_SIZE = 20;
const LINE_STEP = 1;
const MAJOR_EVERY = 5;
const LINE_WIDTH = 0.02;

/** The blue work plane with its grid, in which every shape rests, as in Tinkercad. */
export function addWorkplane(types: EngineTypes, scene: Evergine.Scene, materials: Materials): void {
  const root = new types.Entity("Workplane").addComponent(new types.Transform3D());
  const half = WORKPLANE_SIZE / 2;

  root.addChild(new Bar(types, "Plane", materials.litColor("#dbe9f6")).set(vec3(0, -0.05, 0), vec3(WORKPLANE_SIZE, 0.1, WORKPLANE_SIZE)).entity);

  const lines = WORKPLANE_SIZE / LINE_STEP;
  for (let i = 0; i <= lines; i++) {
    const offset = -half + i * LINE_STEP;
    const material = materials.flatColor(i % MAJOR_EVERY === 0 ? "#7fa7cf" : "#b5cde6");
    root.addChild(new Bar(types, `Line x ${i}`, material).set(vec3(offset, 0.001, 0), vec3(LINE_WIDTH, 0.002, WORKPLANE_SIZE)).entity);
    root.addChild(new Bar(types, `Line z ${i}`, material).set(vec3(0, 0.001, offset), vec3(WORKPLANE_SIZE, 0.002, LINE_WIDTH)).entity);
  }

  scene.managers.entityManager.add(root);
}
