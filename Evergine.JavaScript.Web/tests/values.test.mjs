import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine } from "./host.mjs";

const { Vector2, Vector3, Vector4, Quaternion, Color } = Evergine;
const Gadget = Evergine.type("Gadget");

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

test("value types come back as their JavaScript classes", () => {
  const gadget = new Gadget({ position: new Vector3(1, 2, 3) });
  assert.ok(gadget.position instanceof Vector3);
});

test("value types are written by assignment too, not only in initializers", () => {
  const gadget = new Gadget();
  gadget.position = new Vector3(4, 5, 6);
  assert.deepEqual(gadget.position, new Vector3(4, 5, 6));
});

test("a value read is a copy: changing it changes nothing until it is assigned back", () => {
  const gadget = new Gadget({ position: new Vector3(1, 2, 3) });
  const position = gadget.position;
  position.x = 10;
  assert.equal(gadget.position.x, 1);
  gadget.position = position;
  assert.equal(gadget.position.x, 10);
});

test("a struct with no JavaScript class comes as a plain object with its fields", () => {
  const gadget = new Gadget("probe");
  let reading;
  gadget.measured.add((sender, value) => { reading = value; });
  gadget.measure(4);
  assert.equal(reading.value, 4);
  assert.equal(reading.source, gadget);
});

test("a struct with no JavaScript class goes back to C# as it came", () => {
  const gadget = new Gadget();
  const other = new Gadget();
  other.limits = gadget.limits;
  assert.deepEqual({ ...other.limits }, { min: 0, max: 0 });
});

test("the fields of a struct with no JavaScript class can be changed and assigned back", () => {
  const gadget = new Gadget();
  const limits = gadget.limits;
  limits.max = 9;
  assert.equal(gadget.limits.max, 0);
  gadget.limits = limits;
  assert.equal(gadget.limits.max, 9);
});

test("Color.fromHex reads the channels", () => {
  assert.deepEqual(Color.fromHex("#0a141e"), new Color(10, 20, 30, 255));
});

test("Vector3 arithmetic works in JavaScript", () => {
  assert.deepEqual(new Vector3(1, 2, 3).add(new Vector3(1, 1, 1)).scale(2), new Vector3(4, 6, 8));
});
