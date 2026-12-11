// The engine types the designer uses, typed. Evergine.type finds any public type of the engine by name; the
// declarations in evergine-javascript.d.ts cover the common ones, and here are the few they leave out.

export interface TorusMesh extends Evergine.Component { diameter: number; thickness: number; tessellation: number; }
export interface CapsuleMesh extends Evergine.Component { height: number; radius: number; tessellation: number; }
export interface PyramidMesh extends Evergine.Component { size: number; }

export interface StandardMaterialOptions {
  baseColor: Evergine.Color;
  lightingEnabled: boolean;
  iblEnabled: boolean;
  roughness?: number;
  metallic?: number;
}

export interface EngineTypes {
  Entity: Evergine.EngineType<Evergine.Entity>;
  Transform3D: Evergine.EngineType<Evergine.Transform3D>;
  Camera3D: Evergine.EngineType<Evergine.Camera3D>;
  FreeCamera3D: Evergine.EngineType<Evergine.FreeCamera3D>;
  MeshRenderer: Evergine.EngineType<Evergine.MeshRenderer>;
  MaterialComponent: Evergine.EngineType<Evergine.MaterialComponent>;
  CubeMesh: Evergine.EngineType<Evergine.CubeMesh>;
  SphereMesh: Evergine.EngineType<Evergine.SphereMesh>;
  CylinderMesh: Evergine.EngineType<Evergine.CylinderMesh>;
  ConeMesh: Evergine.EngineType<Evergine.ConeMesh>;
  TorusMesh: Evergine.EngineType<TorusMesh>;
  PyramidMesh: Evergine.EngineType<PyramidMesh>;
  CapsuleMesh: Evergine.EngineType<CapsuleMesh>;
  StandardMaterial: new (effect: Evergine.Effect, init: StandardMaterialOptions) => Evergine.StandardMaterial;
  Effect: Evergine.EngineType<Evergine.Effect>;
  RenderLayerDescription: Evergine.EngineType<Evergine.RenderLayerDescription>;
  DefaultResourcesIDs: { standardEffectID: string; opaqueRenderLayerID: string };
}

/** Call once the engine has started: Evergine.type asks the engine for each type's members. */
export const loadEngineTypes = (): EngineTypes => ({
  Entity: Evergine.type("Entity"),
  Transform3D: Evergine.type("Transform3D"),
  Camera3D: Evergine.type("Camera3D"),
  FreeCamera3D: Evergine.type("FreeCamera3D"),
  MeshRenderer: Evergine.type("MeshRenderer"),
  MaterialComponent: Evergine.type("MaterialComponent"),
  CubeMesh: Evergine.type("CubeMesh"),
  SphereMesh: Evergine.type("SphereMesh"),
  CylinderMesh: Evergine.type("CylinderMesh"),
  ConeMesh: Evergine.type("ConeMesh"),
  TorusMesh: Evergine.type("TorusMesh"),
  PyramidMesh: Evergine.type("PyramidMesh"),
  CapsuleMesh: Evergine.type("CapsuleMesh"),
  StandardMaterial: Evergine.type("StandardMaterial") as unknown as EngineTypes["StandardMaterial"],
  Effect: Evergine.type("Effect"),
  RenderLayerDescription: Evergine.type("RenderLayerDescription"),
  DefaultResourcesIDs: Evergine.type("DefaultResourcesIDs") as unknown as EngineTypes["DefaultResourcesIDs"],
});
