import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine } from "./host.mjs";

const Gadget = Evergine.type("Gadget");
const Entity = Evergine.type("Entity");
const Transform3D = Evergine.type("Transform3D");

test("new calls the constructor that takes the arguments", () => {
  assert.equal(new Gadget("probe").name, "probe");
});

test("a trailing plain object is an initializer, not an argument", () => {
  const gadget = new Gadget("probe", { size: 2, isOn: true });
  assert.equal(gadget.name, "probe");
  assert.equal(gadget.size, 2);
  assert.equal(gadget.isOn, true);
});

test("properties are read and written in camelCase", () => {
  const gadget = new Gadget();
  gadget.name = "renamed";
  assert.equal(gadget.name, "renamed");
});

test("properties are read and written in PascalCase too", () => {
  const gadget = new Gadget();
  gadget.Name = "renamed";
  assert.equal(gadget.Name, "renamed");
  assert.equal(gadget.name, "renamed");
});

test("numbers and booleans are written as they are", () => {
  const gadget = new Gadget();
  gadget.size = 1.5;
  gadget.isOn = true;
  assert.equal(gadget.size, 1.5);
  assert.equal(gadget.isOn, true);
});

test("an engine object can be written to a property and read back as the same proxy", () => {
  const gadget = new Gadget();
  const partner = new Gadget("partner");
  gadget.partner = partner;
  assert.equal(gadget.partner, partner);
});

test("null is written and read", () => {
  const gadget = new Gadget("probe");
  gadget.name = null;
  assert.equal(gadget.name, null);
});

test("writing a property that does not exist throws", () => {
  const gadget = new Gadget();
  assert.throws(() => { gadget.colour = 1; }, { name: "EvergineError", message: "Gadget has no property called 'colour'." });
});

test("reading a member that does not exist gives undefined", () => {
  assert.equal(new Gadget().colour, undefined);
});

test("in tells whether a member exists", () => {
  const gadget = new Gadget();
  assert.equal("describe" in gadget, true);
  assert.equal("colour" in gadget, false);
});

test("methods are called with their arguments", () => {
  assert.equal(new Gadget("probe").describe("a"), "a probe");
});

test("methods that return an engine object return a proxy over it", () => {
  const entity = new Entity("e");
  assert.equal(entity.addComponent(new Transform3D()), entity);
});

test("a type is what a generic method takes as its type argument", () => {
  const transform = new Transform3D();
  const entity = new Entity("e").addComponent(transform);
  assert.equal(entity.findComponent(Transform3D), transform);
});

test("a type can be passed as a type argument to a static generic method", () => {
  assert.equal(Evergine.type("Overloads").nameOf(Gadget), "Gadget");
});

test("overloads are told apart by their arguments", () => {
  const Overloads = Evergine.type("Overloads");
  assert.equal(Overloads.pick(1), "int");
  assert.equal(Overloads.pick("text"), "string");
  assert.equal(Overloads.pick(new Gadget()), "gadget");
});

test("enums are written by name and read as names", () => {
  const Overloads = Evergine.type("Overloads");
  assert.equal(Overloads.day("Friday"), 5);
});

test("static properties are read and written on the type", () => {
  Gadget.counter = 7;
  assert.equal(Gadget.counter, 7);
});

test("static methods are called on the type", () => {
  assert.equal(Gadget.twice(21), 42);
});

test("writing a static property that does not exist throws", () => {
  assert.throws(() => { Gadget.colour = 1; }, { name: "EvergineError", message: "Gadget has no static property called 'colour'." });
});

test("an object is the same proxy every time it is read", () => {
  const shared = new Gadget("shared");
  Gadget.shared = shared;
  assert.equal(Gadget.shared, Gadget.shared);
});

test("instanceof tells an object's type", () => {
  const gadget = new Gadget();
  assert.equal(gadget instanceof Gadget, true);
  assert.equal(gadget instanceof Entity, false);
});

test("an object of a type the script cannot name comes as its nearest base it can", () => {
  const widget = Evergine.type("Widgets").make();
  assert.equal(widget instanceof Evergine.type("Widget"), true);
  assert.equal(widget.size, 3);
});

test("a method that returns a type gives that type", () => {
  const type = new Gadget().getType();
  assert.equal(type, Gadget);
});

test("JSON.stringify of an engine object gives its handle and type", () => {
  const json = JSON.parse(JSON.stringify(new Gadget()));
  assert.equal(json.$t, "Evergine.JavaScript.TestHost.Gadget");
  assert.equal(typeof json.$h, "number");
});

test("an engine object is not taken for a promise", async () => {
  const gadget = new Gadget("awaited");
  assert.equal(await gadget, gadget);
});
