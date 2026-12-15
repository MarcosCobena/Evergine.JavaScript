// Declarations of the Evergine JavaScript bridge, for an editor's completion. Evergine mirrors the C# namespaces,
// and EvergineJS holds what the bridge adds. They cover the common part of the engine's API; every other public
// C# type and member is reachable too, in camelCase, even when it is not listed here.

declare namespace EvergineJS {
  /** Any engine type, e.g. Evergine.Framework.Entity. A type is also what generic methods take: `findComponent(Transform3D)`. */
  type EngineType<T> = { new (...args: any[]): T; [staticMember: string]: any };

  interface EngineObject { [member: string]: any; }

  /** An engine event: `add` and `remove` stand for C#'s `+=` and `-=`. */
  interface EngineEvent<TListener extends (...args: any[]) => void> {
    add(listener: TListener): void;
    remove(listener: TListener): void;
  }

  /** What a method with out parameters returns: its result, and each out parameter by name. */
  type OutResult<TResult, TOut> = { result: TResult } & TOut;

  /** A collision category, from Cat1 (the default) to Cat32, or None. */
  type CollisionCategoryName = "None" | "Cat1" | "Cat2" | "Cat3" | "Cat4" | "Cat5" | "Cat6" | "Cat7" | "Cat8" | string;

  /** A mistake the engine reports: an unknown member, arguments that fit no overload... */
  class EvergineError extends Error {}

  /** The root of every namespace, as global:: in C#: global.Evergine is Evergine; the application's namespaces are here too. */
  const global: { readonly Evergine: typeof Evergine; readonly [rootNamespace: string]: any };

  /**
   * Finds the methods the bridge exports. Call it once, after the .NET runtime has started. In Blazor the runtime
   * is found on its own; anywhere else, pass the one dotnet.create() gave.
   */
  function connect(runtime?: { getAssemblyExports(assemblyName: string): Promise<any> }): Promise<void>;

  /**
   * Throws away every object, listener, component and behavior made so far and asks the application for a new,
   * empty scene. onScene gets it on the engine's next frame, once entities can be added, as CreateScene would in C#.
   * After several resets in a row, only the last one's onScene runs, with the last one's scene.
   */
  function reset(onScene: (scene: Evergine.Framework.Scene) => void): void;

  /**
   * Listens to errors raised where no caller can catch them. where is "reset", "scene", "<Class>.<method>" or
   * "<event> listener".
   */
  function on(kind: "error", listener: (info: { error: Error; where: string }) => void): void;
}

// Structs are values. A struct has its fields in JavaScript, and its constructors and methods are C#'s and run in .NET.
// Vector2, Vector3, Vector4, Quaternion and Color also have their most common operations written in JavaScript; the
// README lists them.

declare namespace Evergine.Mathematics {
  class Vector2 {
    constructor(); constructor(x: number, y: number); constructor(value: number);
    x: number; y: number;
    static readonly zero: Vector2; static readonly one: Vector2;
    static lerp(a: Vector2, b: Vector2, t: number): Vector2;
    static dot(a: Vector2, b: Vector2): number;
    static distance(a: Vector2, b: Vector2): number;
    static normalize(v: Vector2): Vector2;
    static add(a: Vector2, b: Vector2): Vector2; static subtract(a: Vector2, b: Vector2): Vector2; static negate(v: Vector2): Vector2;
    static multiply(a: Vector2, b: Vector2 | number): Vector2; static divide(a: Vector2, b: Vector2 | number): Vector2;
    static min(a: Vector2, b: Vector2): Vector2; static max(a: Vector2, b: Vector2): Vector2; static abs(v: Vector2): Vector2;
    static clamp(v: Vector2, min: Vector2, max: Vector2): Vector2; static clampMagnitude(v: Vector2, maxLength: number): Vector2;
    static smoothStep(a: Vector2, b: Vector2, t: number): Vector2; static project(v: Vector2, onto: Vector2): Vector2;
    static distanceSquared(a: Vector2, b: Vector2): number;
    static transform(v: Vector2, by: Matrix4x4 | Quaternion): Vector2; static reflect(v: Vector2, normal: Vector2): Vector2;
    static rotate(v: Vector2, angle: number): Vector2; static angle(from: Vector2, to: Vector2): number;
    add(v: Vector2): Vector2; subtract(v: Vector2): Vector2; scale(s: number): Vector2; length(): number; clone(): Vector2;
    lengthSquared(): number;
    /** Normalizes this vector, in place, and gives its previous length. */
    normalize(): number;
    static readonly [member: string]: any;
    [member: string]: any;
  }

  class Vector3 {
    constructor(); constructor(x: number, y: number, z: number); constructor(value: number); constructor(value: Vector2, z: number);
    x: number; y: number; z: number;
    static readonly zero: Vector3; static readonly one: Vector3;
    static readonly up: Vector3; static readonly down: Vector3; static readonly right: Vector3; static readonly left: Vector3;
    static readonly forward: Vector3; static readonly backward: Vector3;
    static readonly unitX: Vector3; static readonly unitY: Vector3; static readonly unitZ: Vector3;
    static lerp(a: Vector3, b: Vector3, t: number): Vector3;
    static dot(a: Vector3, b: Vector3): number;
    static cross(a: Vector3, b: Vector3): Vector3;
    static distance(a: Vector3, b: Vector3): number;
    static normalize(v: Vector3): Vector3;
    static add(a: Vector3, b: Vector3): Vector3; static subtract(a: Vector3, b: Vector3): Vector3; static negate(v: Vector3): Vector3;
    static multiply(a: Vector3, b: Vector3 | number): Vector3; static divide(a: Vector3, b: Vector3 | number): Vector3;
    static min(a: Vector3, b: Vector3): Vector3; static max(a: Vector3, b: Vector3): Vector3; static abs(v: Vector3): Vector3;
    static clamp(v: Vector3, min: Vector3, max: Vector3): Vector3; static clampMagnitude(v: Vector3, maxLength: number): Vector3;
    static smoothStep(a: Vector3, b: Vector3, t: number): Vector3; static project(v: Vector3, onto: Vector3): Vector3;
    static distanceSquared(a: Vector3, b: Vector3): number;
    static transform(v: Vector3, by: Matrix4x4 | Quaternion): Vector3;
    static transformNormal(normal: Vector3, matrix: Matrix4x4): Vector3; static transformCoordinate(v: Vector3, matrix: Matrix4x4): Vector3;
    static reflect(v: Vector3, normal: Vector3): Vector3; static rotateAround(point: Vector3, pivot: Vector3, rotation: Quaternion): Vector3;
    static angle(from: Vector3, to: Vector3): number; static signedAngle(from: Vector3, to: Vector3, axis: Vector3): number;
    static smoothDamp(current: Vector3, target: Vector3, currentVelocity: Vector3, smoothTime: number, gameTime: number): EvergineJS.OutResult<Vector3, { currentVelocity: Vector3 }>;
    add(v: Vector3): Vector3; subtract(v: Vector3): Vector3; scale(s: number): Vector3; multiply(v: Vector3): Vector3;
    length(): number; clone(): Vector3;
    lengthSquared(): number;
    /** Normalizes this vector, in place, and gives its previous length. */
    normalize(): number;
    static readonly [member: string]: any;
    [member: string]: any;
  }

  class Vector4 {
    constructor(); constructor(x: number, y: number, z: number, w: number); constructor(value: number);
    constructor(value: Vector3, w: number); constructor(value: Vector2, z: number, w: number);
    x: number; y: number; z: number; w: number;
    static readonly zero: Vector4; static readonly one: Vector4;
    static lerp(a: Vector4, b: Vector4, t: number): Vector4;
    static dot(a: Vector4, b: Vector4): number;
    static distance(a: Vector4, b: Vector4): number;
    static normalize(v: Vector4): Vector4;
    static add(a: Vector4, b: Vector4): Vector4; static subtract(a: Vector4, b: Vector4): Vector4; static negate(v: Vector4): Vector4;
    static multiply(a: Vector4, b: Vector4 | number): Vector4; static divide(a: Vector4, b: Vector4 | number): Vector4;
    static min(a: Vector4, b: Vector4): Vector4; static max(a: Vector4, b: Vector4): Vector4; static abs(v: Vector4): Vector4;
    static clamp(v: Vector4, min: Vector4, max: Vector4): Vector4; static clampMagnitude(v: Vector4, maxLength: number): Vector4;
    static smoothStep(a: Vector4, b: Vector4, t: number): Vector4; static project(v: Vector4, onto: Vector4): Vector4;
    static distanceSquared(a: Vector4, b: Vector4): number;
    static transform(v: Vector2 | Vector3 | Vector4, by: Matrix4x4 | Quaternion): Vector4;
    length(): number; lengthSquared(): number; clone(): Vector4;
    /** Normalizes this vector, in place, and gives its previous length. */
    normalize(): number;
    static readonly [member: string]: any;
    [member: string]: any;
  }

  class Quaternion {
    /** Without arguments, the identity. */
    constructor(); constructor(x: number, y: number, z: number, w: number); constructor(vectorPart: Vector3, scalarPart: number);
    x: number; y: number; z: number; w: number;
    static readonly identity: Quaternion;
    readonly isIdentity: boolean;
    static createFromYawPitchRoll(yaw: number, pitch: number, roll: number): Quaternion;
    /** The axis has to be normalized. */
    static createFromAxisAngle(axis: Vector3, angle: number): Quaternion;
    static createFromEuler(euler: Vector3): Quaternion; static toEuler(q: Quaternion): Vector3;
    static createFromTwoVectors(from: Vector3, to: Vector3): Quaternion; static createFromRotationMatrix(matrix: Matrix4x4): Quaternion;
    static slerp(a: Quaternion, b: Quaternion, t: number): Quaternion; static lerp(a: Quaternion, b: Quaternion, t: number): Quaternion;
    static inverse(q: Quaternion): Quaternion; static conjugate(q: Quaternion): Quaternion; static normalize(q: Quaternion): Quaternion;
    static concatenate(a: Quaternion, b: Quaternion): Quaternion; static dot(a: Quaternion, b: Quaternion): number;
    multiply(q: Quaternion): Quaternion; clone(): Quaternion;
    length(): number; lengthSquared(): number;
    /** Normalizes this quaternion, in place. */
    normalize(): void;
    /** Conjugates this quaternion, in place. */
    conjugate(): void;
    static readonly [member: string]: any;
    [member: string]: any;
  }

  class Matrix4x4 {
    m11: number; m12: number; m13: number; m14: number;
    m21: number; m22: number; m23: number; m24: number;
    m31: number; m32: number; m33: number; m34: number;
    m41: number; m42: number; m43: number; m44: number;
    static readonly identity: Matrix4x4;
    static createScale(scale: Vector3 | number): Matrix4x4;
    static createTranslation(position: Vector3): Matrix4x4;
    static createFromYawPitchRoll(yaw: number, pitch: number, roll: number): Matrix4x4;
    determinant(): number;
    /** Inverts this matrix, in place. */
    invert(): void;
  }

  const MathHelper: { readonly pi: number; readonly piOver2: number; readonly twoPi: number; toRadians(degrees: number): number; [member: string]: any };
}

declare namespace Evergine.Common.Graphics {
  class Color {
    /** Channels from 0 to 255. */
    constructor(); constructor(r: number, g: number, b: number, a?: number);
    constructor(hex: string);
    r: number; g: number; b: number; a: number;
    static fromHex(hex: string): Color;
    static lerp(a: Color, b: Color, t: number): Color;
    /** Every channel from 0 to 1. */
    static fromHsv(h: number, s: number, v: number, a: number): Color; static fromHsl(h: number, s: number, l: number, a: number): Color;
    static readonly white: Color; static readonly black: Color; static readonly red: Color; static readonly green: Color;
    static readonly lime: Color; static readonly blue: Color; static readonly yellow: Color; static readonly cyan: Color;
    static readonly magenta: Color; static readonly gray: Color; static readonly orange: Color; static readonly purple: Color;
    static readonly cornflowerBlue: Color; static readonly transparent: Color;
    readonly luminance: number;
    toHexColorCode(): string; clone(): Color;
    toVector3(): Evergine.Mathematics.Vector3; toVector4(): Evergine.Mathematics.Vector4;
    static readonly [member: string]: any;
    [member: string]: any;
  }

  interface RenderLayerDescription extends EvergineJS.EngineObject { }
  const RenderLayerDescription: EvergineJS.EngineType<RenderLayerDescription>;
}

declare namespace Evergine.Framework {
  import EngineObject = EvergineJS.EngineObject;
  import EngineType = EvergineJS.EngineType;
  import SceneManagers = Evergine.Framework.Managers.SceneManagers;

  /** Extend it to write a component in JavaScript; override the lifecycle methods you need, as in C#. */
  abstract class Component {
    /** The entity it was added to. */
    readonly owner: Entity;
    isEnabled: boolean;
    [member: string]: any;
    protected onLoaded?(): void;
    protected onAttached?(): void;
    protected onActivated?(): void;
    protected start?(): void;
    protected onDeactivated?(): void;
    protected onDetached?(): void;
    protected onDestroy?(): void;
  }

  /** Extend it to write per-frame logic in JavaScript, as in C#. */
  abstract class Behavior extends Component {
    /** Called every frame with the seconds since the previous one. */
    protected update?(seconds: number): void;
  }

  interface Entity extends EngineObject {
    name: string;
    tag: string;
    isEnabled: boolean;
    readonly parent: Entity;
    readonly childEntities: Entity[];
    readonly components: Component[];
    addComponent(component: Component): Entity;
    removeComponent(component: Component): Entity;
    addChild(entity: Entity): Entity;
    removeChild(entity: Entity): Entity;
    findChild(name: string, isRecursive?: boolean): Entity;
    findComponent<T>(type: EngineType<T>, isExactType?: boolean, tag?: string): T;
    findComponentInChildren<T>(type: EngineType<T>): T;
  }
  const Entity: EngineType<Entity>;

  interface Scene extends EngineObject {
    readonly managers: SceneManagers;
  }
  const Scene: EngineType<Scene>;

  const DefaultResourcesIDs: {
    readonly standardEffectID: string;
    readonly defaultMaterialID: string;
    readonly opaqueRenderLayerID: string;
    readonly alphaRenderLayerID: string;
    readonly additiveRenderLayerID: string;
    readonly [id: string]: string;
  };
}

declare namespace Evergine.Framework.Graphics {
  import EngineObject = EvergineJS.EngineObject;
  import EngineType = EvergineJS.EngineType;
  import Color = Evergine.Common.Graphics.Color;
  import RenderLayerDescription = Evergine.Common.Graphics.RenderLayerDescription;
  import Quaternion = Evergine.Mathematics.Quaternion;
  import Vector3 = Evergine.Mathematics.Vector3;
  import Component = Evergine.Framework.Component;

  interface Transform3D extends Component {
    position: Vector3; localPosition: Vector3;
    rotation: Vector3; localRotation: Vector3;
    orientation: Quaternion; localOrientation: Quaternion;
    scale: Vector3; localScale: Vector3;
    lookAt(target: Vector3, up?: Vector3): void;
  }
  const Transform3D: EngineType<Transform3D>;

  interface Camera3D extends Component {
    backgroundColor: Color;
    fieldOfView: number;
    nearPlane: number;
    farPlane: number;
  }
  const Camera3D: EngineType<Camera3D>;

  interface Light extends Component { color: Color; intensity: number; isShadowEnabled: boolean; }
  const Light: EngineType<Light>;
  interface DirectionalLight extends Light { }
  const DirectionalLight: EngineType<DirectionalLight>;
  interface PointLight extends Light { lightRange: number; }
  const PointLight: EngineType<PointLight>;
  interface SpotLight extends Light { lightRange: number; }
  const SpotLight: EngineType<SpotLight>;

  interface Material extends EngineObject { layerDescription: RenderLayerDescription; }
  const Material: EngineType<Material>;
}

declare namespace Evergine.Framework.Graphics.Effects {
  interface Effect extends EvergineJS.EngineObject { }
  const Effect: EvergineJS.EngineType<Effect>;
}

declare namespace Evergine.Framework.Graphics.Materials {
  import Color = Evergine.Common.Graphics.Color;
  import Material = Evergine.Framework.Graphics.Material;

  interface StandardMaterial extends EvergineJS.EngineObject {
    readonly material: Material;
    baseColor: Color;
    metallic: number;
    roughness: number;
    lightingEnabled: boolean;
    iblEnabled: boolean;
    alpha: number;
  }
  const StandardMaterial: EvergineJS.EngineType<StandardMaterial>;
}

declare namespace Evergine.Framework.Managers {
  import EngineObject = EvergineJS.EngineObject;
  import EngineType = EvergineJS.EngineType;
  import Entity = Evergine.Framework.Entity;
  import PhysicsManager = Evergine.Framework.Physics.PhysicsManager;

  interface EntityManager extends EngineObject {
    add(entity: Entity): void;
    remove(entity: Entity): void;
    find(entityPath: string): Entity;
    findAllByTag(tag: string): Entity[];
  }
  const EntityManager: EngineType<EntityManager>;

  interface AssetSceneManager extends EngineObject {
    load<T>(type: EngineType<T>, id: string): T;
  }
  const AssetSceneManager: EngineType<AssetSceneManager>;

  interface SceneManagers extends EngineObject {
    readonly entityManager: EntityManager;
    readonly assetSceneManager: AssetSceneManager;
    readonly physicsManager: PhysicsManager;
    findManager<T>(type: EngineType<T>): T;
  }
  const SceneManagers: EngineType<SceneManagers>;
}

declare namespace Evergine.Framework.Physics {
  import EngineObject = EvergineJS.EngineObject;
  import EngineType = EvergineJS.EngineType;
  import EngineEvent = EvergineJS.EngineEvent;
  import OutResult = EvergineJS.OutResult;
  import CollisionCategoryName = EvergineJS.CollisionCategoryName;
  import Quaternion = Evergine.Mathematics.Quaternion;
  import Vector3 = Evergine.Mathematics.Vector3;
  import Component = Evergine.Framework.Component;
  import Entity = Evergine.Framework.Entity;

  interface CollisionInfo {
    readonly otherBody: PhysicsBody;
    readonly otherEntity: Entity;
    readonly thisCollider: Collider;
    readonly otherCollider: Collider;
    readonly point: Vector3;
    readonly normal: Vector3;
    readonly penetrationDepth: number;
    readonly pointCount: number;
  }

  interface RayCastHit {
    readonly body: PhysicsBody;
    readonly entity: Entity;
    readonly collider: Collider;
    readonly point: Vector3;
    readonly normal: Vector3;
    readonly fraction: number;
    readonly distance: number;
  }

  interface PhysicsBody extends Component {
    friction: number;
    restitution: number;
    collisionCategory: CollisionCategoryName;
    isSensor: boolean;
    readonly isInWorld: boolean;
    readonly collisionStarted: EngineEvent<(sender: PhysicsBody, info: CollisionInfo) => void>;
    readonly collisionUpdated: EngineEvent<(sender: PhysicsBody, info: CollisionInfo) => void>;
    readonly collisionEnded: EngineEvent<(sender: PhysicsBody, info: CollisionInfo) => void>;
    teleport(position: Vector3, orientation: Quaternion): void;
  }
  const PhysicsBody: EngineType<PhysicsBody>;

  interface StaticBody extends PhysicsBody { }
  const StaticBody: EngineType<StaticBody>;

  interface RigidBody extends PhysicsBody {
    mass: number;
    isKinematic: boolean;
    motionQuality: "Discrete" | "LinearCast" | string;
    linearVelocity: Vector3;
    angularVelocity: Vector3;
    linearDamping: number;
    angularDamping: number;
    gravityFactor: number;
    allowSleeping: boolean;
    centerOfMassOffset: Vector3;
    readonly isActive: boolean;
    applyForce(force: Vector3, position?: Vector3): void;
    applyTorque(torque: Vector3): void;
    applyImpulse(impulse: Vector3, position?: Vector3): void;
    applyAngularImpulse(impulse: Vector3): void;
    moveTo(position: Vector3, orientation: Quaternion): void;
    /** Call on every fixed step while the body is in the fluid; a buoyancy above one floats. */
    applyBuoyancy(surfacePosition: Vector3, surfaceNormal: Vector3, buoyancy: number, linearDrag: number, angularDrag: number, fluidVelocity: Vector3, deltaTime: number): boolean;
    wakeUp(): void;
    sleep(): void;
  }
  const RigidBody: EngineType<RigidBody>;

  interface Collider extends Component { offset: Vector3; density: number; readonly body: PhysicsBody; }
  const Collider: EngineType<Collider>;
  interface BoxCollider extends Collider { size: Vector3; }
  const BoxCollider: EngineType<BoxCollider>;
  interface SphereCollider extends Collider { radius: number; }
  const SphereCollider: EngineType<SphereCollider>;
  interface CapsuleCollider extends Collider { radius: number; height: number; }
  const CapsuleCollider: EngineType<CapsuleCollider>;
  interface CylinderCollider extends Collider { radius: number; height: number; }
  const CylinderCollider: EngineType<CylinderCollider>;
  interface PlaneCollider extends Collider { normal: Vector3; distance: number; }
  const PlaneCollider: EngineType<PlaneCollider>;
  /** A square grid of heights, row after row; the side must be a power of two. It collides but is not drawn. */
  interface HeightFieldCollider extends Collider { scale: Vector3; gridOrigin: Vector3; setHeights(heights: number[], sampleCount: number): void; }
  const HeightFieldCollider: EngineType<HeightFieldCollider>;

  /** Goes on a child of a WheeledVehicleController's entity, where the wheel is mounted. */
  interface VehicleWheel extends Component {
    radius: number;
    width: number;
    suspensionMinLength: number;
    suspensionMaxLength: number;
    suspensionPreloadLength: number;
    maxSteerAngle: number;
    maxBrakeTorque: number;
    maxHandBrakeTorque: number;
    updateEntityTransform: boolean;
    readonly hasContact: boolean;
  }
  const VehicleWheel: EngineType<VehicleWheel>;

  /** Turns the body on its entity into a car chassis, driven by the VehicleWheel components on its children. */
  interface WheeledVehicleController extends Component {
    frontWheelLeft: number;
    frontWheelRight: number;
    rearWheelLeft: number;
    rearWheelRight: number;
    frontWheelDrive: boolean;
    rearWheelDrive: boolean;
    engineMaxTorque: number;
    antiRollStiffness: number;
    transmissionMode: "Auto" | "Manual" | string;
    readonly engineRPM: number;
    readonly currentGear: number;
    readonly wheels: VehicleWheel[];
    /** Call once per fixed step, from the physics manager's physicsStepStarting. */
    setDriverInput(forward: number, right: number, brake: number, handBrake: number): void;
  }
  const WheeledVehicleController: EngineType<WheeledVehicleController>;

  interface Constraint extends Component {
    connectedEntity: Entity;
    connectedBody: PhysicsBody;
    anchor: Vector3;
    connectedAnchor: Vector3;
    autoConfigureConnectedAnchor: boolean;
    collideConnected: boolean;
    isBreakable: boolean;
    breakForce: number;
    breakTorque: number;
    readonly isBroken: boolean;
  }
  const Constraint: EngineType<Constraint>;

  interface HingeConstraint extends Constraint {
    axis: Vector3;
    minAngle: number;
    maxAngle: number;
    motorMode: "Off" | "Velocity" | "Position" | string;
    targetAngularVelocity: number;
    targetAngle: number;
    maxMotorTorque: number;
    readonly currentAngle: number;
  }
  const HingeConstraint: EngineType<HingeConstraint>;

  interface DistanceConstraint extends Constraint { minDistance: number; maxDistance: number; readonly currentDistance: number; }
  const DistanceConstraint: EngineType<DistanceConstraint>;
  interface PointConstraint extends Constraint { }
  const PointConstraint: EngineType<PointConstraint>;
  interface FixedConstraint extends Constraint { }
  const FixedConstraint: EngineType<FixedConstraint>;

  interface PhysicsManager extends EngineObject {
    gravity: Vector3;
    timeScale: number;
    isSimulationEnabled: boolean;
    fixedTimeStep: number;
    readonly bodyCount: number;
    readonly activeBodyCount: number;
    debugFlags: string;
    readonly physicsStepStarting: EngineEvent<(sender: PhysicsManager, seconds: number) => void>;
    readonly physicsStepCompleted: EngineEvent<(sender: PhysicsManager, seconds: number) => void>;
    rayCast(origin: Vector3, direction: Vector3, maxDistance: number): OutResult<boolean, { hit: RayCastHit }>;
    sphereCast(radius: number, from: Vector3, direction: Vector3, maxDistance: number, filter: any): OutResult<boolean, { hit: RayCastHit }>;
    setCollisionEnabled(a: CollisionCategoryName, b: CollisionCategoryName, enabled: boolean): void;
    getCollisionEnabled(a: CollisionCategoryName, b: CollisionCategoryName): boolean;
    wereBodiesInContact(a: PhysicsBody, b: PhysicsBody): boolean;
  }
  const PhysicsManager: EngineType<PhysicsManager>;
}

declare namespace Evergine.Components.Cameras {
  interface FreeCamera3D extends Evergine.Framework.Component { moveSpeed: number; rotationSpeed: number; mouseSensitivity: number; }
  const FreeCamera3D: EvergineJS.EngineType<FreeCamera3D>;
}

declare namespace Evergine.Components.Graphics3D {
  import EngineType = EvergineJS.EngineType;
  import Vector3 = Evergine.Mathematics.Vector3;
  import Component = Evergine.Framework.Component;
  import Material = Evergine.Framework.Graphics.Material;

  interface MaterialComponent extends Component { material: Material; }
  const MaterialComponent: EngineType<MaterialComponent>;
  interface MeshRenderer extends Component { }
  const MeshRenderer: EngineType<MeshRenderer>;
  interface CubeMesh extends Component { size: number; }
  const CubeMesh: EngineType<CubeMesh>;
  interface SphereMesh extends Component { diameter: number; tessellation: number; }
  const SphereMesh: EngineType<SphereMesh>;
  interface PlaneMesh extends Component { }
  const PlaneMesh: EngineType<PlaneMesh>;
  interface CylinderMesh extends Component { diameter: number; height: number; tessellation: number; }
  const CylinderMesh: EngineType<CylinderMesh>;
  interface ConeMesh extends Component { diameter: number; height: number; tessellation: number; }
  const ConeMesh: EngineType<ConeMesh>;
  interface CapsuleMesh extends Component { }
  const CapsuleMesh: EngineType<CapsuleMesh>;
  interface TorusMesh extends Component { }
  const TorusMesh: EngineType<TorusMesh>;
  interface TeapotMesh extends Component { }
  const TeapotMesh: EngineType<TeapotMesh>;
  interface PyramidMesh extends Component { }
  const PyramidMesh: EngineType<PyramidMesh>;
  interface Spinner extends Component { axisIncrease: Vector3; }
  const Spinner: EngineType<Spinner>;
}
