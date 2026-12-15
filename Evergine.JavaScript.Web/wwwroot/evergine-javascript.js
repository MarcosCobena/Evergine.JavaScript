// The JavaScript face of Evergine. Two globals:
//
// - Evergine is the C# namespace Evergine and nothing else: Evergine.Framework.Entity is the type Entity, and
//   `const { Transform3D } = Evergine.Framework.Graphics` brings a type in as a using would. A namespace asks
//   .NET once what it holds (Namespace); a type asks once for its members (Describe).
// - EvergineJS is what the bridge adds: connect, reset, on, EvergineError, and global, the root of every
//   namespace, as global:: in C#, for namespaces other than Evergine.
//
// Every engine object a script touches is a Proxy over a handle held by the C# side (ScriptHost); reading a
// property, writing one or calling a method becomes one synchronous call into .NET, through the methods
// JavaScriptBridge exports with [JSExport]. Nothing here knows about any particular component: the whole public
// C# API is there, in camelCase.
//
// Events read as in C#, with add and remove in place of += and -=: `body.collisionStarted.add((sender, info) => …)`.
// Methods with out parameters return them next to the result, by name: `const { result, hit } = physics.rayCast(…)`.
//
// Structs are values, as in C#: reading transform.position gives a copy, and changing that copy changes nothing
// until it is assigned back. A struct is a JavaScript object with its fields, whose constructors and methods are C#'s
// own and run in .NET, on a copy. Vector2, Vector3, Vector4, Quaternion and Color, which scripts do arithmetic with
// every frame, are classes written here, in their C# namespaces, so that arithmetic stays in JavaScript; whatever
// they do not implement is C#'s, as in any other struct.
//
// A class can extend Evergine.Framework.Component or Evergine.Framework.Behavior. The engine object behind each of
// its instances is a ScriptComponent or a ScriptBehavior, which tells the script when to run onAttached, update…

(function () {
  "use strict";

  const ASSEMBLY = "Evergine.JavaScript.Web";
  const HANDLE = Symbol("evergine.handle");
  const TYPE_NAME = Symbol("evergine.typeName");
  const NUMERIC_FIELDS = Symbol("evergine.numericFields");

  class EvergineError extends Error {
    constructor(message) {
      super(message);
      this.name = "EvergineError";
    }
  }

  // What ScriptHost answers when an operation succeeds with nothing to return, which is most writes.
  const DONE = '{"ok":true,"value":null}';

  let bridge = null;

  function invoke(operation, ...args) {
    const text = bridge[operation](...args);
    if (text === DONE) {
      return null;
    }
    const answer = JSON.parse(text);
    if (!answer.ok) {
      throw new EvergineError(answer.error);
    }
    return answer.value;
  }

  // Numbers, booleans and structs made of numbers, which a behavior writes every frame, skip JSON on both sides.
  function setMember(handle, member, value) {
    if (typeof value === "number") {
      invoke("SetNumber", handle, member, value);
    } else if (typeof value === "boolean") {
      invoke("SetBoolean", handle, member, value);
    } else if (value instanceof ValueType) {
      invoke("SetStruct", handle, member, value.constructor.csType, Object.values(value.toFields()));
    } else if (isStruct(value) && value[NUMERIC_FIELDS]) {
      invoke("SetStruct", handle, member, value[TYPE_NAME], value[NUMERIC_FIELDS].map((field) => value[field]));
    } else {
      invoke("Set", handle, member, JSON.stringify(toWire(value)));
    }
  }

  function callArgs(args) {
    return JSON.stringify(args.map(toWire));
  }

  // ---------------------------------------------------------------------------------------------------------
  // Value types
  // ---------------------------------------------------------------------------------------------------------

  class ValueType {}

  // The C# constructors not written here: new Vector3(2), new Vector4(vector3, 1), new Color("#ff8000")...
  function createInCSharp(ValueClass, args) {
    return fromWire(invoke("Create", ValueClass.csType, callArgs([...args]), null));
  }

  class Vector2 extends ValueType {
    constructor(x = 0, y = 0) {
      super();
      if (arguments.length !== 0 && arguments.length !== 2) {
        return createInCSharp(Vector2, arguments);
      }
      this.x = x;
      this.y = y;
    }
    static get zero() { return new Vector2(0, 0); }
    static get one() { return new Vector2(1, 1); }
    add(v) { return new Vector2(this.x + v.x, this.y + v.y); }
    subtract(v) { return new Vector2(this.x - v.x, this.y - v.y); }
    scale(s) { return new Vector2(this.x * s, this.y * s); }
    length() { return Math.hypot(this.x, this.y); }
    clone() { return new Vector2(this.x, this.y); }
    toString() { return `(${this.x}, ${this.y})`; }
    toFields() { return { x: this.x, y: this.y }; }
    static fromFields(f) { return new Vector2(f.x, f.y); }
  }
  Vector2.csType = "Evergine.Mathematics.Vector2";

  class Vector3 extends ValueType {
    constructor(x = 0, y = 0, z = 0) {
      super();
      if (arguments.length !== 0 && arguments.length !== 3) {
        return createInCSharp(Vector3, arguments);
      }
      this.x = x;
      this.y = y;
      this.z = z;
    }
    static get zero() { return new Vector3(0, 0, 0); }
    static get one() { return new Vector3(1, 1, 1); }
    static get up() { return new Vector3(0, 1, 0); }
    static get down() { return new Vector3(0, -1, 0); }
    static get right() { return new Vector3(1, 0, 0); }
    static get left() { return new Vector3(-1, 0, 0); }
    static get forward() { return new Vector3(0, 0, -1); }
    static get backward() { return new Vector3(0, 0, 1); }
    static get unitX() { return new Vector3(1, 0, 0); }
    static get unitY() { return new Vector3(0, 1, 0); }
    static get unitZ() { return new Vector3(0, 0, 1); }
    static lerp(a, b, t) { return a.add(b.subtract(a).scale(t)); }
    static dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
    static cross(a, b) { return new Vector3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
    static distance(a, b) { return a.subtract(b).length(); }
    static normalize(v) { const l = v.length() || 1; return new Vector3(v.x / l, v.y / l, v.z / l); }
    add(v) { return new Vector3(this.x + v.x, this.y + v.y, this.z + v.z); }
    subtract(v) { return new Vector3(this.x - v.x, this.y - v.y, this.z - v.z); }
    scale(s) { return new Vector3(this.x * s, this.y * s, this.z * s); }
    multiply(v) { return new Vector3(this.x * v.x, this.y * v.y, this.z * v.z); }
    length() { return Math.hypot(this.x, this.y, this.z); }
    normalize() {
      const length = this.length();
      if (length > 0) {
        this.x /= length;
        this.y /= length;
        this.z /= length;
      }
      return length;
    }
    clone() { return new Vector3(this.x, this.y, this.z); }
    toString() { return `(${this.x}, ${this.y}, ${this.z})`; }
    toFields() { return { x: this.x, y: this.y, z: this.z }; }
    static fromFields(f) { return new Vector3(f.x, f.y, f.z); }
  }
  Vector3.csType = "Evergine.Mathematics.Vector3";

  class Vector4 extends ValueType {
    constructor(x = 0, y = 0, z = 0, w = 0) {
      super();
      if (arguments.length !== 0 && arguments.length !== 4) {
        return createInCSharp(Vector4, arguments);
      }
      this.x = x;
      this.y = y;
      this.z = z;
      this.w = w;
    }
    clone() { return new Vector4(this.x, this.y, this.z, this.w); }
    toString() { return `(${this.x}, ${this.y}, ${this.z}, ${this.w})`; }
    toFields() { return { x: this.x, y: this.y, z: this.z, w: this.w }; }
    static fromFields(f) { return new Vector4(f.x, f.y, f.z, f.w); }
  }
  Vector4.csType = "Evergine.Mathematics.Vector4";

  class Quaternion extends ValueType {
    constructor(x = 0, y = 0, z = 0, w = 1) {
      super();
      if (arguments.length !== 0 && arguments.length !== 4) {
        return createInCSharp(Quaternion, arguments);
      }
      this.x = x;
      this.y = y;
      this.z = z;
      this.w = w;
    }
    static get identity() { return new Quaternion(0, 0, 0, 1); }
    static createFromYawPitchRoll(yaw, pitch, roll) {
      const sr = Math.sin(roll * 0.5), cr = Math.cos(roll * 0.5);
      const sp = Math.sin(pitch * 0.5), cp = Math.cos(pitch * 0.5);
      const sy = Math.sin(yaw * 0.5), cy = Math.cos(yaw * 0.5);
      return new Quaternion(
        cy * sp * cr + sy * cp * sr,
        sy * cp * cr - cy * sp * sr,
        cy * cp * sr - sy * sp * cr,
        cy * cp * cr + sy * sp * sr);
    }
    static createFromAxisAngle(axis, angle) {
      const s = Math.sin(angle * 0.5);
      return new Quaternion(axis.x * s, axis.y * s, axis.z * s, Math.cos(angle * 0.5));
    }
    multiply(q) {
      return new Quaternion(
        this.w * q.x + this.x * q.w + this.y * q.z - this.z * q.y,
        this.w * q.y - this.x * q.z + this.y * q.w + this.z * q.x,
        this.w * q.z + this.x * q.y - this.y * q.x + this.z * q.w,
        this.w * q.w - this.x * q.x - this.y * q.y - this.z * q.z);
    }
    clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
    toString() { return `(${this.x}, ${this.y}, ${this.z}, ${this.w})`; }
    toFields() { return { x: this.x, y: this.y, z: this.z, w: this.w }; }
    static fromFields(f) { return new Quaternion(f.x, f.y, f.z, f.w); }
  }
  Quaternion.csType = "Evergine.Mathematics.Quaternion";

  // C#'s Math.Round, where Math.round would take 76.5 to 77.
  function roundHalfToEven(value) {
    const rounded = Math.round(value);
    return rounded - value === 0.5 && rounded % 2 !== 0 ? rounded - 1 : rounded;
  }

  class Color extends ValueType {
    constructor(r = 0, g = 0, b = 0, a = 255) {
      super();
      if (arguments.length !== 0 && arguments.length !== 4 && arguments.length !== 3) {
        return createInCSharp(Color, arguments);
      }
      this.r = r;
      this.g = g;
      this.b = b;
      this.a = a;
    }
    static fromHex(hex) {
      const h = hex.replace("#", "");
      const n = (i) => parseInt(h.substr(i, 2), 16);
      return new Color(n(0), n(2), n(4), h.length >= 8 ? n(6) : 255);
    }
    static lerp(a, b, t) {
      const amount = Math.fround(t);
      const mix = (u, v) => roundHalfToEven(Math.fround(u + Math.fround((v - u) * amount)));
      return new Color(mix(a.r, b.r), mix(a.g, b.g), mix(a.b, b.b), mix(a.a, b.a));
    }
    clone() { return new Color(this.r, this.g, this.b, this.a); }
    toString() { return `Color(${this.r}, ${this.g}, ${this.b}, ${this.a})`; }
    toFields() {
      const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
      return { r: byte(this.r), g: byte(this.g), b: byte(this.b), a: byte(this.a) };
    }
    static fromFields(f) { return new Color(f.r, f.g, f.b, f.a); }
  }
  Color.csType = "Evergine.Common.Graphics.Color";
  const namedColors = {
    white: [255, 255, 255], black: [0, 0, 0], red: [255, 0, 0], green: [0, 128, 0], lime: [0, 255, 0],
    blue: [0, 0, 255], yellow: [255, 255, 0], cyan: [0, 255, 255], magenta: [255, 0, 255], gray: [128, 128, 128],
    orange: [255, 165, 0], purple: [128, 0, 128], cornflowerBlue: [100, 149, 237], transparent: [0, 0, 0, 0],
  };
  for (const [name, rgba] of Object.entries(namedColors)) {
    Object.defineProperty(Color, name, { get: () => new Color(...rgba), enumerable: true });
  }

  const valueTypes = new Map([Vector2, Vector3, Vector4, Quaternion, Color].map((c) => [c.csType, c]));
  for (const ValueClass of valueTypes.values()) {
    ValueClass[TYPE_NAME] = ValueClass.csType;
  }

  // ---------------------------------------------------------------------------------------------------------
  // Marshalling
  // ---------------------------------------------------------------------------------------------------------

  const proxies = new Map();
  const scripts = new Map();

  function isStruct(value) {
    return value !== null && typeof value === "object" && value[HANDLE] === undefined && value[TYPE_NAME] !== undefined;
  }

  function isPlainObject(value) {
    return value !== null
      && typeof value === "object"
      && value[HANDLE] === undefined
      && !(value instanceof ValueType)
      && !Array.isArray(value)
      && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  }

  function toWire(value) {
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value === "function" && value[TYPE_NAME]) {
      return { $type: value[TYPE_NAME] };
    }
    if (typeof value === "object") {
      if (value[HANDLE] !== undefined) {
        return { $h: value[HANDLE] };
      }
      if (value instanceof ValueType) {
        return { $s: value.constructor.csType, v: toWire(value.toFields()) };
      }
      if (Array.isArray(value)) {
        return value.map(toWire);
      }
      const out = {};
      for (const [key, item] of Object.entries(value)) {
        out[key] = toWire(item);
      }
      return isStruct(value) ? { $s: value[TYPE_NAME], v: out } : out;
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
      return { $n: String(value) };
    }
    return value;
  }

  function fromWire(wire) {
    if (wire === null || typeof wire !== "object") {
      return wire;
    }
    if (Array.isArray(wire)) {
      return wire.map(fromWire);
    }
    if ("$h" in wire) {
      if ("$sid" in wire && scripts.has(wire.$sid)) {
        return scripts.get(wire.$sid);
      }
      return proxyFor(wire.$h, wire.$t);
    }
    if ("$s" in wire) {
      const known = valueClass(wire.$s);
      return known ? known.fromFields(assign({}, wire.v)) : assign(Object.create(structPrototype(wire.$s)), wire.v);
    }
    if ("$type" in wire) {
      return type(wire.$type);
    }
    if ("$n" in wire) {
      return Number(wire.$n);
    }
    return assign({}, wire);
  }

  function assign(target, wireFields) {
    for (const [key, item] of Object.entries(wireFields)) {
      target[key] = fromWire(item);
    }
    return target;
  }

  // ---------------------------------------------------------------------------------------------------------
  // Namespaces
  // ---------------------------------------------------------------------------------------------------------

  const namespaces = new Map();

  // A namespace is the types and namespaces it holds, nothing else: a name that is neither gives undefined, as an
  // unknown member of an engine object does.
  function namespaceFor(name) {
    let namespace = namespaces.get(name);
    if (namespace) {
      return namespace;
    }
    let contents = null;
    const load = () => {
      if (!contents) {
        const listed = invoke("Namespace", name);
        contents = { namespaces: new Set(listed.namespaces), types: new Set(listed.types) };
      }
      return contents;
    };
    const fullName = (key) => (name ? `${name}.${key}` : key);
    const holds = (key) => typeof key === "string" && (load().types.has(key) || load().namespaces.has(key));
    const resolve = (key) => {
      if (!holds(key)) {
        return undefined;
      }
      return load().types.has(key) ? type(fullName(key)) : namespaceFor(fullName(key));
    };
    const readOnly = () => {
      throw new EvergineError(`${name || "global"} is a namespace: what it holds cannot be changed.`);
    };
    namespace = new Proxy(Object.create(null), {
      get: (target, key) => resolve(key),
      has: (target, key) => holds(key),
      ownKeys: () => [...load().namespaces, ...load().types],
      getOwnPropertyDescriptor: (target, key) => (holds(key)
        ? { get: () => resolve(key), enumerable: true, configurable: true }
        : undefined),
      set: readOnly,
      defineProperty: readOnly,
      deleteProperty: readOnly,
    });
    namespaces.set(name, namespace);
    return namespace;
  }

  // ---------------------------------------------------------------------------------------------------------
  // Types and instances
  // ---------------------------------------------------------------------------------------------------------

  const descriptions = new Map();

  function describe(typeName) {
    let description = descriptions.get(typeName);
    if (!description) {
      description = invoke("Describe", typeName);
      description.lookup = indexMembers(description.members);
      description.staticLookup = indexMembers(description.statics);
      descriptions.set(typeName, description);
      descriptions.set(description.name, description);
    }
    return description;
  }

  // C# developers will write AddComponent as often as addComponent, so either is accepted.
  function indexMembers(members) {
    const lookup = new Map();
    for (const [name, kind] of Object.entries(members)) {
      lookup.set(name.toLowerCase(), { name, kind });
    }
    return lookup;
  }

  function findMember(lookup, key) {
    return typeof key === "string" ? lookup.get(key.toLowerCase()) : undefined;
  }

  // What an object's members do, wherever the object comes from: a proxy over a C# object or an instance of a
  // class written here that extends an engine type.
  function readMember(handle, member) {
    if (member.kind === "m") {
      return (...args) => fromWire(invoke("Call", handle, member.name, callArgs(args)));
    }
    if (member.kind === "e") {
      return eventFor(handle, member.name);
    }
    return fromWire(invoke("Get", handle, member.name));
  }

  function proxyFor(handle, typeName) {
    const existing = proxies.get(handle);
    if (existing) {
      return existing;
    }
    const description = describe(typeName);
    const target = { [HANDLE]: handle, [TYPE_NAME]: typeName };
    const proxy = new Proxy(target, {
      get(t, key) {
        if (typeof key === "symbol") {
          return t[key];
        }
        if (key === "then") {
          return undefined;
        }
        if (key === "toJSON") {
          return () => ({ $h: handle, $t: typeName });
        }
        const member = findMember(description.lookup, key);
        return member ? readMember(handle, member) : undefined;
      },
      set(t, key, value) {
        if (typeof key === "symbol") {
          t[key] = value;
          return true;
        }
        const member = findMember(description.lookup, key);
        if (!member || member.kind !== "p") {
          throw new EvergineError(`${description.shortName} has no property called '${key}'.`);
        }
        setMember(handle, member.name, value);
        return true;
      },
      has(t, key) {
        return findMember(description.lookup, key) !== undefined;
      },
    });
    proxies.set(handle, proxy);
    return proxy;
  }

  // The prototype of the values of a struct: its methods and the properties that are not fields, all run in C# on
  // a copy of the value. A method that changes the value changes it here too, as on a C# variable. A struct of a
  // type the script cannot name, such as one from System, keeps only its fields, and goes back to C# as it came.
  const structPrototypes = new Map();

  function structPrototype(typeName) {
    let prototype = structPrototypes.get(typeName);
    if (prototype) {
      return prototype;
    }
    prototype = {};
    Object.defineProperty(prototype, TYPE_NAME, { value: typeName });
    structPrototypes.set(typeName, prototype);
    const description = describeStruct(typeName);
    if (description) {
      Object.defineProperty(prototype, NUMERIC_FIELDS, { value: description.numeric ? description.fields : null });
      defineStructMembers(prototype, description);
    }
    return prototype;
  }

  function describeStruct(typeName) {
    try {
      return describe(typeName);
    } catch (error) {
      if (!(error instanceof EvergineError)) {
        throw error;
      }
      return null;
    }
  }

  // Leaves alone what the prototype already has: what one of the classes written here implements.
  function defineStructMembers(prototype, description) {
    const fields = new Set(description.fields);
    for (const [name, kind] of Object.entries(description.members)) {
      if (fields.has(name) || Object.hasOwn(prototype, name)) {
        continue;
      }
      if (kind === "m") {
        Object.defineProperty(prototype, name, {
          value(...args) {
            const sent = toWire(this);
            const answer = invoke("CallOnValue", description.name, JSON.stringify(sent), name, callArgs(args));
            assignChanges(this, sent.v, answer.self.v);
            return fromWire(answer.result);
          },
          writable: true,
          configurable: true,
        });
      } else if (kind === "p") {
        Object.defineProperty(prototype, name, {
          get() {
            return fromWire(invoke("GetOnValue", description.name, JSON.stringify(toWire(this)), name));
          },
          configurable: true,
        });
      }
    }
  }

  // C# holds most numbers with less precision than JavaScript, so one that comes back as C# rounded it did not change.
  function assignChanges(target, sent, received) {
    for (const [key, item] of Object.entries(received)) {
      if (typeof item !== "number" || item !== Math.fround(sent[key])) {
        target[key] = fromWire(item);
      }
    }
  }

  // One of the classes written here, with the C# members it does not implement. They are added the first time the
  // script gets the class or a value of it, because only then is there a .NET to ask.
  const completed = new Set();

  function valueClass(typeName) {
    const ValueClass = valueTypes.get(typeName);
    if (!ValueClass || completed.has(typeName)) {
      return ValueClass;
    }
    const description = describeStruct(typeName);
    completed.add(typeName);
    if (description) {
      defineStructMembers(ValueClass.prototype, description);
      defineStaticMembers(ValueClass, description);
    }
    return ValueClass;
  }

  function defineStaticMembers(ValueClass, description) {
    for (const [name, kind] of Object.entries(description.statics)) {
      if (Object.hasOwn(ValueClass, name)) {
        continue;
      }
      if (kind === "m") {
        Object.defineProperty(ValueClass, name, {
          value: (...args) => fromWire(invoke("CallStatic", description.name, name, callArgs(args))),
          writable: true,
          configurable: true,
        });
      } else if (kind === "p") {
        Object.defineProperty(ValueClass, name, {
          get: () => fromWire(invoke("GetStatic", description.name, name)),
          configurable: true,
        });
      }
    }
  }

  // The prototype a class written here inherits when it extends an engine type: the C# members of an instance,
  // and the prototype of the type's base, so that instanceof follows C#'s inheritance. It is built the first time
  // a class extends the type.
  function buildPrototype(prototype, description) {
    for (const [name, kind] of Object.entries(description.members)) {
      const member = { name, kind };
      if (kind === "p") {
        Object.defineProperty(prototype, name, {
          get() { return readMember(this[HANDLE], member); },
          set(value) { setMember(this[HANDLE], name, value); },
          configurable: true,
        });
      } else {
        Object.defineProperty(prototype, name, {
          get() { return readMember(this[HANDLE], member); },
          configurable: true,
        });
      }
    }
    if (description.baseType) {
      Object.setPrototypeOf(prototype, type(description.baseType).prototype);
    }
  }

  let nextScriptId = 1;

  function createScriptObject(description, Class) {
    const id = nextScriptId++;
    const wire = invoke("CreateScript", description.name, id);
    const instance = Object.create(Class.prototype);
    Object.defineProperty(instance, HANDLE, { value: wire.$h });
    Object.defineProperty(instance, TYPE_NAME, { value: wire.$t });
    Object.defineProperty(instance, "scriptId", { value: id });
    scripts.set(id, instance);
    return instance;
  }

  // ---------------------------------------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------------------------------------

  const listeners = new Map();
  const events = new Map();
  let nextListenerId = 1;

  // The same object for every read of the same event, so that remove finds what add registered.
  function eventFor(handle, name) {
    const key = `${handle}:${name}`;
    let event = events.get(key);
    if (!event) {
      const subscribed = new Map();
      event = {
        add(listener) {
          if (typeof listener !== "function") {
            throw new EvergineError(`${name} needs a function to call.`);
          }
          if (subscribed.has(listener)) {
            return;
          }
          const id = nextListenerId++;
          invoke("Subscribe", handle, name, id);
          subscribed.set(listener, id);
          listeners.set(id, { listener, name });
        },
        remove(listener) {
          const id = subscribed.get(listener);
          if (id === undefined) {
            return;
          }
          invoke("Unsubscribe", id);
          subscribed.delete(listener);
          listeners.delete(id);
        },
      };
      events.set(key, event);
    }
    return event;
  }

  const types = new Map();

  // A constructor function for an engine type. `new T(args..., { init })` stands for C#'s
  // `new T(args...) { Init = ... }`: a trailing plain object is the initializer, never an argument.
  function type(typeName) {
    const known = valueClass(typeName);
    if (known) {
      return known;
    }
    const cached = types.get(typeName);
    if (cached) {
      return cached;
    }
    const description = describe(typeName);
    if (types.has(description.name)) {
      return types.get(description.name);
    }
    const EngineType = function () {};
    Object.defineProperty(EngineType, "name", { value: description.shortName });
    let prototypeBuilt = false;
    const proxy = new Proxy(EngineType, {
      construct(f, args, newTarget) {
        if (newTarget !== proxy) {
          return createScriptObject(description, newTarget);
        }
        const init = args.length > 0 && isPlainObject(args[args.length - 1]) ? args.pop() : null;
        return fromWire(invoke(
          "Create",
          description.name,
          callArgs(args),
          init ? JSON.stringify(toWire(init)) : null));
      },
      apply() {
        throw new EvergineError(`Use 'new ${description.shortName}(...)' to create one.`);
      },
      get(f, key) {
        if (key === TYPE_NAME) {
          return description.name;
        }
        if (key === Symbol.hasInstance) {
          return (value) => value !== null
            && typeof value === "object"
            && (value[TYPE_NAME] === description.name || f.prototype.isPrototypeOf(value));
        }
        if (key === "prototype" && !prototypeBuilt) {
          prototypeBuilt = true;
          buildPrototype(f.prototype, description);
        }
        const member = findMember(description.staticLookup, key);
        if (!member) {
          return f[key];
        }
        if (member.kind === "m") {
          return (...args) => fromWire(invoke("CallStatic", description.name, member.name, callArgs(args)));
        }
        return fromWire(invoke("GetStatic", description.name, member.name));
      },
      set(f, key, value) {
        const member = findMember(description.staticLookup, key);
        if (!member || member.kind !== "p") {
          throw new EvergineError(`${description.shortName} has no static property called '${key}'.`);
        }
        invoke("SetStatic", description.name, member.name, JSON.stringify(toWire(value)));
        return true;
      },
    });
    types.set(typeName, proxy);
    types.set(description.name, proxy);
    return proxy;
  }

  // What ScriptComponent and ScriptBehavior say happened, and the method of the class that runs then: the C#
  // method it overrides, in camelCase.
  const scriptMethods = {
    loaded: "onLoaded",
    attached: "onAttached",
    activated: "onActivated",
    start: "start",
    update: "update",
    deactivated: "onDeactivated",
    detached: "onDetached",
    destroy: "onDestroy",
  };

  // ---------------------------------------------------------------------------------------------------------
  // Scenes and errors
  // ---------------------------------------------------------------------------------------------------------

  let pendingScene = null;
  const errorListeners = [];

  // Errors raised where no caller can catch them: in a script's class, in an event listener or while the scene is
  // built.
  function reportError(error, where) {
    for (const listener of errorListeners) {
      listener({ error, where });
    }
  }

  globalThis.Evergine = namespaceFor("Evergine");

  globalThis.EvergineJS = {
    EvergineError,

    // The root of every namespace, as global:: in C#: EvergineJS.global.Evergine is Evergine, and the namespaces
    // of the application's own assemblies are here too.
    global: namespaceFor(""),

    // Finds the methods JavaScriptBridge exports. Call it once the .NET runtime has started. Outside Blazor, pass
    // the runtime dotnet.create() gave.
    async connect(runtime = globalThis.Blazor.runtime) {
      const exports = await runtime.getAssemblyExports(ASSEMBLY + ".dll");
      bridge = exports.Evergine.JavaScript.Web.JavaScriptBridge;
    },

    // Throws away every object, listener, component and behavior made so far and asks the application for a new,
    // empty scene. onScene gets it on the engine's next frame, once entities can be added, as CreateScene would in
    // C#.
    reset(onScene) {
      pendingScene = onScene;
      scripts.clear();
      proxies.clear();
      listeners.clear();
      events.clear();
      try {
        invoke("Reset");
      } catch (error) {
        reportError(error, "reset");
      }
    },

    // The only kind is "error": `{ error, where }`, where is "reset", "scene", "<Class>.<method>" or
    // "<event> listener".
    on(kind, listener) {
      if (kind !== "error") {
        throw new EvergineError(`There is no '${kind}' to listen to.`);
      }
      errorListeners.push(listener);
    },
  };

  // Called by the C# side; see JavaScriptBridge.WebCallbacks.
  globalThis._evergine_javascript = {
    sceneCreated(sceneJson) {
      const onScene = pendingScene;
      pendingScene = null;
      if (typeof onScene !== "function") {
        return;
      }
      try {
        onScene(fromWire(JSON.parse(sceneJson)));
      } catch (error) {
        reportError(error, "scene");
      }
    },

    scriptEvent(scriptId, eventName, seconds) {
      const script = scripts.get(scriptId);
      const method = script && !script.failed && script[scriptMethods[eventName]];
      if (typeof method !== "function") {
        return;
      }
      try {
        method.call(script, seconds);
      } catch (error) {
        Object.defineProperty(script, "failed", { value: true });
        reportError(error, `${script.constructor.name}.${scriptMethods[eventName]}`);
      }
    },

    event(listenerId, argsJson) {
      const subscription = listeners.get(listenerId);
      if (!subscription) {
        return;
      }
      try {
        subscription.listener(...fromWire(JSON.parse(argsJson)));
      } catch (error) {
        reportError(error, `${subscription.name} listener`);
      }
    },
  };
})();
