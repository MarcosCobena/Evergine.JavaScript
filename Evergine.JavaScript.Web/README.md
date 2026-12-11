# Evergine.JavaScript

Drive a running [Evergine](https://evergine.com/) web application from JavaScript.

The bridge has no wrapper per engine type. A handful of operations (create, get, set, call, subscribe, and their static forms) reach the whole public API by reflection, so a script can use any component, including one added to the engine tomorrow, with nothing written for it. Every engine object a script touches is a JavaScript `Proxy` over an object that lives in C#; its members are those of the C# type, in camelCase.

It is made of two projects:

| Project | What it is |
| --- | --- |
| `Evergine.JavaScript` | The bridge itself, `ScriptHost`. It takes calls as names and JSON text, knows nothing about the browser and is tested on the desktop. |
| `Evergine.JavaScript.Web` | The doors between a page and `ScriptHost` (`JavaScriptBridge`), and the JavaScript that uses them, `evergine-javascript.js`, with its declarations, `evergine-javascript.d.ts`. |

Both, with their tests, are in `Evergine.JavaScript.sln`, at the root of the repository.

The [playground](../samples/Playground/README.md) is a complete example of its use: [`Program.cs`](../samples/Playground/Evergine.Playground.Web/Program.cs) and [`playground.js`](../samples/Playground/Evergine.Playground.Web/wwwroot/playground/playground.js).

## Add it to an application

The application is an Evergine Blazor WebAssembly project, such as the Evergine web template makes.

### 1. Reference it

```xml
<ItemGroup>
	<ProjectReference Include="..\Evergine.JavaScript.Web\Evergine.JavaScript.Web.csproj" />
</ItemGroup>
```

### 2. Start it

Call `JavaScriptBridge.Start` once, after creating the `Application`. Its argument is how the application gives the script a new, empty scene, every time the script asks for one with `Evergine.reset`: build the scene, put it on screen, and call the callback it receives with the scene once entities can be added to it, which is where a C# scene runs its own `CreateScene`.

```csharp
var application = new MyApplication();
JavaScriptBridge.Start(ready => application.Container.Resolve<ScreenContextManager>().To(new ScreenContext(new ScriptedScene(ready))));
```

```csharp
public class ScriptedScene : Scene
{
    private readonly Action<Scene> created;

    public ScriptedScene(Action<Scene> created)
    {
        this.created = created;
    }

    protected override void CreateScene()
    {
        this.created(this);
    }
}
```

`JavaScriptBridge` only runs in a browser: if the analyzer warns about it (CA1416), mark the class that calls it with `[SupportedOSPlatform("browser")]`, as the playground's `Program` is.

### 3. Load it in the page

`evergine-javascript.js` is served at `_content/Evergine.JavaScript.Web/evergine-javascript.js` and defines the global `Evergine`. Load it after Blazor, with Blazor's automatic start turned off, and connect once the .NET runtime has started:

```html
<script src="_framework/blazor.webassembly.js" autostart="false"></script>
<script src="_content/Evergine.JavaScript.Web/evergine-javascript.js"></script>
```

```js
await Blazor.start();
await Evergine.connect();
// ... start the engine, then:
Evergine.on("error", ({ error, where }) => console.error(where, error));
Evergine.reset((scene) => {
  const { Entity, Transform3D, CubeMesh, MeshRenderer, MaterialComponent } = Object.fromEntries(
    ["Entity", "Transform3D", "CubeMesh", "MeshRenderer", "MaterialComponent"].map((name) => [name, Evergine.type(name)]));
  // ... build the scene
});
```

`Evergine.type` and the proxies ask the engine for the members of a type, so call them once the application has been initialized, as the playground does once its `Program` says the engine is ready.

### 4. Keep the engine whole when trimming

A script names types and members the trimmer cannot see. A trimmed build, such as a Release publish, has to keep every assembly a script may reach, with a [trimmer descriptor](https://learn.microsoft.com/dotnet/core/deploying/trimming/trimming-options#root-descriptors) like the playground's [`link-descriptor.xml`](../samples/Playground/Evergine.Playground.Web/link-descriptor.xml):

```xml
<linker>
  <assembly fullname="Evergine.JavaScript.Web" />
  <assembly fullname="Evergine.JavaScript" preserve="all" />
  <assembly fullname="Evergine.Framework" preserve="all" />
  <assembly fullname="Evergine.Components" preserve="all" />
  <assembly fullname="Evergine.Common" preserve="all" />
  <assembly fullname="Evergine.Mathematics" preserve="all" />
</linker>
```

```xml
<ItemGroup>
	<TrimmerRootDescriptor Include="link-descriptor.xml" />
</ItemGroup>
```

Add any other assembly passed to `JavaScriptBridge.Start`.

## Which types a script can use

Only types from the assemblies the bridge is given, so that a script cannot reach into the runtime or the file system by naming a type. By default, `ScriptHost.DefaultAssemblies`: `Evergine.Framework`, `Evergine.Components`, `Evergine.Common`, `Evergine.Mathematics` and `Evergine.JavaScript`. To add others, such as the application's own components, pass them:

```csharp
JavaScriptBridge.Start(requestScene, ScriptHost.DefaultAssemblies.Append(typeof(MyComponent).Assembly));
```

A type is named by its full name, `Evergine.Framework.Graphics.Transform3D`, or by its short one, `Transform3D`, when no other type among those assemblies has it.

## The JavaScript API

### `Evergine`

| Member | What it does |
| --- | --- |
| `connect(runtime)` | Finds the methods `JavaScriptBridge` exports. Returns a promise; call it once, after `Blazor.start()`. In Blazor the runtime is found on its own; anywhere else, pass the one `dotnet.create()` gave. |
| `reset(onScene)` | Throws away every object, listener and behavior made so far and asks the application for a new, empty scene. `onScene(scene)` is called with it on the engine's next frame. After several resets in a row, only the last one's `onScene` runs, with the last one's scene. |
| `type(name)` | The engine type with that full or short name. |
| `on("error", listener)` | Listens to errors raised where no caller can catch them: `listener({ error, where })`, where `where` is `"reset"`, `"scene"` (thrown by `onScene`), `"<Behavior>.<method>"` or `"<event> listener"`. |
| `Vector2`, `Vector3`, `Vector4`, `Quaternion`, `Color` | Value types, in JavaScript. |
| `Behavior` | The base class of per-frame logic written in JavaScript. |
| `EvergineError` | What the engine's errors are thrown as. |

Every other mistake, such as an unknown member or arguments that fit no overload, is thrown where it happens as an `EvergineError`.

### Engine objects

The members of an object are those of its C# type, in camelCase; PascalCase works too.

```js
const Entity = Evergine.type("Entity");
const Transform3D = Evergine.type("Transform3D");

const entity = new Entity("Cube").addComponent(new Transform3D());
const transform = entity.findComponent(Transform3D);
transform.localPosition = new Evergine.Vector3(0, 1, 0);
scene.managers.entityManager.add(entity);
```

- `new T(args..., { init })` stands for C#'s `new T(args...) { Init = ... }`: a trailing plain object is the initializer, never an argument.
- Static members are on the type: `Evergine.type("DefaultResourcesIDs").standardEffectID`.
- A type is also what a generic method takes: `entity.findComponent(Transform3D)` stands for `FindComponent<Transform3D>()`.
- `instanceof` works with engine types, for an object of exactly that type: `component instanceof Transform3D`.
- Events read as in C#, with `add` and `remove` in place of `+=` and `-=`; the listener gets the same arguments, the sender first: `body.collisionStarted.add((sender, info) => ...)`.
- A method with `out` parameters returns them next to its result, by name: `const { result, hit } = physics.rayCast(origin, direction, 50)`.

### Value types

`Vector2`, `Vector3`, `Vector4`, `Quaternion` and `Color` are plain JavaScript classes with value semantics, as in C#: reading `transform.position` gives a copy, and changing that copy changes nothing until it is assigned back. Any other struct comes as a plain object.

### Behaviors

Extend `Evergine.Behavior` and override any of `onAttached`, `onActivated`, `start`, `update(seconds)`, `onDeactivated` and `onDetached`. `this.owner` is the entity it was added to, and `this.engine` the C# component behind it. A behavior whose method throws is reported through `on("error")` and not called again.

```js
class Spin extends Evergine.Behavior {
  update(seconds) {
    const transform = this.owner.findComponent(Transform3D);
    transform.localRotation = transform.localRotation.add(new Evergine.Vector3(0, seconds, 0));
  }
}

entity.addComponent(new Spin());
```

## Tests

`tests/` holds the tests of this API: they load `evergine-javascript.js` in Node against the real `ScriptHost`, started by `Evergine.JavaScript.TestHost` as an application would start it, and go through each part of the API above. Run them with `npm test` from that folder. A change that makes one fail changes what scripts can rely on.

## Declarations for an editor

`evergine-javascript.d.ts`, served next to the script, declares the API and the common engine types under the `Evergine` namespace, for an editor's completion. The playground loads it into Monaco and adds [`playground.d.ts`](../samples/Playground/Evergine.Playground.Web/wwwroot/playground/playground.d.ts), which declares the globals its scripts see, as an example of exposing them without the namespace.
