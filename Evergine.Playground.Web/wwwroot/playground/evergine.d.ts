// Declarations for the editor's completion. They cover the common part of the API; every other public C#
// member is reachable too, in camelCase, even when it is not listed here.

declare class Vector2 {
  constructor(x?: number, y?: number);
  x: number; y: number;
  static readonly zero: Vector2; static readonly one: Vector2;
  add(v: Vector2): Vector2; subtract(v: Vector2): Vector2; scale(s: number): Vector2; length(): number; clone(): Vector2;
}

declare class Vector3 {
  constructor(x?: number, y?: number, z?: number);
  x: number; y: number; z: number;
  static readonly zero: Vector3; static readonly one: Vector3;
  static readonly up: Vector3; static readonly down: Vector3; static readonly right: Vector3; static readonly left: Vector3;
  static readonly forward: Vector3; static readonly backward: Vector3;
  static lerp(a: Vector3, b: Vector3, t: number): Vector3;
  static dot(a: Vector3, b: Vector3): number;
  static cross(a: Vector3, b: Vector3): Vector3;
  static distance(a: Vector3, b: Vector3): number;
  add(v: Vector3): Vector3; subtract(v: Vector3): Vector3; scale(s: number): Vector3; multiply(v: Vector3): Vector3;
  length(): number; normalize(): Vector3; clone(): Vector3;
}

declare class Vector4 {
  constructor(x?: number, y?: number, z?: number, w?: number);
  x: number; y: number; z: number; w: number;
}

declare class Quaternion {
  constructor(x?: number, y?: number, z?: number, w?: number);
  x: number; y: number; z: number; w: number;
  static readonly identity: Quaternion;
  static createFromYawPitchRoll(yaw: number, pitch: number, roll: number): Quaternion;
  static createFromAxisAngle(axis: Vector3, angle: number): Quaternion;
  multiply(q: Quaternion): Quaternion;
}

declare class Color {
  /** Channels from 0 to 255. */
  constructor(r?: number, g?: number, b?: number, a?: number);
  r: number; g: number; b: number; a: number;
  static fromHex(hex: string): Color;
  static lerp(a: Color, b: Color, t: number): Color;
  static readonly white: Color; static readonly black: Color; static readonly red: Color; static readonly green: Color;
  static readonly lime: Color; static readonly blue: Color; static readonly yellow: Color; static readonly cyan: Color;
  static readonly magenta: Color; static readonly gray: Color; static readonly orange: Color; static readonly purple: Color;
  static readonly cornflowerBlue: Color; static readonly transparent: Color;
}

/** Any engine type: `Entity`, `Transform3D`... A type is also what generic methods take, e.g. `findComponent(Transform3D)`. */
declare type EngineType<T> = { new (...args: any[]): T; [staticMember: string]: any };

interface EngineObject { [member: string]: any; }

interface Component extends EngineObject {
  readonly owner: Entity;
  isEnabled: boolean;
}

interface Entity extends EngineObject {
  name: string;
  tag: string;
  isEnabled: boolean;
  readonly parent: Entity;
  readonly childEntities: Entity[];
  readonly components: Component[];
  addComponent(component: Component | Behavior): Entity;
  removeComponent(component: Component | Behavior): Entity;
  addChild(entity: Entity): Entity;
  removeChild(entity: Entity): Entity;
  findChild(name: string, isRecursive?: boolean): Entity;
  findComponent<T>(type: EngineType<T>, isExactType?: boolean, tag?: string): T;
  findComponentInChildren<T>(type: EngineType<T>): T;
}

interface Transform3D extends Component {
  position: Vector3; localPosition: Vector3;
  rotation: Vector3; localRotation: Vector3;
  orientation: Quaternion; localOrientation: Quaternion;
  scale: Vector3; localScale: Vector3;
  lookAt(target: Vector3, up?: Vector3): void;
}

interface Camera3D extends Component {
  backgroundColor: Color;
  fieldOfView: number;
  nearPlane: number;
  farPlane: number;
}

interface FreeCamera3D extends Component { moveSpeed: number; rotationSpeed: number; mouseSensitivity: number; }
interface Light extends Component { color: Color; intensity: number; isShadowEnabled: boolean; }
interface DirectionalLight extends Light { }
interface PointLight extends Light { lightRange: number; }
interface SpotLight extends Light { lightRange: number; }
interface MaterialComponent extends Component { material: Material; }
interface MeshRenderer extends Component { }
interface CubeMesh extends Component { size: number; }
interface SphereMesh extends Component { diameter: number; tessellation: number; }
interface PlaneMesh extends Component { }
interface CylinderMesh extends Component { diameter: number; height: number; tessellation: number; }
interface ConeMesh extends Component { diameter: number; height: number; tessellation: number; }
interface CapsuleMesh extends Component { }
interface TorusMesh extends Component { }
interface TeapotMesh extends Component { }
interface PyramidMesh extends Component { }
interface Spinner extends Component { axisIncrease: Vector3; }
interface Material extends EngineObject { layerDescription: RenderLayerDescription; }
interface Effect extends EngineObject { }
interface RenderLayerDescription extends EngineObject { }

interface StandardMaterial extends EngineObject {
  readonly material: Material;
  baseColor: Color;
  metallic: number;
  roughness: number;
  lightingEnabled: boolean;
  iblEnabled: boolean;
  alpha: number;
}

interface EntityManager extends EngineObject {
  add(entity: Entity): void;
  remove(entity: Entity): void;
  find(entityPath: string): Entity;
  findAllByTag(tag: string): Entity[];
}

interface AssetSceneManager extends EngineObject {
  load<T>(type: EngineType<T>, id: string): T;
}

interface SceneManagers extends EngineObject {
  readonly entityManager: EntityManager;
  readonly assetSceneManager: AssetSceneManager;
  readonly physicsManager: PhysicsManager;
  findManager<T>(type: EngineType<T>): T;
}

interface Scene extends EngineObject {
  readonly managers: SceneManagers;
}

/** An engine event: `add` and `remove` stand for C#'s `+=` and `-=`. */
interface EngineEvent<TListener extends (...args: any[]) => void> {
  add(listener: TListener): void;
  remove(listener: TListener): void;
}

/** What a method with out parameters returns: its result, and each out parameter by name. */
type OutResult<TResult, TOut> = { result: TResult } & TOut;

/** A collision category, from Cat1 (the default) to Cat32, or None. */
type CollisionCategoryName = "None" | "Cat1" | "Cat2" | "Cat3" | "Cat4" | "Cat5" | "Cat6" | "Cat7" | "Cat8" | string;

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

interface StaticBody extends PhysicsBody { }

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

interface Collider extends Component { offset: Vector3; density: number; readonly body: PhysicsBody; }
interface BoxCollider extends Collider { size: Vector3; }
interface SphereCollider extends Collider { radius: number; }
interface CapsuleCollider extends Collider { radius: number; height: number; }
interface CylinderCollider extends Collider { radius: number; height: number; }
interface PlaneCollider extends Collider { normal: Vector3; distance: number; }
/** A square grid of heights, row after row; the side must be a power of two. It collides but is not drawn. */
interface HeightFieldCollider extends Collider { scale: Vector3; gridOrigin: Vector3; setHeights(heights: number[], sampleCount: number): void; }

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

interface DistanceConstraint extends Constraint { minDistance: number; maxDistance: number; readonly currentDistance: number; }
interface PointConstraint extends Constraint { }
interface FixedConstraint extends Constraint { }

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

/** Per-frame logic written in JavaScript, like C#'s Behavior. */
declare class Behavior {
  /** The entity it was added to. */
  readonly owner: Entity;
  isEnabled: boolean;
  /** The engine-side component, for any other member. */
  readonly engine: Component;
  onAttached?(): void;
  onActivated?(): void;
  start?(): void;
  /** Called every frame with the seconds since the previous one. */
  update?(seconds: number): void;
  onDeactivated?(): void;
  onDetached?(): void;
}

declare const Entity: EngineType<Entity>;
declare const Transform3D: EngineType<Transform3D>;
declare const Camera3D: EngineType<Camera3D>;
declare const FreeCamera3D: EngineType<FreeCamera3D>;
declare const DirectionalLight: EngineType<DirectionalLight>;
declare const PointLight: EngineType<PointLight>;
declare const SpotLight: EngineType<SpotLight>;
declare const MaterialComponent: EngineType<MaterialComponent>;
declare const MeshRenderer: EngineType<MeshRenderer>;
declare const CubeMesh: EngineType<CubeMesh>;
declare const SphereMesh: EngineType<SphereMesh>;
declare const PlaneMesh: EngineType<PlaneMesh>;
declare const CylinderMesh: EngineType<CylinderMesh>;
declare const ConeMesh: EngineType<ConeMesh>;
declare const CapsuleMesh: EngineType<CapsuleMesh>;
declare const TorusMesh: EngineType<TorusMesh>;
declare const TeapotMesh: EngineType<TeapotMesh>;
declare const PyramidMesh: EngineType<PyramidMesh>;
declare const Spinner: EngineType<Spinner>;
declare const StandardMaterial: EngineType<StandardMaterial>;
declare const Material: EngineType<Material>;
declare const Effect: EngineType<Effect>;
declare const RenderLayerDescription: EngineType<RenderLayerDescription>;
declare const DefaultResourcesIDs: {
  readonly standardEffectID: string;
  readonly defaultMaterialID: string;
  readonly opaqueRenderLayerID: string;
  readonly alphaRenderLayerID: string;
  readonly additiveRenderLayerID: string;
  [id: string]: string;
};
declare const MathHelper: { [member: string]: any };

declare const PhysicsManager: EngineType<PhysicsManager>;
declare const RigidBody: EngineType<RigidBody>;
declare const StaticBody: EngineType<StaticBody>;
declare const BoxCollider: EngineType<BoxCollider>;
declare const SphereCollider: EngineType<SphereCollider>;
declare const CapsuleCollider: EngineType<CapsuleCollider>;
declare const CylinderCollider: EngineType<CylinderCollider>;
declare const PlaneCollider: EngineType<PlaneCollider>;
declare const HeightFieldCollider: EngineType<HeightFieldCollider>;
declare const WheeledVehicleController: EngineType<WheeledVehicleController>;
declare const VehicleWheel: EngineType<VehicleWheel>;
declare const HingeConstraint: EngineType<HingeConstraint>;
declare const DistanceConstraint: EngineType<DistanceConstraint>;
declare const PointConstraint: EngineType<PointConstraint>;
declare const FixedConstraint: EngineType<FixedConstraint>;
declare const CollisionCategory: EngineType<any>;
declare const MotionQuality: EngineType<any>;
declare const MotorMode: EngineType<any>;

/** The scene being built. */
declare const scene: Scene;

declare const Evergine: {
  /** Any engine type by its full or short name, e.g. Evergine.type("Evergine.Components.Graphics3D.TorusMesh"). */
  type<T = EngineObject>(name: string): EngineType<T>;
};
