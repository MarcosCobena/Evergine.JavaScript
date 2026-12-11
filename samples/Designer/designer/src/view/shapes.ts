import type { EngineTypes } from "../engine/types";
import type { Box } from "../math/ray";
import { vec3 } from "../math/vector";
import type { Design, DesignEvent, Shape, ShapeKind } from "../model/design";
import { placementOf } from "../model/placement";
import { toBox, toQuaternion, toVector3 } from "./convert";
import type { Materials } from "./materials";

interface Drawn {
  readonly entity: Evergine.Entity;
  readonly transform: Evergine.Transform3D;
  readonly material: Evergine.MaterialComponent;
  color: string;
}

const FALLBACK_BOX: Box = { min: vec3(-0.5, -0.5, -0.5), max: vec3(0.5, 0.5, 0.5) };

/** Keeps one entity per shape of the design, in step with it. */
export class ShapesView {
  private readonly drawn = new Map<string, Drawn>();
  private readonly boxes = new Map<ShapeKind, Box>();
  private readonly entities: Evergine.EntityManager;

  constructor(private readonly types: EngineTypes, scene: Evergine.Scene, private readonly materials: Materials, design: Design) {
    this.entities = scene.managers.entityManager;
    design.subscribe((event) => this.apply(event));
  }

  /** The bounds of the shape's mesh before it is placed, as the engine measured them. */
  boxOf(shape: Shape): Box {
    return this.boxes.get(shape.kind) ?? FALLBACK_BOX;
  }

  private apply(event: DesignEvent): void {
    switch (event.type) {
      case "added":
        this.add(event.shape);
        break;
      case "updated":
        this.update(event.shape);
        break;
      case "removed":
        this.remove(event.shape);
        break;
    }
  }

  private add(shape: Shape): void {
    const { types } = this;
    const transform = new types.Transform3D();
    const material = new types.MaterialComponent({ material: this.materials.litColor(shape.color) });
    const mesh = this.meshFor(shape.kind);
    const entity = new types.Entity(shape.id)
      .addComponent(transform)
      .addComponent(mesh)
      .addComponent(new types.MeshRenderer())
      .addComponent(material);
    this.entities.add(entity);

    if (!this.boxes.has(shape.kind) && mesh.boundingBox) {
      this.boxes.set(shape.kind, toBox(mesh.boundingBox));
    }

    this.drawn.set(shape.id, { entity, transform, material, color: shape.color });
    this.place(shape);
  }

  private update(shape: Shape): void {
    const drawn = this.drawn.get(shape.id);
    if (!drawn) {
      return;
    }
    if (drawn.color !== shape.color) {
      drawn.material.material = this.materials.litColor(shape.color);
      drawn.color = shape.color;
    }
    this.place(shape);
  }

  private remove(shape: Shape): void {
    const drawn = this.drawn.get(shape.id);
    if (drawn) {
      this.entities.remove(drawn.entity);
      this.drawn.delete(shape.id);
    }
  }

  private place(shape: Shape): void {
    const { transform } = this.drawn.get(shape.id)!;
    const placement = placementOf(shape, this.boxOf(shape));
    transform.localScale = toVector3(placement.scaling);
    transform.localOrientation = toQuaternion(placement.orientation);
    transform.localPosition = toVector3(placement.position);
  }

  private meshFor(kind: ShapeKind): Evergine.Component {
    const { types } = this;
    switch (kind) {
      case "cube":
        return new types.CubeMesh();
      case "sphere":
        return new types.SphereMesh({ tessellation: 32 });
      case "cylinder":
        return new types.CylinderMesh({ tessellation: 32 });
      case "cone":
        return new types.ConeMesh({ tessellation: 32 });
      case "torus":
        return new types.TorusMesh({ tessellation: 32 });
      case "pyramid":
        return new types.PyramidMesh();
      case "capsule":
        return new types.CapsuleMesh({ tessellation: 32 });
    }
  }
}
