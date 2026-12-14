import assert from "node:assert/strict";
import { test } from "node:test";
import { startRuntime } from "./runtime.mjs";

await startRuntime({ runMain: false });
const { Evergine, EvergineJS } = globalThis;

test("using the engine before the application starts the bridge throws an EvergineError that says so", () => {
  assert.throws(() => Evergine.Framework, { name: "EvergineError", message: /JavaScriptBridge\.Start/ });
});

test("resetting before the application starts the bridge reports an EvergineError that says so", () => {
  const reports = [];
  EvergineJS.on("error", (report) => reports.push(report));
  EvergineJS.reset(() => {});
  assert.equal(reports.length, 1);
  assert.equal(reports[0].where, "reset");
  assert.ok(reports[0].error instanceof EvergineJS.EvergineError);
  assert.match(reports[0].error.message, /JavaScriptBridge\.Start/);
});
