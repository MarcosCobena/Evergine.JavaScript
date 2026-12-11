import { describe, expect, it } from "vitest";
import { Design, MIN_SIZE, type DesignEvent } from "../src/model/design";
import { vec3 } from "../src/math/vector";

const record = (design: Design): DesignEvent[] => {
  const events: DesignEvent[] = [];
  design.subscribe((event) => events.push(event));
  return events;
};

const addCube = (design: Design) => design.add("cube", vec3(1, 0, 2), vec3(2, 2, 2), "#ff0000");

describe("Design", () => {
  it("adds shapes with ids of their own", () => {
    const design = new Design();
    const events = record(design);
    const a = addCube(design);
    const b = addCube(design);
    expect(a.id).not.toBe(b.id);
    expect(design.all).toEqual([a, b]);
    expect(events).toEqual([{ type: "added", shape: a }, { type: "added", shape: b }]);
  });

  it("updates only what changes", () => {
    const design = new Design();
    const cube = addCube(design);
    const events = record(design);
    const updated = design.update(cube.id, { color: "#00ff00" });
    expect(updated).toEqual({ ...cube, color: "#00ff00" });
    expect(events).toEqual([{ type: "updated", shape: updated }]);
  });

  it("does not let a shape shrink to nothing", () => {
    const design = new Design();
    const cube = addCube(design);
    expect(design.update(cube.id, { size: vec3(0, -1, 3) }).size).toEqual(vec3(MIN_SIZE, MIN_SIZE, 3));
  });

  it("selects and deselects, telling only when the selection changes", () => {
    const design = new Design();
    const cube = addCube(design);
    const events = record(design);
    design.select(cube.id);
    design.select(cube.id);
    design.select(null);
    expect(events).toEqual([{ type: "selected", shape: cube }, { type: "selected", shape: null }]);
  });

  it("deselects a shape before removing it", () => {
    const design = new Design();
    const cube = addCube(design);
    design.select(cube.id);
    const events = record(design);
    design.remove(cube.id);
    expect(design.all).toEqual([]);
    expect(design.selected).toBeNull();
    expect(events).toEqual([{ type: "selected", shape: null }, { type: "removed", shape: cube }]);
  });

  it("duplicates a shape, offset and selected, with its rotation", () => {
    const design = new Design();
    const cube = design.update(addCube(design).id, { rotation: vec3(0, 45, 0) });
    const copy = design.duplicate(cube.id, vec3(1, 0, 1));
    expect(copy).toMatchObject({ kind: "cube", position: vec3(2, 0, 3), rotation: vec3(0, 45, 0), size: cube.size, color: cube.color });
    expect(copy.id).not.toBe(cube.id);
    expect(design.selected).toEqual(copy);
  });

  it("refuses shapes it does not have", () => {
    const design = new Design();
    expect(() => design.update("nope", {})).toThrow();
    expect(() => design.select("nope")).toThrow();
  });
});
