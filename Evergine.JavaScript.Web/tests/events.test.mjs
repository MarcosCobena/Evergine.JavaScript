import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine, takeErrors } from "./host.mjs";

const Gadget = Evergine.type("Gadget");

test("a listener added to an event is called when C# raises it", () => {
  const gadget = new Gadget();
  let calls = 0;
  gadget.measured.add(() => { calls++; });
  gadget.measure(1);
  assert.equal(calls, 1);
});

test("a listener gets the sender first, then the arguments", () => {
  const gadget = new Gadget();
  let received;
  gadget.measured.add((sender, reading) => { received = { sender, reading }; });
  gadget.measure(2);
  assert.equal(received.sender, gadget);
  assert.equal(received.reading.value, 2);
});

test("events with no arguments call the listener with none", () => {
  const gadget = new Gadget();
  let args;
  gadget.pinged.add((...received) => { args = received; });
  gadget.ping();
  assert.deepEqual(args, []);
});

test("a listener removed from an event is no longer called", () => {
  const gadget = new Gadget();
  let calls = 0;
  const listener = () => { calls++; };
  gadget.measured.add(listener);
  gadget.measured.remove(listener);
  gadget.measure(1);
  assert.equal(calls, 0);
});

test("the same listener added twice is called once", () => {
  const gadget = new Gadget();
  let calls = 0;
  const listener = () => { calls++; };
  gadget.measured.add(listener);
  gadget.measured.add(listener);
  gadget.measure(1);
  assert.equal(calls, 1);
});

test("every read of an event gives the same object", () => {
  const gadget = new Gadget();
  assert.equal(gadget.measured, gadget.measured);
});

test("adding something that is not a function throws", () => {
  assert.throws(() => new Gadget().measured.add(42), { name: "EvergineError" });
});

test("an error in a listener is reported, not thrown into C#", () => {
  const gadget = new Gadget();
  takeErrors();
  gadget.measured.add(() => { throw new Error("listener failed"); });
  gadget.measure(1);
  const [report] = takeErrors();
  assert.equal(report.where, "measured listener");
  assert.equal(report.error.message, "listener failed");
});
