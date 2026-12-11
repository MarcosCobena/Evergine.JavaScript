# Evergine Playground

Drive a running [Evergine](https://evergine.com/) web app from JavaScript. The page runs the engine on WebGL 2 on the left and an editor on the right; every time the code changes, the scene is built again from it.

Try it at https://marcoscobena.github.io/EverginePlayground/.

```js
const assets = scene.managers.assetSceneManager;
const effect = assets.load(Effect, DefaultResourcesIDs.standardEffectID);
// ...
```

The script sees the engine's own types and members (in camelCase): every object it touches is a proxy over an object that lives in C#, reached by reflection. That bridge, `Evergine.JavaScript`, is a library of its own that other applications can use: see [its documentation](Evergine.JavaScript.Web/README.md). Events read as in C#, with `add` and `remove` in place of `+=` and `-=` (`body.collisionStarted.add((sender, info) => ...)`), and a method with `out` parameters returns them next to its result, by name (`const { result, hit } = physics.rayCast(origin, direction, 50)`).

## Projects

| Project | What it is |
| --- | --- |
| `Evergine.JavaScript` | The bridge: everything a script reaches. It takes calls as names and JSON text and knows nothing about the browser, so it is tested on the desktop. |
| `Evergine.JavaScript.Tests` | xUnit tests of the bridge. |
| `Evergine.JavaScript.Web` | The doors from a page's JavaScript into the bridge, and that JavaScript, with its tests in `tests/`. |
| `Evergine.JavaScript.TestHost` | Starts the bridge with no browser and no graphics, for the JavaScript tests to run against in Node. |
| `Evergine.Playground` | What the playground adds on every platform: its application, the empty scene a script builds and the frame counter. |
| `Evergine.Playground.Tests` | xUnit tests of the playground. |
| `Evergine.Playground.Web` | The Blazor WebAssembly app: the page, the editor and the examples, on top of `Evergine.JavaScript.Web`. |
| `Evergine.Playground.Windows` | A DirectX 12 desktop launcher, so the project opens in Evergine Studio. It starts the application with no scene. |

As in the Evergine templates, there is one solution per profile, each with the libraries, the tests and that profile's project: `Evergine.Playground.Web.sln` and `Evergine.Playground.Windows.sln`, the one Evergine Studio opens. The bridge has a solution of its own, `Evergine.JavaScript.sln`, with its projects and its tests and nothing of the playground.

It depends only on the public Evergine packages from nuget.org.

## Requirements

- .NET SDK 10 (see `global.json`).
- The `wasm-tools` workload: `dotnet workload install wasm-tools`. Release builds are published with AOT compilation, which needs it and takes several minutes; `dotnet run` does not use AOT.

## Run it

```
dotnet run --project Evergine.Playground.Web
```

Then open http://localhost:5090.

## Test it

The bridge's C# side and the playground, with xUnit:

```
dotnet test Evergine.JavaScript.sln
dotnet test Evergine.Playground.Web.sln
```

The JavaScript API, with Node 22 or later. `npm test` builds `Evergine.JavaScript.TestHost` (it needs the `wasm-tools` workload) and runs `evergine-javascript.js` against the real bridge in Node, with no browser:

```
cd Evergine.JavaScript.Web/tests
npm test
```

Both run on every pull request and every push to `main`.

## Open it in Evergine Studio

Open `Evergine.Playground.weproj` from the Evergine Launcher with the Studio version that matches the project's Evergine version. Studio builds and runs `Evergine.Playground.Windows`.

## Update Evergine

Every Evergine package reference and `Evergine.Core` in `Evergine.Playground.weproj` carry the same version, written out in full: Evergine Studio reads the versions as written and offers to rewrite any it does not understand. Evergine Studio updates them all together; by hand, replace the version everywhere at once.

## License

[MIT](LICENSE).
