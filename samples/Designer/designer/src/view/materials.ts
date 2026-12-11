import type { EngineTypes } from "../engine/types";

/** Engine materials by colour, made once each. */
export class Materials {
  private readonly lit = new Map<string, Evergine.Material>();
  private readonly flat = new Map<string, Evergine.Material>();
  private readonly effect: Evergine.Effect;
  private readonly opaque: Evergine.RenderLayerDescription;

  constructor(private readonly types: EngineTypes, scene: Evergine.Scene) {
    const assets = scene.managers.assetSceneManager;
    this.effect = assets.load(types.Effect, types.DefaultResourcesIDs.standardEffectID);
    this.opaque = assets.load(types.RenderLayerDescription, types.DefaultResourcesIDs.opaqueRenderLayerID);
  }

  /** A material lit by the scene's sun and sky, for the shapes. */
  litColor(hex: string): Evergine.Material {
    return this.cached(this.lit, hex, true);
  }

  /** A material that shows its colour as it is, for guides such as the grid. */
  flatColor(hex: string): Evergine.Material {
    return this.cached(this.flat, hex, false);
  }

  private cached(cache: Map<string, Evergine.Material>, hex: string, lit: boolean): Evergine.Material {
    let material = cache.get(hex);
    if (!material) {
      const standard = new this.types.StandardMaterial(this.effect, {
        baseColor: Evergine.Color.fromHex(hex),
        lightingEnabled: lit,
        iblEnabled: lit,
        roughness: 0.6,
      });
      material = standard.material;
      material.layerDescription = this.opaque;
      cache.set(hex, material);
    }
    return material;
  }
}
