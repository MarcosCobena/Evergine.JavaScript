const ASSEMBLY = "Evergine.Designer.Web";

export type Status = (text: string, kind?: "good" | "bad") => void;

function sizeCanvas(canvas: HTMLCanvasElement): boolean {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.floor(canvas.clientHeight * ratio));
  if (canvas.width === width && canvas.height === height) {
    return false;
  }
  canvas.width = width;
  canvas.height = height;
  return true;
}

// assets.js is generated with URLs from the root of the site ("/Content/..."); relative to the page, the build
// also works from a subfolder.
function makeAssetUrlsRelative(): void {
  for (const asset of typeof assets === "undefined" ? [] : assets) {
    asset.url = asset.url.replace(/^\//, "");
  }
}

async function waitForAssets(): Promise<void> {
  while (window.areAllAssetsLoaded && !window.areAllAssetsLoaded()) {
    window.startAssetsDownloadIfNeeded?.();
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/**
 * Starts the .NET runtime and the engine on the canvas, and gives back the scene Evergine Studio made, ready to add
 * to. Everything after this is the bridge: Evergine.type, proxies and events.
 */
export async function startEngine(canvas: HTMLCanvasElement, status: Status): Promise<Evergine.Scene> {
  if (window.isWebGL2Supported && !window.isWebGL2Supported()) {
    throw new Error("This browser does not support WebGL 2.");
  }

  // evergine.js keeps the engine's frame callback here.
  window.App = window.App ?? {};

  status("Starting the .NET runtime…");
  await Blazor.start();
  await Evergine.connect();

  status("Loading content…");
  makeAssetUrlsRelative();
  await waitForAssets();

  sizeCanvas(canvas);
  const module = Blazor.runtime?.Module ?? window.Module;
  if (module) {
    module.canvas = canvas;
  }

  status("Starting Evergine…");
  const ready = new Promise<void>((resolve) => {
    window._evergine_designer = {
      ready: resolve,
      frameFailed: (message) => status(`A frame failed: ${message}`, "bad"),
    };
  });
  DotNet.invokeMethod(ASSEMBLY, `${ASSEMBLY}.Program:Run`, canvas.id);
  await ready;

  new ResizeObserver(() => {
    if (sizeCanvas(canvas)) {
      DotNet.invokeMethod(ASSEMBLY, `${ASSEMBLY}.Program:UpdateCanvasSize`, canvas.id);
    }
  }).observe(canvas);

  return new Promise((resolve) => Evergine.reset(resolve));
}
