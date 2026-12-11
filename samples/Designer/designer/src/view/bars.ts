import type { EngineTypes } from "../engine/types";
import type { Vec3 } from "../math/vector";
import { toVector3 } from "./convert";

/** A box stretched to any size: a line of the grid, an edge of the selection or the work plane itself. */
export class Bar {
  readonly entity: Evergine.Entity;
  private readonly transform: Evergine.Transform3D;

  constructor(types: EngineTypes, name: string, material: Evergine.Material) {
    this.transform = new types.Transform3D();
    this.entity = new types.Entity(name)
      .addComponent(this.transform)
      .addComponent(new types.CubeMesh())
      .addComponent(new types.MeshRenderer())
      .addComponent(new types.MaterialComponent({ material }));
  }

  set(centre: Vec3, size: Vec3): this {
    this.transform.localPosition = toVector3(centre);
    this.transform.localScale = toVector3(size);
    return this;
  }
}

