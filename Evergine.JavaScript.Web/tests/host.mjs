// Starts the bridge as an application would, through Evergine.JavaScript.TestHost, and drives the engine's frames.

import { startRuntime } from "./runtime.mjs";

const runtime = await startRuntime({ runMain: true });
const testHost = (await runtime.getAssemblyExports("Evergine.JavaScript.TestHost.dll")).Evergine.JavaScript.TestHost.Program;

export const Evergine = globalThis.Evergine;

const errors = [];
Evergine.on("error", (report) => errors.push(report));

export function takeErrors() {
  return errors.splice(0);
}

export function tick(seconds = 0) {
  testHost.Tick(seconds);
}

// The scene is built on the next frame, as in an application.
export function inNewScene(build) {
  let result;
  Evergine.reset((scene) => {
    result = build(scene);
  });
  tick();
  return result;
}
