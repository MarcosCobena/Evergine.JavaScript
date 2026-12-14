import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine, TestHost, bridgeCalls } from "./host.mjs";

const { BoundingBox, Matrix4x4, Quaternion, Vector2, Vector3, Vector4 } = Evergine.Mathematics;
const { Color } = Evergine.Common.Graphics;
const { Gadget } = TestHost;

test("the common structs are reached through their C# namespace", () => {
  assert.equal(new Vector3(1, 2, 3).constructor, Evergine.Mathematics.Vector3);
  assert.equal(new Color(1, 2, 3).constructor, Evergine.Common.Graphics.Color);
});

test("a common struct is created in JavaScript", () => {
  const before = bridgeCalls.count;
  const vector = new Vector3(1, 2, 3);
  assert.equal(bridgeCalls.count, before);
  assert.deepEqual({ ...vector }, { x: 1, y: 2, z: 3 });
});

test("arithmetic with a common struct stays in JavaScript", () => {
  const before = bridgeCalls.count;
  const sum = new Vector3(1, 2, 3).add(Vector3.one).scale(2);
  assert.equal(bridgeCalls.count, before);
  assert.deepEqual(sum, new Vector3(4, 6, 8));
});

test("a common struct is an instance of its type", () => {
  assert.ok(new Vector3(1, 2, 3) instanceof Vector3);
});

test("a struct that is none of the common ones is created with its C# constructor and has its fields", () => {
  const box = new BoundingBox(new Vector3(0, 0, 0), new Vector3(2, 4, 6));
  assert.deepEqual(box.max, new Vector3(2, 4, 6));
});

test("reading or writing a field of a struct stays in JavaScript", () => {
  const box = new BoundingBox(new Vector3(0, 0, 0), new Vector3(2, 4, 6));
  const before = bridgeCalls.count;
  box.min = box.max;
  assert.equal(bridgeCalls.count, before);
});

test("static methods of a struct run in C#", () => {
  assert.equal(Matrix4x4.createScale(new Vector3(2, 3, 4)).m22, 3);
});

test("an instance method of a struct runs in C# and gives its result", () => {
  assert.equal(Matrix4x4.createScale(new Vector3(2, 3, 4)).determinant(), 24);
});

test("an instance method that changes the struct changes it in JavaScript, as on a C# variable", () => {
  const matrix = Matrix4x4.createScale(new Vector3(2, 2, 2));
  matrix.invert();
  assert.equal(matrix.m11, 0.5);
});

test("a static method that takes a struct does not change it", () => {
  const matrix = Matrix4x4.createScale(new Vector3(2, 2, 2));
  Matrix4x4.invert(matrix);
  assert.equal(matrix.m11, 2);
});

test("an instance property of a struct is read in C#", () => {
  const box = new BoundingBox(new Vector3(0, 0, 0), new Vector3(2, 4, 6));
  assert.deepEqual(box.center, new Vector3(1, 2, 3));
});

test("a Vector2 goes to C# and comes back", () => {
  const gadget = new Gadget({ offset: new Vector2(1, 2) });
  assert.deepEqual(gadget.offset, new Vector2(1, 2));
});

test("a Vector3 goes to C# and comes back", () => {
  const gadget = new Gadget({ position: new Vector3(1, 2, 3) });
  assert.deepEqual(gadget.position, new Vector3(1, 2, 3));
});

test("a Vector4 goes to C# and comes back", () => {
  const gadget = new Gadget({ corner: new Vector4(1, 2, 3, 4) });
  assert.deepEqual(gadget.corner, new Vector4(1, 2, 3, 4));
});

test("a Quaternion goes to C# and comes back", () => {
  const gadget = new Gadget({ orientation: new Quaternion(0, 0, 0, 1) });
  assert.deepEqual(gadget.orientation, new Quaternion(0, 0, 0, 1));
});

test("a Color goes to C# and comes back", () => {
  const gadget = new Gadget({ tint: new Color(10, 20, 30, 40) });
  assert.deepEqual(gadget.tint, new Color(10, 20, 30, 40));
});

test("a struct is written by assignment too, not only in initializers", () => {
  const gadget = new Gadget();
  gadget.position = new Vector3(4, 5, 6);
  assert.deepEqual(gadget.position, new Vector3(4, 5, 6));
});

test("a struct of numbers that is none of the common ones is written by assignment", () => {
  const gadget = new Gadget();
  const limits = gadget.limits;
  limits.max = 9;
  gadget.limits = limits;
  assert.equal(gadget.limits.max, 9);
});

test("a value read is a copy: changing it changes nothing until it is assigned back", () => {
  const gadget = new Gadget({ position: new Vector3(1, 2, 3) });
  const position = gadget.position;
  position.x = 10;
  assert.equal(gadget.position.x, 1);
  gadget.position = position;
  assert.equal(gadget.position.x, 10);
});

test("a read-only struct comes with what its properties held", () => {
  const gadget = new Gadget("probe");
  let reading;
  gadget.measured.add((sender, value) => { reading = value; });
  gadget.measure(4);
  assert.equal(reading.value, 4);
  assert.equal(reading.source, gadget);
});

test("a struct goes back to C# as it came", () => {
  const gadget = new Gadget();
  const other = new Gadget();
  other.limits = gadget.limits;
  assert.deepEqual({ ...other.limits }, { min: 0, max: 0 });
});
