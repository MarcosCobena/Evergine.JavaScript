import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine, EvergineJS, TestHost, inNewScene, takeErrors, tick } from "./host.mjs";

const { Entity } = Evergine.Framework;
const { Gadget } = TestHost;

test("reset hands the new scene to onScene on the next frame", () => {
  let received = null;
  EvergineJS.reset((scene) => { received = scene; });
  assert.equal(received, null);
  tick();
  assert.ok(received.managers.entityManager);
});

test("entities added in onScene are in the scene", () => {
  const found = inNewScene((scene) => {
    scene.managers.entityManager.add(new Entity("probe"));
    return scene.managers.entityManager.find("probe");
  });
  assert.equal(found.name, "probe");
});

test("objects from before a reset can no longer be used", () => {
  const gadget = inNewScene(() => new Gadget("old"));
  inNewScene(() => {});
  assert.throws(() => gadget.name, { name: "EvergineError", message: /does not refer to anything/ });
});

test("listeners from before a reset are no longer called", () => {
  let calls = 0;
  inNewScene(() => {
    Gadget.shared = new Gadget();
    Gadget.shared.measured.add(() => { calls++; });
  });
  inNewScene(() => {});
  Gadget.shared.measure(1);
  assert.equal(calls, 0);
});

test("an error in onScene is reported as 'scene'", () => {
  takeErrors();
  inNewScene(() => { throw new Error("scene failed"); });
  const [report] = takeErrors();
  assert.equal(report.where, "scene");
  assert.equal(report.error.message, "scene failed");
});

test("only the last reset's onScene runs", () => {
  const ran = [];
  EvergineJS.reset(() => ran.push("first"));
  EvergineJS.reset(() => ran.push("second"));
  tick();
  tick();
  assert.deepEqual(ran, ["second"]);
});

// The engine puts one scene asked for on screen per frame, so the first reset's scene arrives a frame earlier.
test("onScene is not handed the scene of a reset another reset has superseded", () => {
  const ran = [];
  EvergineJS.reset(() => ran.push("first"));
  EvergineJS.reset(() => ran.push("second"));
  tick();
  assert.deepEqual(ran, []);
  tick();
  assert.deepEqual(ran, ["second"]);
});
