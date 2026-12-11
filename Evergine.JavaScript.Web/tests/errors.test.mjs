import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine } from "./host.mjs";

const Gadget = Evergine.type("Gadget");

test("EvergineError is an Error", () => {
  assert.ok(new Evergine.EvergineError("x") instanceof Error);
});

test("an exception thrown by a C# method reaches the script as an EvergineError with its message", () => {
  assert.throws(() => Evergine.type("Overloads").fail(), { name: "EvergineError", message: /broken on purpose/ });
});

test("arguments that fit no overload throw", () => {
  assert.throws(() => Gadget.twice("a", "b"), { name: "EvergineError", message: /No overload of .* accepts these 2 argument\(s\)/ });
});

test("a value of the wrong type throws", () => {
  const gadget = new Gadget();
  assert.throws(() => { gadget.position = "up"; }, { name: "EvergineError", message: /Gadget\.Position expects Vector3/ });
});

test("a script can catch an EvergineError and carry on", () => {
  const gadget = new Gadget("still here");
  try {
    Evergine.type("Overloads").fail();
  } catch (error) {
    assert.ok(error instanceof Evergine.EvergineError);
  }
  assert.equal(gadget.name, "still here");
});

test("on throws for a kind it does not know", () => {
  assert.throws(() => Evergine.on("nothing", () => {}), { name: "EvergineError" });
});
