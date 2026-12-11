# Evergine Playground

Drive a running [Evergine](https://evergine.com/) web app from JavaScript. The page runs the engine on WebGL 2 on the left and an editor on the right; every time the code changes, the scene is built again from it.

Try it at https://marcoscobena.github.io/Evergine.JavaScript/Playground/.

```js
const assets = scene.managers.assetSceneManager;
const effect = assets.load(Effect, DefaultResourcesIDs.standardEffectID);
// ...
```

Scripts reach the engine through [Evergine.JavaScript](../../README.md), which the playground uses like any other application would.

## Projects

| Project | What it is |
| --- | --- |
| `Evergine.Playground` | What the playground adds on every platform: its application, the empty scene a script builds and the frame counter. |
| `Evergine.Playground.Tests` | xUnit tests of the playground. |
| `Evergine.Playground.Web` | The Blazor WebAssembly app: the page, the editor and the examples, on top of `Evergine.JavaScript.Web`. |
| `Evergine.Playground.Windows` | A DirectX 12 desktop launcher, so the project opens in Evergine Studio. It starts the application with no scene. |

As in the Evergine templates, there is one solution per profile, each with the libraries, the tests and that profile's project: `Evergine.Playground.Web.sln` and `Evergine.Playground.Windows.sln`, the one Evergine Studio opens.

## Requirements

- .NET SDK 10 (see `global.json` at the root of the repository).
- The `wasm-tools` workload: `dotnet workload install wasm-tools`. Release builds are published with AOT compilation, which needs it and takes several minutes; `dotnet run` does not use AOT.

## Run it

From this folder:

```
dotnet run --project Evergine.Playground.Web
```

Then open http://localhost:5090.

## Test it

```
dotnet test Evergine.Playground.Web.sln
```

The tests run on every pull request and every push to `main`.

## Open it in Evergine Studio

Open `Evergine.Playground.weproj` from the Evergine Launcher with the Studio version that matches the project's Evergine version. Studio builds and runs `Evergine.Playground.Windows`.

## Update Evergine

Every Evergine package reference, here and in the library, and `Evergine.Core` in `Evergine.Playground.weproj` carry the same version, written out in full: Evergine Studio reads the versions as written and offers to rewrite any it does not understand. Evergine Studio updates the playground's together; by hand, replace the version everywhere at once.
