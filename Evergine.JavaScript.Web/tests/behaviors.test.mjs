import assert from "node:assert/strict";
import { test } from "node:test";
import { Evergine, inNewScene, takeErrors, tick } from "./host.mjs";

const { Behavior, Component, Entity } = Evergine.Framework;
const { Transform3D } = Evergine.Framework.Graphics;

class Recorder extends Behavior {
  calls = [];
  onLoaded() { this.calls.push("onLoaded"); }
  onAttached() { this.calls.push("onAttached"); }
  onActivated() { this.calls.push("onActivated"); }
  start() { this.calls.push("start"); }
  update(seconds) { this.calls.push(`update ${seconds}`); }
  onDeactivated() { this.calls.push("onDeactivated"); }
  onDetached() { this.calls.push("onDetached"); }
  onDestroy() { this.calls.push("onDestroy"); }
}

class Marker extends Component {
  calls = [];
  onLoaded() { this.calls.push("onLoaded"); }
  onAttached() { this.calls.push("onAttached"); }
  onActivated() { this.calls.push("onActivated"); }
  start() { this.calls.push("start"); }
  onDeactivated() { this.calls.push("onDeactivated"); }
  onDetached() { this.calls.push("onDetached"); }
  onDestroy() { this.calls.push("onDestroy"); }
}

function add(ScriptType) {
  return inNewScene((scene) => {
    const script = new ScriptType();
    const entity = new Entity("e").addComponent(script);
    scene.managers.entityManager.add(entity);
    return { scene, entity, script };
  });
}

test("a behavior is loaded, attached, activated and started, in that order", () => {
  const { script } = add(Recorder);
  assert.deepEqual(script.calls.slice(0, 4), ["onLoaded", "onAttached", "onActivated", "start"]);
});

test("update gets the seconds of every frame", () => {
  const { script } = add(Recorder);
  script.calls.length = 0;
  tick(0.25);
  tick(0.5);
  assert.deepEqual(script.calls, ["update 0.25", "update 0.5"]);
});

test("a component is loaded, attached, activated and started, in that order", () => {
  const { script } = add(Marker);
  assert.deepEqual(script.calls.slice(0, 4), ["onLoaded", "onAttached", "onActivated", "start"]);
});

test("a component is not updated", () => {
  const { script } = add(Marker);
  script.calls.length = 0;
  tick(0.25);
  assert.deepEqual(script.calls, []);
});

test("owner is the entity the component was added to", () => {
  const { entity, script } = add(Marker);
  assert.equal(script.owner, entity);
});

test("the members of the C# base are there", () => {
  const { script } = add(Recorder);
  assert.equal(script.isEnabled, true);
  assert.equal(typeof script.scriptId, "number");
});

test("findComponent gives back the JavaScript object, not its engine side", () => {
  const { entity, script } = add(Recorder);
  assert.equal(entity.findComponent(Evergine.JavaScript.ScriptBehavior), script);
});

test("a JavaScript behavior is an instance of Behavior and of Component, as in C#", () => {
  const behavior = new Recorder();
  assert.equal(behavior instanceof Recorder, true);
  assert.equal(behavior instanceof Behavior, true);
  assert.equal(behavior instanceof Component, true);
});

test("a JavaScript component is not an instance of Behavior", () => {
  assert.equal(new Marker() instanceof Behavior, false);
});

test("Behavior on its own cannot be created, because it is abstract", () => {
  assert.throws(() => new Behavior(), { name: "EvergineError", message: "Behavior is abstract and cannot be created." });
});

test("a type with no script counterpart cannot be extended", () => {
  class Moved extends Transform3D {}
  assert.throws(() => new Moved(), { name: "EvergineError", message: "Transform3D cannot be extended from a script; only Component and Behavior can." });
});

test("disabling a behavior deactivates it and stops its updates", () => {
  const { script } = add(Recorder);
  script.isEnabled = false;
  tick(0.1);
  assert.equal(script.isEnabled, false);
  assert.equal(script.calls.includes("onDeactivated"), true);
  assert.equal(script.calls.at(-1), "onDeactivated");
});

test("removing its entity detaches and destroys it", () => {
  const { scene, entity, script } = add(Marker);
  scene.managers.entityManager.remove(entity);
  tick();
  assert.equal(script.calls.includes("onDetached"), true);
  assert.equal(script.calls.at(-1), "onDestroy");
});

test("a behavior that throws is reported once and not called again", () => {
  takeErrors();
  let updates = 0;
  class Broken extends Behavior {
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
