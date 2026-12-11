import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine } from "./host.mjs";

const Gadget = Evergine.type("Gadget");

test("a method with out parameters returns its result and each of them by name", () => {
  assert.deepEqual(new Gadget().tryHalf(10), { result: true, half: 5 });
});

test("out parameters come back whatever the result", () => {
  assert.deepEqual(new Gadget().tryHalf(7), { result: false, half: 3 });
});
