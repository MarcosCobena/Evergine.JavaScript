# Hello World

The smallest application that drives [Evergine](https://evergine.com/) from JavaScript: a page that adds a cube to the scene made in Evergine Studio.

```js
EvergineJS.reset(function (scene) {
  const { Entity } = Evergine.Framework;
  const { Transform3D } = Evergine.Framework.Graphics;
  // ...
  scene.managers.entityManager.add(new Entity("Cube")
    .addComponent(new Transform3D())
    .addComponent(new CubeMesh())
    .addComponent(new MeshRenderer())
    .addComponent(new MaterialComponent({ material: material.material })));
});
```

It is the project Evergine Studio creates with the Web (WebGL2.0) template, untouched but for what [Evergine.JavaScript](../../Evergine.JavaScript.Web/README.md) needs, so the history of this folder shows both:

| File | What changes |
| --- | --- |
| `HelloWorld.Web/HelloWorld.Web.csproj` | References `Evergine.JavaScript.Web`. |
| `HelloWorld.Web/Program.cs` | Starts the bridge, which hands the script the scene from Evergine Studio once it has started. |
| `HelloWorld.Web/link-descriptor.xml` | Keeps whole every assembly a script may reach, for trimmed builds. |
| `HelloWorld.Web/wwwroot/index.html` | Loads `evergine-javascript.js` and runs the script once the engine is ready. |

Every `EvergineJS.reset` gets that same scene, with whatever earlier scripts left in it: the page resets only once. An application that runs its script again, such as the [playground](../Playground/README.md), gives it a new scene every time.

## Requirements

- .NET SDK 10 (see `global.json` at the root of the repository).
- The `wasm-tools` workload: `dotnet workload install wasm-tools`.

## Run it

From this folder:

```
dotnet run --project HelloWorld.Web.Server
```

Then open https://localhost:5001.

## Open it in Evergine Studio

Open `HelloWorld.weproj` from the Evergine Launcher with the Studio version that matches the project's Evergine version.
