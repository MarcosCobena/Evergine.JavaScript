# Evergine Designer

A small Tinkercad-like designer whose 3D side is all TypeScript: add boxes, spheres, cylinders, cones, tori, pyramids and capsules to a work plane, pick them with the mouse, drag them over the grid, and turn, resize and colour them from an inspector.

It shows that a web team can build the 3D part of an application with [Evergine](https://evergine.com/) in its usual tooling (Vite, TypeScript, npm, Vitest and any editor) without opening Visual Studio or writing C#. The engine is built once and then used as a dependency, like any npm package, through [Evergine.JavaScript](../../README.md).

## How it is made

The C# side is the default Evergine template for Windows and Web, as Evergine Studio creates it, plus the few lines that start the bridge:

| Project | What it is |
| --- | --- |
| `Evergine.Designer` | The template's shared project: its application and `MyScene`, which Evergine Studio edits in `Content/Scenes/MyScene.wescene`: the camera, the sun and the environment. The only addition is `MyScene.Created`, which hands the scene to the page once it exists. |
| `Evergine.Designer.Windows` | The template's DirectX 12 launcher, so the project opens in Evergine Studio. |
| `Evergine.Designer.Web` | The Blazor WebAssembly host: it starts the engine on the page's canvas and the bridge, `JavaScriptBridge`. It has no page of its own. |
| `designer` | The web application, made with Vite and TypeScript: the page, the work plane, the shapes, the camera, the mouse and the panels. |

Everything in `designer/src` talks to the engine through the bridge, with the engine's own types (`Entity`, `Transform3D`, `CubeMesh`, `StandardMaterial`...). It is split in two:

- What knows nothing about the engine, and is tested with Vitest in `designer/tests`: the design itself (`model/`), the maths of picking, snapping and the orbit camera (`math/`, `input/orbit.ts`).
- What keeps the engine in step with it: `engine/` starts it, `view/` adds and updates entities, `input/controller.ts` turns DOM events into changes, and `ui/` holds the panels.

Shapes are picked in TypeScript, by casting a ray from the camera against each shape's box, whose bounds come from the engine's own mesh. The template's sky is computed with compute shaders, which WebGL 2 does not have, so the designer turns it off and lets the camera clear to a light colour (`view/environment.ts`).

## Requirements

- .NET SDK 10 (see `global.json` at the root of the repository) and the `wasm-tools` workload, `dotnet workload install wasm-tools`, to build the engine once.
- Node 22 or later.

## Run it

From `designer`:

```
npm install
npm run engine
npm run dev
```

`npm run engine` publishes `Evergine.Designer.Web` into `designer/.engine`; run it again only when the C# side or the content changes. From then on `npm run dev` is plain Vite, with hot reload of the TypeScript and no .NET process running. Open http://localhost:5173.

`npm run build` makes a static site in `designer/dist`, engine included, that any web server can serve.

## Test it

From `designer`:

```
npm run typecheck
npm test
```

Neither needs the engine. They run on every pull request and every push to `main`, with a build of both solutions.

## Open it in Evergine Studio

Open `Evergine.Designer.weproj` from the Evergine Launcher with the Studio version that matches the project's Evergine version. Studio builds and runs `Evergine.Designer.Windows`. Changes to the scene reach the web after `npm run engine`.

## Update Evergine

Every Evergine package reference and `Evergine.Core` in `Evergine.Designer.weproj` carry the same version, written out in full: replace the version everywhere at once.
