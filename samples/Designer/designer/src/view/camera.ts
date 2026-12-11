import type { EngineTypes } from "../engine/types";
import { poseOf, type Orbit } from "../input/orbit";
import type { Pose } from "../math/ray";
import { vec3 } from "../math/vector";
import { toVector3 } from "./convert";

/**
 * Drives the camera Evergine Studio put in the scene. Its FreeCamera3D, which flies with the keyboard, gives way to
 * an orbit around the work plane.
 */
export class CameraRig {
  readonly fieldOfView: number;
  private readonly transform: Evergine.Transform3D;
  private current: Orbit = { target: vec3(0, 0, 0), yaw: 0.6, pitch: 0.6, distance: 22 };

  constructor(types: EngineTypes, scene: Evergine.Scene) {
    const camera = scene.managers.entityManager.find("Camera");
    camera.findComponent(types.FreeCamera3D).isEnabled = false;
    this.transform = camera.findComponent(types.Transform3D);
    this.fieldOfView = camera.findComponent(types.Camera3D).fieldOfView;
    this.orbit = this.current;
  }

  get orbit(): Orbit {
    return this.current;
  }

  set orbit(value: Orbit) {
    this.current = value;
    const pose = poseOf(value);
    this.transform.localPosition = toVector3(pose.eye);
    this.transform.lookAt(toVector3(pose.target), Evergine.Vector3.up);
  }

  get pose(): Pose {
    return poseOf(this.current);
  }
}
