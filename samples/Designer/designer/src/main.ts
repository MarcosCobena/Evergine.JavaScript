import "./styles.css";
import { startEngine, type Status } from "./engine/boot";
import { loadEngineTypes } from "./engine/types";
import { connectInput } from "./input/controller";
import { Design } from "./model/design";
import { createInspector } from "./ui/inspector";
import { createPalette } from "./ui/palette";
import { CameraRig } from "./view/camera";
import { adaptEnvironment } from "./view/environment";
import { Materials } from "./view/materials";
import { SelectionView } from "./view/selection";
import { ShapesView } from "./view/shapes";
import { addWorkplane } from "./view/workplane";

const canvas = document.getElementById("evergine-canvas") as HTMLCanvasElement;
const statusLine = document.getElementById("status")!;

const status: Status = (text, kind) => {
  statusLine.textContent = text;
  statusLine.className = `status ${kind ?? ""}`;
};

Evergine.on("error", ({ error, where }) => {
  console.error(where, error);
  status(`${where}: ${error.message}`, "bad");
});

async function main(): Promise<void> {
  const scene = await startEngine(canvas, status);
  const types = loadEngineTypes();
  const materials = new Materials(types, scene);
  const design = new Design();

  adaptEnvironment(types, scene);
  addWorkplane(types, scene, materials);
  const shapes = new ShapesView(types, scene, materials, design);
  new SelectionView(types, scene, materials, design);
  const camera = new CameraRig(types, scene);

  connectInput(canvas, design, shapes, camera);
  createPalette(document.getElementById("palette")!, design, camera);
  createInspector(document.getElementById("inspector")!, design);

  status("Ready", "good");
}

main().catch((error: Error) => status(`Failed: ${error.message}`, "bad"));
