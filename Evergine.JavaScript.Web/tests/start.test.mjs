import assert from "node:assert/strict";
import { test } from "node:test";
import { startRuntime } from "./runtime.mjs";

await startRuntime({ runMain: false });
const Evergine = globalThis.Evergine;

test("using the engine before the application starts the bridge throws an EvergineError that says so", () => {
  assert.throws(() => Evergine.type("Entity"), { name: "EvergineError", message: /JavaScriptBridge\.Start/ });
});

test("resetting before the application starts the bridge reports an EvergineError that says so", () => {
  const reports = [];
  Evergine.on("error", (report) => reports.push(report));
  Evergine.reset(() => {});
  assert.equal(reports.length, 1);
  assert.equal(reports[0].where, "reset");
  assert.ok(reports[0].error instanceof Evergine.EvergineError);
  assert.match(reports[0].error.message, /JavaScriptBridge\.Start/);
});
