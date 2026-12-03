# Evergine Playground

Drive a running [Evergine](https://evergine.com/) web app from JavaScript. The page runs the engine on WebGL 2 on the left and an editor on the right; every time the code changes, the scene is built again from it.

```js
const assets = scene.managers.assetSceneManager;
const effect = assets.load(Effect, DefaultResourcesIDs.standardEffectID);
// ...
```

The script sees the engine's own types and members (in camelCase): every object it touches is a proxy over an object that lives in C#, reached by reflection.

## Projects

| Project | What it is |
| --- | --- |
| `Evergine.Playground.Bridge` | Everything the script reaches. It takes calls as names and JSON text and knows nothing about the browser, so it is tested on the desktop. |
| `Evergine.Playground.Bridge.Tests` | xUnit tests of the bridge. |
| `Evergine.Playground.Web` | The Blazor WebAssembly app: the page, the editor, the examples and the doors from JavaScript into the bridge. |

It depends only on the public Evergine packages from nuget.org.

## Requirements

- .NET SDK 10 (see `global.json`).
- The `wasm-tools` workload: `dotnet workload install wasm-tools`.

## Run it

```
dotnet run --project Evergine.Playground.Web
```

Then open http://localhost:5090.

## Test it

```
dotnet test
```

## Update Evergine

The Evergine version lives in two places that must match:

- `EvergineVersion` in `Directory.Build.props`, for the NuGet packages.
- `Version` of `Evergine.Core` in `Evergine.Playground.weproj`, for the content tooling.

## License

[MIT](LICENSE).
