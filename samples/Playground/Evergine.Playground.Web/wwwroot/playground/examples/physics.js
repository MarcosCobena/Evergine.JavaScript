// Physics with Jolt: drive a car around a small low-poly world.
// Click the view so it gets the keyboard, then W/S or the arrows to drive, A/D to steer, Space for the hand
// brake, T to hitch or unhitch the trailer when you back up to it, and R to put the car back at the start.
// Everything here is the same API a C# scene uses: bodies, colliders, a height field, a vehicle, a
// constraint, a sensor with collision events, buoyancy applied on every fixed step, and a mesh built from code.

const assets = scene.managers.assetSceneManager;
const entities = scene.managers.entityManager;
const physics = scene.managers.physicsManager;
const effect = assets.load(Effect, DefaultResourcesIDs.standardEffectID);
const opaque = assets.load(RenderLayerDescription, DefaultResourcesIDs.opaqueRenderLayerID);
const alpha = assets.load(RenderLayerDescription, DefaultResourcesIDs.alphaRenderLayerID);

// Try other values: the moon has (0, -1.62, 0), and a time scale of 0.25 is slow motion.
physics.gravity = new Vector3(0, -9.81, 0);
physics.timeScale = 1;

// Uncomment to see the shapes the simulation holds, the height field included.
// physics.debugFlags = "Colliders, Constraints";
// scene.managers.renderManager.debugLines = true;

const Application = Evergine.type("Evergine.Framework.Application");
const GraphicsPresenter = Evergine.type("Evergine.Framework.Services.GraphicsPresenter");
const GraphicsContext = Evergine.type("Evergine.Common.Graphics.GraphicsContext");
const VertexPositionNormal = Evergine.type("Evergine.Common.Graphics.VertexFormats.VertexPositionNormal");
const BufferDescription = Evergine.type("Evergine.Common.Graphics.BufferDescription");
const VertexBuffer = Evergine.type("Evergine.Framework.Graphics.VertexBuffer");
const Mesh = Evergine.type("Evergine.Framework.Graphics.Mesh");
const Model = Evergine.type("Evergine.Framework.Graphics.Model");
const MeshComponent = Evergine.type("Evergine.Components.Graphics3D.MeshComponent");

entities.add(new Entity("sun")
  .addComponent(new Transform3D({ localRotation: new Vector3(-0.8, 0.7, 0) }))
  .addComponent(new DirectionalLight({ intensity: 3, isShadowEnabled: true })));

const materials = new Map();
function makeMaterial(color, transparency = 1) {
  const key = `${color}/${transparency}`;
  if (!materials.has(key)) {
    const material = new StandardMaterial(effect, { lightingEnabled: true, iblEnabled: true, baseColor: color, roughness: 0.8, alpha: transparency });
    material.material.layerDescription = transparency < 1 ? alpha : opaque;
    materials.set(key, material.material);
  }
  return materials.get(key);
}

const palette = {
  grass: new Color(112, 168, 84), sand: new Color(222, 200, 140), rock: new Color(130, 124, 118),
  water: new Color(60, 140, 210), wood: new Color(176, 122, 70), concrete: new Color(170, 170, 176),
  car: new Color(220, 60, 50), glass: new Color(40, 50, 60), tyre: new Color(35, 35, 38),
  leaves: new Color(60, 130, 70), trunk: new Color(110, 80, 55), barrel: new Color(60, 110, 190), pin: Color.white,
};

// Values are copies, as with C# structs: v is rotated by q and a new vector comes back.
function rotate(q, v) {
  const u = new Vector3(q.x, q.y, q.z);
  const t = Vector3.cross(u, v).scale(2);
  return v.add(t.scale(q.w)).add(Vector3.cross(u, t));
}

// A seeded random, so the world is the same every run.
let seed = 7;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

// --- The ground: a height field, a square grid of heights whose side is a power of two. Rolling hills, a
// basin for the lake, a flat patch to start from and walls of rising ground around the edge.
const N = 32;
const CELL = 3;
const HALF = (N - 1) * CELL / 2;
const lake = { x: 16, z: -12, radius: 13, level: -0.5 };
const start = { x: -24, z: 22 };

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function heightAt(x, z) {
  let h = 1 + 1.3 * Math.sin(x * 0.11) * Math.cos(z * 0.09) + 0.7 * Math.sin((x + z) * 0.06 + 1);
  const toLake = Math.hypot(x - lake.x, z - lake.z);
  h = lerp(-4, h, smooth((toLake - lake.radius * 0.3) / (lake.radius * 0.7)));
  h = lerp(0.8, h, smooth((Math.hypot(x - start.x, z - start.z) - 6) / 8));
  const edge = Math.max(Math.abs(x), Math.abs(z)) - 36;
  return h + (edge > 0 ? edge * edge * 0.12 : 0);
}

const heights = [];
for (let row = 0; row < N; row++) {
  for (let column = 0; column < N; column++) {
    heights.push(heightAt(column * CELL - HALF, row * CELL - HALF));
  }
}

const field = new HeightFieldCollider({ scale: new Vector3(CELL, 1, CELL), gridOrigin: new Vector3(-HALF, 0, -HALF) });
field.setHeights(heights, N);
entities.add(new Entity("ground").addComponent(new Transform3D()).addComponent(new StaticBody({ friction: 0.9 })).addComponent(field));

// The height field only collides, so the ground is also drawn, from a mesh built here with the same graphics
// API a C# component would use. Every triangle has its own vertices, so it is lit flat: the low-poly look.
// Each triangle goes to sand, rock or grass by its height and slope.
const graphics = Application.current.container.resolve(GraphicsContext);

function buildMesh(name, vertices, color) {
  const description = new BufferDescription(vertices.length * 24, "VertexBuffer", "Default", "None", 0);
  // CreateBuffer takes the description by ref, so it comes back next to the result.
  const buffer = graphics.factory.createBuffer(VertexPositionNormal, vertices, description, name).result;
  const mesh = new Mesh([new VertexBuffer(buffer, VertexPositionNormal.vertexFormat)], "TriangleList", vertices.length / 3, 0);
  entities.add(new Entity(name)
    .addComponent(new Transform3D())
    .addComponent(new MeshComponent({ model: new Model(name, mesh) }))
    .addComponent(new MaterialComponent({ material: makeMaterial(color) }))
    .addComponent(new MeshRenderer()));
}

const groundTriangles = { sand: [], rock: [], grass: [] };
const point = (column, row) => new Vector3(column * CELL - HALF, heights[row * N + column], row * CELL - HALF);

function addTriangle(a, b, c) {
  let cross = Vector3.cross(b.subtract(a), c.subtract(a));
  if (cross.y > 0) {
    [b, c] = [c, b];
    cross = cross.scale(-1);
  }
  const normal = cross.scale(-1).normalize();
  const height = (a.y + b.y + c.y) / 3;
  const kind = height < lake.level + 0.7 ? "sand" : normal.y < 0.82 ? "rock" : "grass";
  for (const position of [a, b, c]) {
    groundTriangles[kind].push({ position, normal });
  }
}

// Split along the same diagonal as the height field, so what is drawn is what the wheels touch.
for (let row = 0; row < N - 1; row++) {
  for (let column = 0; column < N - 1; column++) {
    addTriangle(point(column, row), point(column, row + 1), point(column + 1, row + 1));
    addTriangle(point(column, row), point(column + 1, row + 1), point(column + 1, row));
  }
}
for (const [kind, vertices] of Object.entries(groundTriangles)) {
  if (vertices.length > 0) {
    buildMesh(`ground_${kind}`, vertices, palette[kind]);
  }
}

// --- Helpers for everything else: a mesh, a material, and optionally a body with its collider.
function prop(name, position, mesh, color, body, collider, orientation = Quaternion.identity) {
  const entity = new Entity(name)
    .addComponent(new Transform3D({ position, orientation }))
    .addComponent(new MaterialComponent({ material: makeMaterial(color) }))
    .addComponent(mesh)
    .addComponent(new MeshRenderer());
  if (body) {
    entity.addComponent(body).addComponent(collider);
  }
  entities.add(entity);
  return entity;
}

function block(name, position, size, color, body, orientation) {
  const entity = prop(name, position, new CubeMesh(), color, body, new BoxCollider({ size: Vector3.one }), orientation);
  entity.findComponent(Transform3D).scale = size;
  return entity;
}

const onGround = (x, z, lift) => new Vector3(x, heightAt(x, z) + lift, z);

// --- Ramps are static boxes laid from a point on the ground up to a point in the air, top face on the line.
function ramp(name, from, to, width) {
  const along = to.subtract(from);
  const length = along.length();
  const orientation = Quaternion.createFromYawPitchRoll(Math.atan2(along.x, along.z), -Math.asin(along.y / length), 0);
  const thickness = 0.5;
  const center = from.add(to).scale(0.5).subtract(rotate(orientation, Vector3.up).scale(thickness / 2));
  return block(name, center, new Vector3(width, thickness, length + 0.6), palette.wood, new StaticBody({ friction: 0.9 }), orientation);
}

// A mesa to drive up onto and down from, with a ramp on each side.
const mesa = { x: -16, z: -14, size: 12 };
let mesaTop = 0;
for (let i = -1; i <= 1; i += 0.25) {
  for (let j = -1; j <= 1; j += 0.25) {
    mesaTop = Math.max(mesaTop, heightAt(mesa.x + i * mesa.size / 2, mesa.z + j * mesa.size / 2));
  }
}
mesaTop += 2.2;
block("mesa", new Vector3(mesa.x, (mesaTop - 4) / 2, mesa.z), new Vector3(mesa.size, mesaTop + 4, mesa.size), palette.rock, new StaticBody({ friction: 0.9 }));
for (const side of [1, -1]) {
  const edge = mesa.x + side * mesa.size / 2;
  const foot = edge + side * 11;
  ramp(`mesa_ramp_${side > 0 ? "east" : "west"}`, onGround(foot, mesa.z, -0.1), new Vector3(edge, mesaTop, mesa.z), 4);
}

// A jump on the way to the lake, pointing over the water.
const toLake = new Vector3(lake.x - start.x, 0, lake.z - start.z).normalize();
const jumpFoot = new Vector3(lake.x, 0, lake.z).subtract(toLake.scale(lake.radius + 12));
const jumpTop = new Vector3(lake.x, 0, lake.z).subtract(toLake.scale(lake.radius + 5.5));
ramp("jump", onGround(jumpFoot.x, jumpFoot.z, -0.1), onGround(jumpTop.x, jumpTop.z, 2.4), 4);

// --- Water: a translucent disc on the surface and a sensor filling the lake beneath it. The sensor's
// collision events keep track of which bodies are in the water, and on every fixed step each one of those is
// pushed up by ApplyBuoyancy, which works out how much of it is under the surface.
const floatiness = new Map();
const swimming = new Set();
const surface = new Vector3(lake.x, lake.level, lake.z);

prop("water", surface, new CylinderMesh({ diameter: lake.radius * 2.2, height: 0.05, tessellation: 24 }), palette.water);
entities.find("water").findComponent(MaterialComponent).material = makeMaterial(palette.water, 0.7);

const pond = prop("pond", new Vector3(lake.x, lake.level - 3, lake.z), new CylinderMesh({ diameter: 0.01, height: 0.01 }), palette.water,
  new StaticBody({ isSensor: true }), new CylinderCollider({ radius: lake.radius * 1.1, height: 6 }));
const pondBody = pond.findComponent(StaticBody);

pondBody.collisionStarted.add((sender, info) => {
  if (floatiness.has(info.otherBody)) {
    swimming.add(info.otherBody);
    console.log(`Splash! ${info.otherEntity.name} fell in the lake`);
  }
});
pondBody.collisionEnded.add((sender, info) => swimming.delete(info.otherBody));

physics.physicsStepStarting.add((sender, seconds) => {
  for (const body of swimming) {
    body.applyBuoyancy(surface, Vector3.up, floatiness.get(body), 0.6, 0.6, Vector3.zero, seconds);
  }
});

// A dynamic body that knows how it behaves in water: above one floats, below one sinks.
function dynamic(mass, buoyancy, settings = {}) {
  const body = new RigidBody({ mass, ...settings });
  floatiness.set(body, buoyancy);
  return body;
}

// --- Things to crash into and push around.
function crates(x, z) {
  const rows = 4;
  for (let level = 0; level < rows; level++) {
    for (let i = 0; i <= rows - 1 - level; i++) {
      const offset = i - (rows - 1 - level) / 2;
      block(`crate_${x}_${level}_${i}`, onGround(x + offset * 1.05, z, 0.55 + level * 1.02), Vector3.one, palette.wood, dynamic(30, 2));
    }
  }
}
crates(-8, 12);
crates(6, 4);

for (let row = 0, n = 0; row < 4; row++) {
  for (let i = 0; i <= row; i++, n++) {
    const x = 4 + (i - row / 2) * 0.6;
    const z = 20 - row * 0.6;
    prop(`pin_${n}`, onGround(x, z, 0.65), new CylinderMesh({ diameter: 0.35, height: 1.2, tessellation: 10 }), palette.pin,
      dynamic(3, 1.5), new CylinderCollider({ radius: 0.175, height: 1.2 }));
  }
}

for (let i = 0; i < 6; i++) {
  const angle = i / 6 * Math.PI * 2;
  prop(`barrel_${i}`, onGround(0 + Math.cos(angle) * 2, -2 + Math.sin(angle) * 2, 0.6), new CylinderMesh({ diameter: 0.8, height: 1.1, tessellation: 12 }),
    palette.barrel, dynamic(50, 1.6), new CylinderCollider({ radius: 0.4, height: 1.1 }));
}

// Heavy concrete blocks: the car can push them, slowly.
for (let i = 0; i < 5; i++) {
  block(`block_${i}`, onGround(-28 + i * 2, 0, 0.55), new Vector3(1.5, 1, 1.5), palette.concrete, dynamic(400, 0.5, { friction: 0.8 }));
}

// Crates already floating in the lake.
for (let i = 0; i < 4; i++) {
  block(`floater_${i}`, new Vector3(lake.x - 3 + i * 2, lake.level + 1, lake.z + 2 - i), Vector3.one.scale(0.9), palette.wood, dynamic(20, 2));
}

// Low-poly trees: a static trunk to crash into and a cone of leaves.
for (let placed = 0, tries = 0; placed < 14 && tries < 200; tries++) {
  const x = (random() - 0.5) * 70;
  const z = (random() - 0.5) * 70;
  const clear = Math.hypot(x - lake.x, z - lake.z) > lake.radius + 3 && Math.hypot(x - start.x, z - start.z) > 10
    && Math.hypot(x - mesa.x, z - mesa.z) > mesa.size + 10 && Math.abs(x) < 34 && Math.abs(z) < 34;
  if (!clear) {
    continue;
  }
  const tree = prop(`tree_${placed++}`, onGround(x, z, 1), new CylinderMesh({ diameter: 0.5, height: 2, tessellation: 6 }), palette.trunk,
    new StaticBody(), new CylinderCollider({ radius: 0.25, height: 2 }));
  tree.addChild(new Entity("leaves")
    .addComponent(new Transform3D({ localPosition: new Vector3(0, 2.2, 0) }))
    .addComponent(new MaterialComponent({ material: makeMaterial(palette.leaves) }))
    .addComponent(new ConeMesh({ diameter: 2.6, height: 3.2, tessellation: 7 }))
    .addComponent(new MeshRenderer()));
}

// --- Vehicles. A WheeledVehicleController turns the body on its entity into a chassis, driven through the
// VehicleWheel components on its children; where each child sits is where its wheel is mounted. The chassis
// faces +Z. Each wheel entity follows its simulated wheel, so the tyre drawn under it turns and steers.
function wheel(name, mount, radius, settings) {
  return new Entity(name)
    .addComponent(new Transform3D({ localPosition: mount }))
    .addComponent(new VehicleWheel({ radius, width: 0.3, updateEntityTransform: true, ...settings }))
    .addChild(new Entity("tyre")
      .addComponent(new Transform3D({ localRotation: new Vector3(0, 0, Math.PI / 2) }))
      .addComponent(new MaterialComponent({ material: makeMaterial(palette.tyre) }))
      .addComponent(new CylinderMesh({ diameter: radius * 2, height: 0.3, tessellation: 12 }))
      .addComponent(new MeshRenderer()));
}

function part(name, localPosition, size, color) {
  return new Entity(name)
    .addComponent(new Transform3D({ localPosition, localScale: size }))
    .addComponent(new MaterialComponent({ material: makeMaterial(color) }))
    .addComponent(new CubeMesh())
    .addComponent(new MeshRenderer());
}

const startOrientation = Quaternion.createFromYawPitchRoll(Math.atan2(toLake.x, toLake.z), 0, 0);
const startPosition = onGround(start.x, start.z, 1.2);

const carBody = dynamic(1200, 0.7, { centerOfMassOffset: new Vector3(0, -0.4, 0) });
const vehicle = new WheeledVehicleController({ engineMaxTorque: 700, transmissionMode: "Auto", antiRollStiffness: 2000 });
const car = new Entity("car")
  .addComponent(new Transform3D({ position: startPosition, orientation: startOrientation }))
  .addComponent(carBody)
  .addComponent(new BoxCollider({ size: new Vector3(1.8, 0.6, 4) }))
  .addComponent(vehicle)
  .addChild(wheel("front_left", new Vector3(-0.9, -0.25, 1.35), 0.42, { maxSteerAngle: 0.6 }))
  .addChild(wheel("front_right", new Vector3(0.9, -0.25, 1.35), 0.42, { maxSteerAngle: 0.6 }))
  .addChild(wheel("rear_left", new Vector3(-0.9, -0.25, -1.35), 0.42, { maxHandBrakeTorque: 4000 }))
  .addChild(wheel("rear_right", new Vector3(0.9, -0.25, -1.35), 0.42, { maxHandBrakeTorque: 4000 }))
  .addChild(part("body", Vector3.zero, new Vector3(1.8, 0.6, 4), palette.car))
  .addChild(part("cabin", new Vector3(0, 0.55, -0.3), new Vector3(1.5, 0.5, 2), palette.glass));
entities.add(car);
vehicle.frontWheelLeft = 0;
vehicle.frontWheelRight = 1;
vehicle.rearWheelLeft = 2;
vehicle.rearWheelRight = 3;
const carTransform = car.findComponent(Transform3D);

// A trailer is a vehicle too, with two wheels, no engine torque and a tongue resting on the ground.
const trailerPosition = new Vector3(start.x - 7, 0, start.z + 2);
const trailer = new Entity("trailer")
  .addComponent(new Transform3D({ position: onGround(trailerPosition.x, trailerPosition.z, 1), orientation: startOrientation }))
  .addComponent(dynamic(250, 1.4))
  .addComponent(new BoxCollider({ size: new Vector3(1.7, 0.3, 2.6) }))
  .addComponent(new WheeledVehicleController({ frontWheelLeft: -1, frontWheelRight: -1, rearWheelLeft: 0, rearWheelRight: 1, frontWheelDrive: false, rearWheelDrive: false }))
  .addChild(wheel("left", new Vector3(-0.95, -0.15, -0.3), 0.35, {}))
  .addChild(wheel("right", new Vector3(0.95, -0.15, -0.3), 0.35, {}))
  .addChild(part("bed", Vector3.zero, new Vector3(1.7, 0.3, 2.6), palette.wood))
  .addChild(new Entity("tongue")
    .addComponent(new Transform3D({ localPosition: new Vector3(0, -0.1, 1.9) }))
    .addComponent(new BoxCollider({ size: new Vector3(0.15, 0.15, 1.2) }))
    .addComponent(new MaterialComponent({ material: makeMaterial(palette.tyre) }))
    .addComponent(new CubeMesh({ size: 0.15 }))
    .addComponent(new MeshRenderer()));
entities.add(trailer);
const trailerTransform = trailer.findComponent(Transform3D);
const tongueTip = new Vector3(0, -0.1, 2.5);
const towBall = new Vector3(0, -0.2, -2.15);
let hitch = null;

// --- Driving. The keyboard is read every frame through the display's KeyboardDispatcher, as FreeCamera3D
// does; what the driver does is handed to the vehicle on every fixed step, as SetDriverInput expects.
const keyboard = Application.current.container.resolve(GraphicsPresenter).focusedDisplay.keyboardDispatcher;
const driver = { forward: 0, right: 0, brake: 0, handBrake: 0 };

physics.physicsStepStarting.add(() => vehicle.setDriverInput(driver.forward, driver.right, driver.brake, driver.handBrake));

function resetCar() {
  carBody.teleport(startPosition, startOrientation);
  carBody.linearVelocity = Vector3.zero;
  carBody.angularVelocity = Vector3.zero;
}

function toggleHitch() {
  if (hitch) {
    trailer.removeComponent(hitch);
    hitch = null;
    console.log("Trailer unhitched");
    return;
  }
  const tip = trailerTransform.position.add(rotate(trailerTransform.orientation, tongueTip));
  const ball = carTransform.position.add(rotate(carTransform.orientation, towBall));
  if (Vector3.distance(tip, ball) > 2.5) {
    console.log("Back up to the trailer's tongue to hitch it");
    return;
  }
  // A point constraint joins the tongue to the tow ball and leaves the trailer free to turn around it.
  hitch = new PointConstraint({ connectedBody: carBody, anchor: tongueTip, autoConfigureConnectedAnchor: false, connectedAnchor: towBall });
  trailer.addComponent(hitch);
  console.log("Trailer hitched");
}

class Driver extends Behavior {
  pressed = new Set();

  held(...keys) {
    return keys.some((key) => keyboard.isKeyDown(key));
  }

  tapped(key) {
    const down = keyboard.isKeyDown(key);
    const wasDown = this.pressed.has(key);
    down ? this.pressed.add(key) : this.pressed.delete(key);
    return down && !wasDown;
  }

  update() {
    const throttle = (this.held("W", "Up") ? 1 : 0) - (this.held("S", "Down") ? 1 : 0);
    const speed = Vector3.dot(carBody.linearVelocity, rotate(carTransform.orientation, Vector3.backward));

    // Pressing against the way the car is moving brakes it; once it has almost stopped, it drives that way.
    // With no pedal and almost stopped, it holds still instead of creeping along in gear.
    const braking = (throttle < 0 && speed > 1) || (throttle > 0 && speed < -1);
    const holding = throttle === 0 && Math.abs(speed) < 2;
    driver.forward = braking ? 0 : throttle;
    driver.brake = braking ? 1 : holding ? 0.5 : 0;
    driver.right = (this.held("D", "Right") ? 1 : 0) - (this.held("A", "Left") ? 1 : 0);
    driver.handBrake = this.held("Space") ? 1 : 0;

    if (this.tapped("R") || carTransform.position.y < -12) {
      resetCar();
    }
    if (this.tapped("T")) {
      toggleHitch();
    }
  }
}
entities.add(new Entity("driver").addComponent(new Driver()));

// --- A camera that chases the car from behind and above, easing towards its place every frame. It follows
// only where the car is heading on the ground, so it stays upright when the car rolls over.
class ChaseCamera extends Behavior {
  heading = toLake;

  start() {
    this.transform = this.owner.findComponent(Transform3D);
    this.transform.position = this.wanted();
  }

  wanted() {
    const ahead = rotate(carTransform.orientation, Vector3.backward);
    const flat = new Vector3(ahead.x, 0, ahead.z);
    if (flat.length() > 0.3) {
      this.heading = flat.normalize();
    }
    return carTransform.position.subtract(this.heading.scale(9)).add(new Vector3(0, 3.5, 0));
  }

  update(seconds) {
    this.transform.position = Vector3.lerp(this.transform.position, this.wanted(), 1 - Math.exp(-4 * seconds));
    this.transform.lookAt(carTransform.position.add(new Vector3(0, 1, 0)));
  }
}
entities.add(new Entity("camera")
  .addComponent(new Transform3D())
  .addComponent(new Camera3D({ backgroundColor: new Color(150, 200, 235) }))
  .addComponent(new ChaseCamera()));

console.log("Click the view, then drive with W/A/S/D or the arrows. Space: hand brake. T: hitch the trailer. R: back to the start.");
