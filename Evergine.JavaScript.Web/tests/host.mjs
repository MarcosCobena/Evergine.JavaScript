// Starts the bridge as an application would, through Evergine.JavaScript.TestHost, and drives the engine's frames.

import { bridgeCalls, startRuntime } from "./runtime.mjs";

const runtime = await startRuntime({ runMain: true });
const testHost = (await runtime.getAssemblyExports("Evergine.JavaScript.TestHost.dll")).Evergine.JavaScript.TestHost.Program;

export const Evergine = globalThis.Evergine;
export const EvergineJS = globalThis.EvergineJS;
export const TestHost = Evergine.JavaScript.TestHost;
export { bridgeCalls };

const errors = [];
EvergineJS.on("error", (report) => errors.push(report));

export function takeErrors() {
  return errors.splice(0);
}

export function tick(seconds = 0) {
  testHost.Tick(seconds);
}

// The scene is built on the next frame, as in an application.
export function inNewScene(build) {
  let result;
  EvergineJS.reset((scene) => {
    result = build(scene);
  });
  tick();
  return result;
}
