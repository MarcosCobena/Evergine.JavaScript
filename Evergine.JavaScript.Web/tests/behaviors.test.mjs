import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine, inNewScene, takeErrors, tick } from "./host.mjs";

const Entity = Evergine.type("Entity");

class Recorder extends Evergine.Behavior {
  calls = [];
  onAttached() { this.calls.push("onAttached"); }
  onActivated() { this.calls.push("onActivated"); }
  start() { this.calls.push("start"); }
  update(seconds) { this.calls.push(`update ${seconds}`); }
  onDeactivated() { this.calls.push("onDeactivated"); }
  onDetached() { this.calls.push("onDetached"); }
}

function addRecorder() {
  return inNewScene((scene) => {
    const behavior = new Recorder();
    const entity = new Entity("e").addComponent(behavior);
    scene.managers.entityManager.add(entity);
    return { scene, entity, behavior };
  });
}

test("a behavior is attached, activated and started, in that order", () => {
  const { behavior } = addRecorder();
  assert.deepEqual(behavior.calls.slice(0, 3), ["onAttached", "onActivated", "start"]);
});

test("update gets the seconds of every frame", () => {
  const { behavior } = addRecorder();
  behavior.calls.length = 0;
  tick(0.25);
  tick(0.5);
  assert.deepEqual(behavior.calls, ["update 0.25", "update 0.5"]);
});

test("owner is the entity the behavior was added to", () => {
  const { entity, behavior } = addRecorder();
  assert.equal(behavior.owner, entity);
});

test("findComponent gives back the JavaScript behavior, not its engine side", () => {
  const { entity, behavior } = addRecorder();
  assert.equal(entity.findComponent(Evergine.type("Evergine.JavaScript.ScriptBehavior")), behavior);
});

test("engine is the C# behavior behind it", () => {
  const { behavior } = addRecorder();
  assert.equal(behavior.engine.scriptId, behavior.scriptId);
});

test("disabling a behavior deactivates it and stops its updates", () => {
  const { behavior } = addRecorder();
  behavior.isEnabled = false;
  tick(0.1);
  assert.equal(behavior.isEnabled, false);
  assert.equal(behavior.calls.includes("onDeactivated"), true);
  assert.equal(behavior.calls.at(-1), "onDeactivated");
});

test("removing its entity detaches it", () => {
  const { scene, entity, behavior } = addRecorder();
  scene.managers.entityManager.remove(entity);
  tick();
  assert.equal(behavior.calls.includes("onDetached"), true);
});

test("a behavior that throws is reported once and not called again", () => {
  takeErrors();
  let updates = 0;
  class Broken extends Evergine.Behavior {
    update() {
      updates++;
      throw new Error("update failed");
    }
  }
  inNewScene((scene) => scene.managers.entityManager.add(new Entity("e").addComponent(new Broken())));
  tick(0.1);
  tick(0.1);
  assert.equal(updates, 1);
  const reports = takeErrors();
  assert.equal(reports.length, 1);
  assert.equal(reports[0].where, "Broken.update");
});
