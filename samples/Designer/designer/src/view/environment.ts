import type { EngineTypes } from "../engine/types";

/**
 * Fits the template's scene to the browser. Its sky, an AtmosphereController, is computed with compute shaders, which
 * WebGL 2 does not have, and draws black there: the designer turns it off and lets the camera clear to a light
 * colour instead, as Tinkercad does. The sun and the reflection probe stay as Evergine Studio left them.
 */
export function adaptEnvironment(types: EngineTypes, scene: Evergine.Scene): void {
  const entities = scene.managers.entityManager;
  entities.find("SkyAtmosphere").isEnabled = false;
  entities.find("Camera").findComponent(types.Camera3D).backgroundColor = Evergine.Color.fromHex("#eef2f7");
}
