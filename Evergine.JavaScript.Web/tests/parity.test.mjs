// Compares what the common structs do in JavaScript with what their C# counterparts do, so that a version of Evergine
// that changes one of them does not leave the other behind.

import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine } from "./host.mjs";
import { bridge } from "./runtime.mjs";

const { Quaternion, Vector2, Vector3 } = Evergine.Mathematics;
const { Color } = Evergine.Common.Graphics;

const TOLERANCE = 1e-5;

function wire(value) {
  return value !== null && typeof value === "object" ? { $s: value.constructor.csType, v: value.toFields() } : value;
}

function answer(text) {
  const { ok, value, error } = JSON.parse(text);
  assert.ok(ok, error);
  return value;
}

function callStatic(Type, method, ...args) {
  return answer(bridge.CallStatic(Type.csType, method, JSON.stringify(args.map(wire))));
}

function callOnValue(value, method, ...args) {
  return answer(bridge.CallOnValue(value.constructor.csType, JSON.stringify(wire(value)), method, JSON.stringify(args.map(wire))));
}

function getStatic(Type, member) {
  return answer(bridge.GetStatic(Type.csType, member));
}

function assertSame(actual, expected, tolerance = TOLERANCE) {
  const ours = typeof actual === "number" ? { number: actual } : { ...actual };
  const theirs = typeof expected === "number" ? { number: expected } : expected.v;
  assert.deepEqual(Object.keys(ours), Object.keys(theirs));
  for (const [key, value] of Object.entries(ours)) {
    assert.ok(Math.abs(value - theirs[key]) <= tolerance, `${key}: ${value} in JavaScript, ${theirs[key]} in C#`);
  }
}

const constants = [
  [Vector2, ["zero", "one"]],
  [Vector3, ["zero", "one", "up", "down", "right", "left", "forward", "backward", "unitX", "unitY", "unitZ"]],
  [Quaternion, ["identity"]],
  [Color, ["white", "black", "red", "green", "lime", "blue", "yellow", "cyan", "magenta", "gray", "orange", "purple",
    "cornflowerBlue", "transparent"]],
];
for (const [Type, names] of constants) {
  for (const name of names) {
    test(`${Type.name}.${name} is C#'s`, () => {
      assertSame(Type[name], getStatic(Type, name));
    });
  }
}

const a2 = new Vector2(1.5, -2);
const b2 = new Vector2(4, 0.25);
const a3 = new Vector3(1.5, -2, 3);
const b3 = new Vector3(4, 0.25, -7);
const p = new Quaternion(0.1, 0.2, 0.3, 0.9);
const q = new Quaternion(0.4, -0.2, 0.1, 0.8);

const unitAxis = new Vector3(0.6, 0, -0.8);

const operations = [
  ["Vector2.add", () => a2.add(b2), () => callStatic(Vector2, "add", a2, b2)],
  ["Vector2.subtract", () => a2.subtract(b2), () => callStatic(Vector2, "subtract", a2, b2)],
  ["Vector2.scale", () => a2.scale(3), () => callStatic(Vector2, "multiply", a2, 3)],
  ["Vector2.length", () => a2.length(), () => callOnValue(a2, "length").result],
  ["Vector3.add", () => a3.add(b3), () => callStatic(Vector3, "add", a3, b3)],
  ["Vector3.subtract", () => a3.subtract(b3), () => callStatic(Vector3, "subtract", a3, b3)],
  ["Vector3.multiply", () => a3.multiply(b3), () => callStatic(Vector3, "multiply", a3, b3)],
  ["Vector3.scale", () => a3.scale(3), () => callStatic(Vector3, "multiply", a3, 3)],
  ["Vector3.length", () => a3.length(), () => callOnValue(a3, "length").result],
  ["Vector3.lerp", () => Vector3.lerp(a3, b3, 0.3), () => callStatic(Vector3, "lerp", a3, b3, 0.3)],
  ["Vector3.lerp past the end", () => Vector3.lerp(a3, b3, 2), () => callStatic(Vector3, "lerp", a3, b3, 2)],
  ["Vector3.dot", () => Vector3.dot(a3, b3), () => callStatic(Vector3, "dot", a3, b3)],
  ["Vector3.cross", () => Vector3.cross(a3, b3), () => callStatic(Vector3, "cross", a3, b3)],
  ["Vector3.distance", () => Vector3.distance(a3, b3), () => callStatic(Vector3, "distance", a3, b3)],
  ["Vector3.normalize", () => Vector3.normalize(a3), () => callStatic(Vector3, "normalize", a3)],
  ["Vector3.normalize of zero", () => Vector3.normalize(Vector3.zero), () => callStatic(Vector3, "normalize", Vector3.zero)],
  ["the length an instance's normalize gives", () => a3.clone().normalize(), () => callOnValue(a3, "normalize").result],
  ["Quaternion.multiply", () => p.multiply(q), () => callStatic(Quaternion, "multiply", p, q)],
  ["Quaternion.createFromYawPitchRoll", () => Quaternion.createFromYawPitchRoll(0.3, 0.5, 0.7),
    () => callStatic(Quaternion, "createFromYawPitchRoll", 0.3, 0.5, 0.7)],
  ["Quaternion.createFromAxisAngle with a unit axis", () => Quaternion.createFromAxisAngle(unitAxis, 1.2),
    () => callStatic(Quaternion, "createFromAxisAngle", unitAxis, 1.2)],
  ["Color.fromHex", () => Color.fromHex("#11223344"), () => callStatic(Color, "fromHex", "#11223344")],
];
for (const [name, inJavaScript, inCSharp] of operations) {
  test(`${name} gives what C# gives`, () => {
    assertSame(inJavaScript(), inCSharp());
  });
}

// C# drops the decimals of each channel, where JavaScript rounds them.
test("Color.lerp gives what C# gives, but for the rounding", () => {
  const from = new Color(0, 10, 255);
  const to = new Color(255, 255, 0, 0);
  assertSame(Color.lerp(from, to, 0.3), callStatic(Color, "lerp", from, to, 0.3), 1);
});
