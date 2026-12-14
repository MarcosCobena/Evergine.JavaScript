import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine, EvergineJS, TestHost } from "./host.mjs";

test("a type is reached through its namespace, as in C#", () => {
  assert.equal(Evergine.Framework.Graphics.Transform3D.name, "Transform3D");
});

test("a namespace can be destructured, as a using would bring its types in", () => {
  const { Entity } = Evergine.Framework;
  assert.equal(Entity.name, "Entity");
});

test("reading a type twice gives the same type", () => {
  assert.equal(Evergine.Framework.Entity, Evergine.Framework.Entity);
});

test("a namespace lists its types and its child namespaces", () => {
  const names = Object.keys(Evergine.Framework);
  assert.ok(names.includes("Entity"));
  assert.ok(names.includes("Graphics"));
});

test("in tells whether a namespace has a type", () => {
  assert.equal("Entity" in Evergine.Framework, true);
  assert.equal("Transform3D" in Evergine.Framework, false);
});

test("a type in another namespace is not reached by its short name", () => {
  assert.equal(Evergine.Framework.Transform3D, undefined);
});

test("types from the assemblies the application adds are reached through their namespace", () => {
  assert.equal(TestHost.Gadget.name, "Gadget");
});

test("two types with the same short name are told apart by their namespaces", () => {
  assert.equal(TestHost.Twin.value, 1);
  assert.equal(TestHost.Other.Twin.value, 2);
});

test("a name that is neither a type nor a namespace gives undefined", () => {
  assert.equal(Evergine.Framework.NoSuchType, undefined);
});

test("global is the root of every namespace, as global:: in C#", () => {
  assert.equal(EvergineJS.global.Evergine, Evergine);
});

test("namespaces outside the assemblies the bridge was given cannot be reached", () => {
  assert.equal(EvergineJS.global.System, undefined);
});

test("Evergine holds only the namespaces and types of C#", () => {
  for (const name of ["connect", "reset", "on", "type", "Behavior", "EvergineError", "Vector3", "Color", "global"]) {
    assert.equal(name in Evergine, false, name);
  }
});

test("a namespace is not taken for a promise", async () => {
  assert.equal(await Evergine.Framework, Evergine.Framework);
});

test("calling a type without new throws", () => {
  assert.throws(() => TestHost.Gadget(), { name: "EvergineError", message: "Use 'new Gadget(...)' to create one." });
});
