// Text in 3D.
// Yellow text that climbs a tilted plane and shrinks towards the horizon over a field of stars, drawn with the
// engine's 3D text component and its default font. When the text has gone, it starts again.

const text = "LOREM IPSUM DOLOR SIT AMET. "
  + "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. "
  + "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. "
  + "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. "
  + "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. "
  + "Curabitur pretium tincidunt lacus, nulla gravida orci a odio. Nullam varius, turpis et commodo pharetra, "
  + "est eros bibendum elit, nec luctus magna felis sollicitudin mauris. Integer in mauris eu nibh euismod gravida.";
const textColor = new Color(255, 232, 31);
const textScale = 0.4;
const textWidth = 8;
const tilt = -1.05;
const speed = 1.2;
const travel = 70;
const starCount = 300;

const assets = scene.managers.assetSceneManager;
const entities = scene.managers.entityManager;
const font = assets.load(Font, DefaultResourcesIDs.defaultFontID);

entities.add(new Entity("camera")
  .addComponent(new Transform3D({ position: new Vector3(0, 2, 10), localRotation: new Vector3(-0.1, 0, 0) }))
  .addComponent(new Camera3D({ backgroundColor: Color.black, fieldOfView: 0.9, farPlane: 1000 })));

const effect = assets.load(Effect, DefaultResourcesIDs.standardEffectID);
const opaque = assets.load(RenderLayerDescription, DefaultResourcesIDs.opaqueRenderLayerID);
const starMaterial = new StandardMaterial(effect, { lightingEnabled: false, iblEnabled: false, baseColor: Color.white });
starMaterial.material.layerDescription = opaque;

for (let i = 0; i < starCount; i++) {
  const azimuth = Math.random() * 2 * Math.PI;
  const elevation = Math.random() * 1.2 - 0.2;
  const radius = 150 + Math.random() * 100;
  const size = 0.2 + Math.random() * 0.4;
  entities.add(new Entity(`star_${i}`)
    .addComponent(new Transform3D({
      position: new Vector3(Math.sin(azimuth) * Math.cos(elevation) * radius, Math.sin(elevation) * radius, -Math.abs(Math.cos(azimuth)) * Math.cos(elevation) * radius - 20),
      scale: new Vector3(size, size, size),
    }))
    .addComponent(new MaterialComponent({ material: starMaterial.material }))
    .addComponent(new SphereMesh({ diameter: 1, tessellation: 6 }))
    .addComponent(new MeshRenderer()));
}

const origin = new Vector3(-textWidth / 2, -3, 7);
const up = new Vector3(0, Math.cos(tilt), Math.sin(tilt));

class Crawl extends Behavior {
  progress = 0;

  start() {
    this.transform = this.owner.findComponent(Transform3D);
  }

  update(seconds) {
    this.progress = (this.progress + seconds * speed) % travel;
    this.transform.position = origin.add(up.scale(this.progress));
  }
}

entities.add(new Entity("crawl")
  .addComponent(new Transform3D({ position: origin, localRotation: new Vector3(tilt, 0, 0) }))
  .addComponent(new Text3DMesh({
    font,
    text,
    color: textColor,
    scaleFactor: textScale,
    size: new Vector2(textWidth, 100),
    wrapping: true,
    horizontalAlignment: HorizontalAlignment.Center,
  }))
  .addComponent(new Text3DRenderer())
  .addComponent(new Crawl()));

console.log("Text in 3D running.");
