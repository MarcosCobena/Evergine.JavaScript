# Evergine.JavaScript

Drive a running [Evergine](https://evergine.com/) web application from JavaScript.

The bridge has no wrapper per engine type. A handful of operations (create, get, set, call, subscribe, and their static forms) reach the whole public API by reflection, so a script can use any component, including one added to the engine tomorrow, with nothing written for it. Types are reached through their C# namespaces, `Evergine.Framework.Entity`, and every engine object a script touches is a JavaScript `Proxy` over an object that lives in C#; its members are those of the C# type, in camelCase.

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

Call `JavaScriptBridge.Start` once, after creating the `Application`. Its argument is how the application gives the script a new, empty scene, every time the script asks for one with `EvergineJS.reset`: build the scene, put it on screen, and call the callback it receives with the scene once entities can be added to it, which is where a C# scene runs its own `CreateScene`.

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

`evergine-javascript.js` is served at `_content/Evergine.JavaScript.Web/evergine-javascript.js` and defines two globals: `Evergine`, the C# namespace, and `EvergineJS`, what the bridge adds. Load it after Blazor, with Blazor's automatic start turned off, and connect once the .NET runtime has started:

```html
<script src="_framework/blazor.webassembly.js" autostart="false"></script>
<script src="_content/Evergine.JavaScript.Web/evergine-javascript.js"></script>
```

```js
await Blazor.start();
await EvergineJS.connect();
// ... start the engine, then:
EvergineJS.on("error", ({ error, where }) => console.error(where, error));
EvergineJS.reset((scene) => {
  const { Entity } = Evergine.Framework;
  const { Transform3D } = Evergine.Framework.Graphics;
  const { CubeMesh, MaterialComponent, MeshRenderer } = Evergine.Components.Graphics3D;
  // ... build the scene
});
```

Namespaces, types and proxies ask the engine what they hold, so use them once the application has been initialized, as the playground does once its `Program` says the engine is ready.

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

A type is reached through its namespace, as in C#: `Evergine.Framework.Graphics.Transform3D`, or `const { Transform3D } = Evergine.Framework.Graphics`, which reads as a `using`. There are no short names: a script that names `Transform3D` alone would stop working the day another assembly adds a type with that name. The namespaces of other assemblies, such as the application's own, are under `EvergineJS.global`, as under `global::` in C#: `EvergineJS.global.MyGame.Components.Health`.

## The JavaScript API

### `Evergine`

The C# namespace `Evergine`, and nothing else: its child namespaces and types, `Evergine.Framework.Entity`, `Evergine.Mathematics.Vector3`... A name that is neither a namespace nor a type gives `undefined`. `Object.keys(Evergine.Framework)` lists what a namespace holds.

### `EvergineJS`

| Member | What it does |
| --- | --- |
| `connect(runtime)` | Finds the methods `JavaScriptBridge` exports. Returns a promise; call it once, after `Blazor.start()`. In Blazor the runtime is found on its own; anywhere else, pass the one `dotnet.create()` gave. |
| `reset(onScene)` | Throws away every object, listener, component and behavior made so far and asks the application for a new, empty scene. `onScene(scene)` is called with it on the engine's next frame. After several resets in a row, only the last one's `onScene` runs, with the last one's scene. |
| `global` | The root of every namespace, as `global::` in C#: `EvergineJS.global.Evergine` is `Evergine`, and the namespaces of the application's own assemblies are here too. |
| `on("error", listener)` | Listens to errors raised where no caller can catch them: `listener({ error, where })`, where `where` is `"reset"`, `"scene"` (thrown by `onScene`), `"<Class>.<method>"` or `"<event> listener"`. |
| `EvergineError` | What the engine's errors are thrown as. |

Every other mistake, such as an unknown member or arguments that fit no overload, is thrown where it happens as an `EvergineError`.

### Engine objects

The members of an object are those of its C# type, in camelCase; PascalCase works too.

```js
const { Entity } = Evergine.Framework;
const { Transform3D } = Evergine.Framework.Graphics;
const { Vector3 } = Evergine.Mathematics;

const entity = new Entity("Cube").addComponent(new Transform3D());
const transform = entity.findComponent(Transform3D);
transform.localPosition = new Vector3(0, 1, 0);
scene.managers.entityManager.add(entity);
```

- `new T(args..., { init })` stands for C#'s `new T(args...) { Init = ... }`: a trailing plain object is the initializer, never an argument.
- Static members are on the type: `Evergine.Framework.DefaultResourcesIDs.standardEffectID`.
- A type is also what a generic method takes: `entity.findComponent(Transform3D)` stands for `FindComponent<Transform3D>()`.
- `instanceof` works with engine types, for an object of exactly that type, `component instanceof Transform3D`, and for an instance of a class written in JavaScript, with every C# base of the class it extends.
- Events read as in C#, with `add` and `remove` in place of `+=` and `-=`; the listener gets the same arguments, the sender first: `body.collisionStarted.add((sender, info) => ...)`.
- A method with `out` parameters returns them next to its result, by name: `const { result, hit } = physics.rayCast(origin, direction, 50)`.

### Structs

A struct is a value, as in C#: reading `transform.position` gives a copy, and changing that copy changes nothing until it is assigned back. Assigning one to another variable, `const b = a`, shares the object, as with any JavaScript object: changing `b.x` changes `a.x`. It is copied when it crosses into C#.

A struct, such as `Matrix4x4` or `BoundingBox`, is a JavaScript object with its fields. Reading or writing a field stays in JavaScript; everything else is C#'s own and runs in .NET on a copy of the value: constructors, static members and methods. A method that changes the value, such as `matrix.invert()`, changes it in JavaScript too, as it would a C# variable.

`Vector2`, `Vector3`, `Vector4` and `Quaternion`, in `Evergine.Mathematics`, and `Color`, in `Evergine.Common.Graphics`, have their whole C# API too, but the operations below are written in JavaScript, so the arithmetic a script does every frame does not leave it. Any other member, such as `Vector3.transform(v, matrix)`, is a call into .NET, far slower: avoid making hundreds of them per frame.

| Type | Written in JavaScript |
| --- | --- |
| `Vector2` | `zero`, `one`, `add`, `subtract`, `scale`, `length`, `clone` |
| `Vector3` | `zero`, `one`, `up`, `down`, `right`, `left`, `forward`, `backward`, `unitX`, `unitY`, `unitZ`, `lerp`, `dot`, `cross`, `distance`, `normalize`, `add`, `subtract`, `scale`, `multiply`, `length`, `clone` |
| `Vector4` | `clone` |
| `Quaternion` | `identity`, `createFromYawPitchRoll`, `createFromAxisAngle`, `multiply`, `clone` |
| `Color` | `fromHex`, `lerp`, `clone` and the colors `white`, `black`, `red`, `green`, `lime`, `blue`, `yellow`, `cyan`, `magenta`, `gray`, `orange`, `purple`, `cornflowerBlue`, `transparent` |

So are their constructors without arguments or with one per component, the last one optional in `Color`. Any other, such as `new Vector3(2)`, `new Vector4(vector3, 1)` or `new Color("#ff8000")`, is C#'s.

They behave as in C#: `v.normalize()` changes `v` and returns its previous length, and `Vector3.normalize(v)` returns a new vector. The differences are:

- `add`, `subtract`, `scale`, `multiply` and `clone` on an instance do not exist in C#, where the first four are operators. They return a new value. `toString` writes the value in a format of its own.
- `new Quaternion()` is the identity, not four zeros.
- `Color.lerp` with an amount below 0 or above 1 may give channels out of range, which are clamped when the color crosses into C#; in C# they overflow the byte.

Some of C# is out of reach for every struct: operators and indexers; overloads that take pointers; and overloads that fill an array they are given, which C# does on a copy. A single whole number, as in `new Color(128)`, is taken for a packed color, not for a gray.

### Components and behaviors written in JavaScript

Extend `Evergine.Framework.Component`, or `Evergine.Framework.Behavior` for per-frame logic, and override the lifecycle methods of the C# class, in camelCase: `onLoaded`, `onAttached`, `onActivated`, `start`, `onDeactivated`, `onDetached`, `onDestroy` and, for a behavior, `update(seconds)`. The members of the C# class are there too: `this.owner` is the entity it was added to. Behind each instance, the engine holds a `ScriptComponent` or a `ScriptBehavior` that tells the script what happens to it. No other engine type can be extended. A component or behavior whose method throws is reported through `on("error")` and not called again.

```js
const { Behavior } = Evergine.Framework;

class Spin extends Behavior {
  start() {
    this.transform = this.owner.findComponent(Transform3D);
  }

  update(seconds) {
    const rotation = this.transform.localRotation;
    rotation.y += seconds;
    this.transform.localRotation = rotation;
  }
}

entity.addComponent(new Spin());
```

## Tests

`tests/` holds the tests of this API: they load `evergine-javascript.js` in Node against the real `ScriptHost`, started by `Evergine.JavaScript.TestHost` as an application would start it, and go through each part of the API above. Run them with `npm test` from that folder. A change that makes one fail changes what scripts can rely on.

## Declarations for an editor

`evergine-javascript.d.ts`, served next to the script, declares the API under `EvergineJS` and the common engine types in their C# namespaces, for an editor's completion. The playground loads it into Monaco and adds [`playground.d.ts`](../samples/Playground/Evergine.Playground.Web/wwwroot/playground/playground.d.ts), which declares the globals its scripts see, as an example of exposing them without the namespace.
