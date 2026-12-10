// Stress test.
// A benchmark that loads the engine and the bridge to JavaScript at the same time: a grid of gridSize³ meshes
// spun by a C# component, each with its own material and shadows, point lights moved from JavaScript,
// entities with a JavaScript behavior, and entities added and removed every frame.
// Raise or lower the numbers below and watch the frames per second.

const gridSize = 10;
const uniqueMaterials = true;
const pointLights = 8;
const scriptedCount = 200;
const churnPerFrame = 10;
const churnAlive = 300;

const assets = scene.managers.assetSceneManager;
const entities = scene.managers.entityManager;
const effect = assets.load(Effect, DefaultResourcesIDs.standardEffectID);
const opaque = assets.load(RenderLayerDescription, DefaultResourcesIDs.opaqueRenderLayerID);

function makeMaterial(color) {
  const material = new StandardMaterial(effect, { lightingEnabled: true, iblEnabled: true, baseColor: color, roughness: 0.4 });
  material.material.layerDescription = opaque;
  return material.material;
}

const spacing = 1.5;
const extent = (gridSize - 1) * spacing / 2;

entities.add(new Entity("camera")
  .addComponent(new Transform3D({ position: new Vector3(0, extent * 1.6, extent * 4.5), localRotation: new Vector3(-0.35, 0, 0) }))
  .addComponent(new Camera3D({ backgroundColor: new Color(16, 18, 24), farPlane: 1000 }))
  .addComponent(new FreeCamera3D()));

entities.add(new Entity("sun")
  .addComponent(new Transform3D({ localRotation: new Vector3(-0.9, 0.6, 0) }))
  .addComponent(new DirectionalLight({ intensity: 2, isShadowEnabled: true })));

const meshes = [
  () => new SphereMesh({ diameter: 0.9, tessellation: 24 }),
  () => new TorusMesh({ diameter: 0.8, thickness: 0.25, tessellation: 24 }),
  () => new TeapotMesh({ size: 0.6 }),
  () => new CubeMesh({ size: 0.8 }),
];

const palette = [Color.orange, Color.cornflowerBlue, new Color(120, 200, 120), new Color(230, 90, 120)].map(makeMaterial);
let created = 0;

for (let x = 0; x < gridSize; x++) {
  for (let y = 0; y < gridSize; y++) {
    for (let z = 0; z < gridSize; z++) {
      const t = (x + y + z) / Math.max(1, 3 * (gridSize - 1));
      const material = uniqueMaterials ? makeMaterial(Color.lerp(Color.orange, Color.cornflowerBlue, t)) : palette[created % palette.length];
      entities.add(new Entity(`mesh_${x}_${y}_${z}`)
        .addComponent(new Transform3D({ position: new Vector3(x * spacing - extent, y * spacing - extent, z * spacing - extent) }))
        .addComponent(new MaterialComponent({ material }))
        .addComponent(meshes[(x + y + z) % meshes.length]())
        .addComponent(new MeshRenderer())
        .addComponent(new Spinner({ axisIncrease: new Vector3(0.5 + (x % 3), 1 + (y % 2), 0.5 * (z % 4)) })));
      created++;
    }
  }
}

class Orbit extends Behavior {
  radius = 10;
  height = 0;
  speed = 0.5;
  angle = 0;

  start() {
    this.transform = this.owner.findComponent(Transform3D);
  }

  update(seconds) {
    this.angle += seconds * this.speed;
    this.transform.position = new Vector3(Math.sin(this.angle) * this.radius, this.height, Math.cos(this.angle) * this.radius);
  }
}

const lightColors = [Color.orange, Color.red, Color.green, Color.blue, Color.yellow, Color.cyan, Color.magenta, Color.white];
for (let i = 0; i < pointLights; i++) {
  const orbit = new Orbit();
  orbit.radius = extent + 2;
  orbit.height = (i / Math.max(1, pointLights - 1) - 0.5) * extent * 2;
  orbit.speed = 0.3 + 0.1 * i;
  orbit.angle = i * 2 * Math.PI / pointLights;
  entities.add(new Entity(`light_${i}`)
    .addComponent(new Transform3D())
    .addComponent(new PointLight({ intensity: 10, color: lightColors[i % lightColors.length], lightRange: extent * 2 }))
    .addComponent(orbit));
  created++;
}

class Wave extends Behavior {
  phase = 0;
  elapsed = 0;

  start() {
    this.transform = this.owner.findComponent(Transform3D);
    this.base = this.transform.position;
  }

  update(seconds) {
    this.elapsed += seconds;
    this.transform.position = this.base.add(new Vector3(0, Math.sin(this.elapsed * 2 + this.phase) * 0.5, 0));
  }
}

const ring = extent + 4;
for (let i = 0; i < scriptedCount; i++) {
  const angle = i * 2 * Math.PI / scriptedCount;
  const wave = new Wave();
  wave.phase = angle * 4;
  entities.add(new Entity(`wave_${i}`)
    .addComponent(new Transform3D({ position: new Vector3(Math.sin(angle) * ring, -extent - 1, Math.cos(angle) * ring), scale: new Vector3(0.5, 0.5, 0.5) }))
    .addComponent(new MaterialComponent({ material: palette[i % palette.length] }))
    .addComponent(new CubeMesh())
    .addComponent(new MeshRenderer())
    .addComponent(wave));
  created++;
}

class Churn extends Behavior {
  alive = [];
  count = 0;

  update() {
    for (let i = 0; i < churnPerFrame; i++) {
      const entity = new Entity(`churn_${this.count}`)
        .addComponent(new Transform3D({ position: new Vector3((Math.random() - 0.5) * ring * 2, extent + 2 + Math.random() * 3, (Math.random() - 0.5) * ring * 2) }))
        .addComponent(new MaterialComponent({ material: palette[this.count % palette.length] }))
        .addComponent(new SphereMesh({ diameter: 0.4 }))
        .addComponent(new MeshRenderer());
      entities.add(entity);
      this.alive.push(entity);
      this.count++;
    }
    while (this.alive.length > churnAlive) {
      entities.remove(this.alive.shift());
    }
  }
}

entities.add(new Entity("churn").addComponent(new Churn()));

console.log(`Entities at start: ${created}, ${churnPerFrame} added and removed every frame.`);
