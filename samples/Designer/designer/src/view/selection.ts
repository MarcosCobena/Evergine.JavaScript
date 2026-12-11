import type { EngineTypes } from "../engine/types";
import { fromEulerDegrees } from "../math/rotation";
import { add, vec3, type Vec3 } from "../math/vector";
import type { Design, Shape } from "../model/design";
import { Bar } from "./bars";
import { toQuaternion, toVector3 } from "./convert";
import type { Materials } from "./materials";

const EDGE = 0.04;
const MARGIN = 0.08;

/** The frame drawn around the selected shape, turned with it. */
export class SelectionView {
  private readonly frame: Evergine.Entity;
  private readonly transform: Evergine.Transform3D;
  private readonly edges: Bar[] = [];

  constructor(types: EngineTypes, scene: Evergine.Scene, materials: Materials, private readonly design: Design) {
    this.transform = new types.Transform3D();
    this.frame = new types.Entity("Selection").addComponent(this.transform);
    const material = materials.flatColor("#ff8a00");
    for (let i = 0; i < 12; i++) {
      const edge = new Bar(types, `Edge ${i}`, material);
      this.edges.push(edge);
      this.frame.addChild(edge.entity);
    }
    this.frame.isEnabled = false;
    scene.managers.entityManager.add(this.frame);

    design.subscribe((event) => {
      if (event.type === "selected" || (event.type === "updated" && event.shape.id === this.design.selected?.id)) {
        this.show(this.design.selected);
      }
    });
  }

  private show(shape: Shape | null): void {
    this.frame.isEnabled = shape !== null;
    if (!shape) {
      return;
    }
    this.transform.localPosition = toVector3(add(shape.position, vec3(0, shape.size.y / 2, 0)));
    this.transform.localOrientation = toQuaternion(fromEulerDegrees(shape.rotation));

    const h: Vec3 = vec3(shape.size.x / 2 + MARGIN, shape.size.y / 2 + MARGIN, shape.size.z / 2 + MARGIN);
    const length = vec3(h.x * 2 + EDGE, h.y * 2 + EDGE, h.z * 2 + EDGE);
    let i = 0;
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        this.edges[i++].set(vec3(0, a * h.y, b * h.z), vec3(length.x, EDGE, EDGE));
        this.edges[i++].set(vec3(a * h.x, 0, b * h.z), vec3(EDGE, length.y, EDGE));
        this.edges[i++].set(vec3(a * h.x, b * h.y, 0), vec3(EDGE, EDGE, length.z));
      }
    }
  }
}
