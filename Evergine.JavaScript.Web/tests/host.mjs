// Starts .NET in Node with Evergine.JavaScript.TestHost, which starts the bridge as an application would, and loads
// the bridge's JavaScript on top. Every test file runs in a process of its own, so each gets a runtime of its own.

import { fileURLToPath, pathToFileURL } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const framework = `${here}../../Evergine.JavaScript.TestHost/bin/Release/net10.0/wwwroot/_framework/dotnet.js`;
const script = `${here}../wwwroot/evergine-javascript.js`;

const { dotnet } = await import(pathToFileURL(framework));
const runtime = await dotnet.create();
await runtime.runMain();
await import(pathToFileURL(script));
await globalThis.Evergine.connect(runtime);

const testHost = (await runtime.getAssemblyExports("Evergine.JavaScript.TestHost.dll")).Evergine.JavaScript.TestHost.Program;

export const Evergine = globalThis.Evergine;

// What Evergine.on("error") has reported since the last call.
const errors = [];
Evergine.on("error", (report) => errors.push(report));

export function takeErrors() {
  return errors.splice(0);
}

// Runs one frame of the engine.
export function tick(seconds = 0) {
  testHost.Tick(seconds);
}

// Resets to a new scene, builds it with build(scene) and returns what that returned. The scene is built on the next
// frame, as in an application.
export function inNewScene(build) {
  let result;
  Evergine.reset((scene) => {
    result = build(scene);
  });
  tick();
  return result;
}
