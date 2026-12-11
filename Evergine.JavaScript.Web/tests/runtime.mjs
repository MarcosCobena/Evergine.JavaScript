// Starts .NET in Node with what Evergine.JavaScript.TestHost builds and connects the bridge's JavaScript to it. Every
// test file runs in a process of its own, so each gets a runtime of its own.

import { fileURLToPath, pathToFileURL } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const framework = `${here}../../Evergine.JavaScript.TestHost/bin/Release/net10.0/wwwroot/_framework/dotnet.js`;
const script = `${here}../wwwroot/evergine-javascript.js`;

// runMain says whether the test host's Main, which starts the bridge as an application would, runs first.
export async function startRuntime({ runMain }) {
  const { dotnet } = await import(pathToFileURL(framework));
  const runtime = await dotnet.create();
  if (runMain) {
    await runtime.runMain();
  }
  await import(pathToFileURL(script));
  await globalThis.Evergine.connect(runtime);
  return runtime;
}
