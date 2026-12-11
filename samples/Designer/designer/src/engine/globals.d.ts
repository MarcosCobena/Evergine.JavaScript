// What the page's classic scripts put on window: Blazor's loader, the asset downloader Evergine generates
// (assets.js), Evergine's web helpers (evergine.js) and what the designer's own C# host calls back.

declare const Blazor: {
  start(): Promise<void>;
  runtime?: { Module?: { canvas?: HTMLCanvasElement } };
};

declare const DotNet: {
  invokeMethod<T = void>(assemblyName: string, methodIdentifier: string, ...args: unknown[]): T;
};

declare const assets: { url: string }[] | undefined;

interface Window {
  App?: object;
  Module?: { canvas?: HTMLCanvasElement };
  isWebGL2Supported?: () => boolean;
  areAllAssetsLoaded?: () => boolean;
  startAssetsDownloadIfNeeded?: () => void;
  _evergine_designer?: {
    ready(): void;
    frameFailed(message: string): void;
  };
}
