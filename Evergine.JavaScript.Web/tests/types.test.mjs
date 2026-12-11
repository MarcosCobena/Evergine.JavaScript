import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine } from "./host.mjs";

test("type finds an engine type by its short name", () => {
  assert.equal(Evergine.type("Transform3D").name, "Transform3D");
});

test("type finds an engine type by its full name", () => {
  assert.equal(Evergine.type("Evergine.Framework.Graphics.Transform3D").name, "Transform3D");
});

test("type gives the same type for its short and its full name", () => {
  assert.equal(Evergine.type("Transform3D"), Evergine.type("Evergine.Framework.Graphics.Transform3D"));
});

test("type finds types from the assemblies the application adds", () => {
  assert.equal(Evergine.type("Gadget").name, "Gadget");
});

test("type throws for a type that does not exist", () => {
  assert.throws(() => Evergine.type("NoSuchType"), { name: "EvergineError", message: "There is no type called 'NoSuchType'." });
});

test("type throws for a short name two types share", () => {
  assert.throws(() => Evergine.type("Twin"), { name: "EvergineError", message: /could be any of .* Use the full name\./ });
});

test("type tells apart two types by their full names", () => {
  assert.equal(Evergine.type("Evergine.JavaScript.TestHost.Other.Twin").value, 2);
});

test("type cannot reach types outside the assemblies it was given", () => {
  assert.throws(() => Evergine.type("System.IO.File"), { name: "EvergineError" });
});

test("calling a type without new throws", () => {
  assert.throws(() => Evergine.type("Gadget")(), { name: "EvergineError", message: "Use 'new Gadget(...)' to create one." });
});
