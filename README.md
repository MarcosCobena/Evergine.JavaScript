# Evergine.JavaScript

Drive a running [Evergine](https://evergine.com/) application from JavaScript. A script sees the engine's own types and members (in camelCase): every object it touches is a proxy over an object that lives in C#, reached by reflection. Events read as in C#, with `add` and `remove` in place of `+=` and `-=` (`body.collisionStarted.add((sender, info) => ...)`), and a method with `out` parameters returns them next to its result, by name (`const { result, hit } = physics.rayCast(origin, direction, 50)`).

```js
const assets = scene.managers.assetSceneManager;
const effect = assets.load(Effect, DefaultResourcesIDs.standardEffectID);
// ...
```

To use it in an application, see [its documentation](Evergine.JavaScript.Web/README.md). The [playground](samples/Playground/README.md), a page with the engine on one side and an editor on the other, is a complete example: try it at https://marcoscobena.github.io/Evergine.JavaScript/Playground/. The [designer](samples/Designer/README.md), a small Tinkercad-like editor made with Vite and TypeScript on top of the default Evergine template, shows how a web team can build the 3D part of an application without writing C#.

## Projects

| Project | What it is |
| --- | --- |
| `Evergine.JavaScript` | The bridge: everything a script reaches. It takes calls as names and JSON text and knows nothing about the browser, so it is tested on the desktop. |
| `Evergine.JavaScript.Tests` | xUnit tests of the bridge. |
| `Evergine.JavaScript.Web` | The doors from a page's JavaScript into the bridge, and that JavaScript, with its tests in `tests/`. |
| `Evergine.JavaScript.TestHost` | Starts the bridge with no browser and no graphics, for the JavaScript tests to run against in Node. |

All of them are in `Evergine.JavaScript.sln`. The samples, in `samples/`, have their own solutions.

It depends only on the public Evergine packages from nuget.org.

## Requirements

- .NET SDK 10 (see `global.json`).
- The `wasm-tools` workload, for `Evergine.JavaScript.TestHost`: `dotnet workload install wasm-tools`.
- Node 22 or later, for the tests of the JavaScript API.

## Test it

The C# side, with xUnit:

```
dotnet test Evergine.JavaScript.sln
```

The JavaScript API. `npm test` builds `Evergine.JavaScript.TestHost` and runs `evergine-javascript.js` against the real bridge in Node, with no browser:

```
cd Evergine.JavaScript.Web/tests
npm test
```

Both run on every pull request and every push to `main`.

## Update Evergine

Every Evergine package reference carries the same version, written out in full, here and in the samples: replace the version everywhere at once.

## License

[MIT](LICENSE).
