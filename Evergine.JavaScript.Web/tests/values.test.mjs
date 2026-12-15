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

test("a static method a common struct has only in C# runs there", () => {
  const matrix = Matrix4x4.createScale(new Vector3(2, 2, 2));
  assert.deepEqual(Vector3.transform(new Vector3(1, 0, 0), matrix), new Vector3(2, 0, 0));
});

test("a static property a common struct has only in C# is read there", () => {
  assert.deepEqual(Vector4.unitW, new Vector4(0, 0, 0, 1));
});

test("a color a script has no name for in JavaScript is C#'s", () => {
  assert.deepEqual(Color.tomato, new Color(255, 99, 71));
});

test("an instance method a common struct has only in C# runs there", () => {
  assert.equal(new Vector3(1, 2, 3).lengthSquared(), 14);
});

test("an instance property a common struct has only in C# is read there", () => {
  assert.equal(new Quaternion(0, 0, 0, 1).isIdentity, true);
});

test("a common struct that comes from C# has its C# members too", () => {
  const gadget = new Gadget({ corner: new Vector4(1, 2, 3, 4) });
  assert.equal(gadget.corner.lengthSquared(), 30);
});

test("a C# method that changes a common struct changes it in JavaScript", () => {
  const quaternion = new Quaternion(1, 2, 3, 4);
  quaternion.conjugate();
  assert.deepEqual(quaternion, new Quaternion(-1, -2, -3, 4));
});

test("a C# method that does not change a common struct leaves its numbers as they were", () => {
  const vector = new Vector3(0.1, 0.2, 0.3);
  vector.lengthSquared();
  assert.deepEqual(vector, new Vector3(0.1, 0.2, 0.3));
});

test("a C# method with a ref parameter gives it back by name", () => {
  const { result, currentVelocity } = Vector3.smoothDamp(Vector3.zero, Vector3.one, Vector3.zero, 1, 0.1);
  assert.ok(result.x > 0 && result.x < 1);
  assert.ok(currentVelocity.x > 0);
});

test("normalize changes the vector and gives its previous length, as in C#", () => {
  const vector = new Vector3(0, 3, 4);
  assert.equal(vector.normalize(), 5);
  assert.deepEqual(vector, new Vector3(0, 3 / 5, 4 / 5));
});

test("normalizing a zero vector leaves it as it was", () => {
  const vector = new Vector3(0, 0, 0);
  assert.equal(vector.normalize(), 0);
  assert.deepEqual(vector, new Vector3(0, 0, 0));
});

test("the static normalize gives a new vector and leaves its argument as it was", () => {
  const vector = new Vector3(0, 0, 2);
  assert.deepEqual(Vector3.normalize(vector), new Vector3(0, 0, 1));
  assert.deepEqual(vector, new Vector3(0, 0, 2));
});

test("normalizing a Vector3 stays in JavaScript", () => {
  const vector = new Vector3(0, 3, 4);
  const before = bridgeCalls.count;
  Vector3.normalize(vector);
  vector.normalize();
  assert.equal(bridgeCalls.count, before);
});

test("creating a quaternion from an axis does not change the axis", () => {
  const axis = new Vector3(0, 2, 0);
  Quaternion.createFromAxisAngle(axis, 1);
  assert.deepEqual(axis, new Vector3(0, 2, 0));
});

test("the unit vectors are properties, as in C#", () => {
  assert.deepEqual(Vector3.unitY, new Vector3(0, 1, 0));
});

test("a common struct is created with one value for every component, as in C#", () => {
  assert.deepEqual(new Vector3(2), new Vector3(2, 2, 2));
});

test("a common struct is created from a smaller one, as in C#", () => {
  assert.deepEqual(new Vector4(new Vector3(1, 2, 3), 4), new Vector4(1, 2, 3, 4));
});

test("a Color is created from a hexadecimal code, as in C#", () => {
  assert.deepEqual(new Color("#ff8000"), new Color(255, 128, 0));
});

test("creating a common struct with arguments no C# constructor takes throws", () => {
  assert.throws(() => new Vector3(1, 2), { name: "EvergineError" });
});

test("a common struct without arguments is created in JavaScript", () => {
  const before = bridgeCalls.count;
  assert.deepEqual({ ...new Quaternion() }, { x: 0, y: 0, z: 0, w: 1 });
  assert.equal(bridgeCalls.count, before);
});

test("a C# method that leaves a common struct without a number gives NaN", () => {
  const quaternion = new Quaternion(0, 0, 0, 0);
  quaternion.normalize();
  assert.deepEqual({ ...quaternion }, { x: NaN, y: NaN, z: NaN, w: NaN });
});

test("a common struct C# gives with infinite components keeps them", () => {
  assert.deepEqual({ ...Vector2.divide(new Vector2(1, -1), 0) }, { x: Infinity, y: -Infinity });
});

test("a number that is not finite comes from C# as it is", () => {
  assert.equal(new Vector3(1e30, 0, 0).lengthSquared(), Infinity);
});

test("a common struct with components that are not finite goes to C# as it is", () => {
  assert.deepEqual({ ...Vector3.negate(new Vector3(NaN, Infinity, 1)) }, { x: NaN, y: -Infinity, z: -1 });
});

test("a number that is not finite does not fit a C# whole number", () => {
  assert.throws(() => new Gadget().tryHalf(Infinity), { name: "EvergineError" });
});
