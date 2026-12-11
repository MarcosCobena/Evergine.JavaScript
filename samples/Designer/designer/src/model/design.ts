import { add, vec3, type Vec3 } from "../math/vector";

export const SHAPE_KINDS = ["cube", "sphere", "cylinder", "cone", "torus", "pyramid", "capsule"] as const;

export type ShapeKind = (typeof SHAPE_KINDS)[number];

export interface Shape {
  readonly id: string;
  readonly kind: ShapeKind;
  /** The centre of the shape's footprint: x and z on the work plane, y the height of its base. */
  readonly position: Vec3;
  /** Degrees about each axis, turned about the shape's centre. */
  readonly rotation: Vec3;
  /** Width (x), height (y) and depth (z). */
  readonly size: Vec3;
  /** #rrggbb. */
  readonly color: string;
}

export type ShapeChanges = Partial<Pick<Shape, "position" | "rotation" | "size" | "color">>;

export type DesignEvent =
  | { readonly type: "added"; readonly shape: Shape }
  | { readonly type: "updated"; readonly shape: Shape }
  | { readonly type: "removed"; readonly shape: Shape }
  | { readonly type: "selected"; readonly shape: Shape | null };

export const MIN_SIZE = 0.1;

/** What the user is designing, with no knowledge of how it is drawn. */
export class Design {
  private readonly shapes = new Map<string, Shape>();
  private readonly listeners = new Set<(event: DesignEvent) => void>();
  private selectedId: string | null = null;
  private nextId = 1;

  get all(): readonly Shape[] {
    return [...this.shapes.values()];
  }

  get selected(): Shape | null {
    return this.selectedId === null ? null : (this.shapes.get(this.selectedId) ?? null);
  }

  get(id: string): Shape | undefined {
    return this.shapes.get(id);
  }

  subscribe(listener: (event: DesignEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  add(kind: ShapeKind, at: Vec3, size: Vec3, color: string): Shape {
    const shape: Shape = { id: `shape-${this.nextId++}`, kind, position: at, rotation: vec3(), size, color };
    this.shapes.set(shape.id, shape);
    this.emit({ type: "added", shape });
    return shape;
  }

  update(id: string, changes: ShapeChanges): Shape {
    const current = this.require(id);
    const size = changes.size ?? current.size;
    const shape: Shape = {
      ...current,
      ...changes,
      size: vec3(Math.max(MIN_SIZE, size.x), Math.max(MIN_SIZE, size.y), Math.max(MIN_SIZE, size.z)),
    };
    this.shapes.set(id, shape);
    this.emit({ type: "updated", shape });
    return shape;
  }

  remove(id: string): void {
    const shape = this.require(id);
    if (this.selectedId === id) {
      this.select(null);
    }
    this.shapes.delete(id);
    this.emit({ type: "removed", shape });
  }

  /** A copy of the shape, moved by offset, which becomes the selection. */
  duplicate(id: string, offset: Vec3): Shape {
    const original = this.require(id);
    const copy = this.add(original.kind, add(original.position, offset), original.size, original.color);
    const turned = this.update(copy.id, { rotation: original.rotation });
    this.select(turned.id);
    return turned;
  }

  select(id: string | null): void {
    if (id !== null) {
      this.require(id);
    }
    if (id === this.selectedId) {
      return;
    }
    this.selectedId = id;
    this.emit({ type: "selected", shape: this.selected });
  }

  private require(id: string): Shape {
    const shape = this.shapes.get(id);
    if (!shape) {
      throw new Error(`There is no shape ${id}.`);
    }
    return shape;
  }

  private emit(event: DesignEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}
