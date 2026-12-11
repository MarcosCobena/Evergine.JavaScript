using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.Versioning;
using System.Text.Json.Serialization;
using Evergine.Common.Graphics;
using Evergine.Framework;
using Evergine.Framework.Graphics;
using Evergine.Framework.Services;
using Evergine.JavaScript.Web;
using Evergine.OpenGL;
using Evergine.Serialization.Converters;
using Evergine.Web;
using Microsoft.AspNetCore.Components.WebAssembly.Hosting;
using Microsoft.JSInterop;

namespace Evergine.Designer.Web
{
    /// <summary>
    /// Runs the designer in a browser, drawing with WebGL 2.
    /// </summary>
    /// <remarks>
    /// The page starts the runtime and calls <see cref="Run"/> with the canvas. From then on the page drives the
    /// engine through <see cref="JavaScriptBridge"/>, and every scene it asks for is a new <see cref="MyScene"/>, as
    /// Evergine Studio left it.
    /// </remarks>
    [SupportedOSPlatform("browser")]
    public class Program
    {
        private const string AssemblyName = "Evergine.Designer.Web";

        private static readonly Dictionary<string, WebSurface> Canvases = new Dictionary<string, WebSurface>();

        private static Evergine.Web.WebAssembly wasm;
        private static WindowsSystem windowsSystem;
        private static MyApplication application;
        private static bool frameFailureReported;

        /// <summary>
        /// Prepares the runtime. The engine does not start here: the page calls <see cref="Run"/> once the canvas
        /// and the content are ready.
        /// </summary>
        public static void Main()
        {
            Evergine.Web.WebAssembly.HostConfiguration = new WasmHost();
            wasm = Evergine.Web.WebAssembly.GetInstance();
        }

        /// <summary>
        /// Starts the engine on a canvas.
        /// </summary>
        /// <param name="canvasId">The identifier of the canvas element to draw on.</param>
        [JSInvokable(AssemblyName + ".Program:Run")]
        public static void Run(string canvasId)
        {
            Trace.Listeners.Add(new TextWriterTraceListener(Console.Out));
            Trace.AutoFlush = true;

            application = new MyApplication();
            JavaScriptBridge.Start(RequestScene);

            windowsSystem = new WebWindowsSystem();
            application.Container.RegisterInstance(windowsSystem);

            var surface = (WebSurface)windowsSystem.CreateSurface(wasm.GetElementById(canvasId));
            Canvases[canvasId] = surface;
            ConfigureGraphicsContext(application, surface, canvasId);

            Stopwatch clockTimer = Stopwatch.StartNew();

            windowsSystem.Run(
                () =>
                {
                    application.Initialize();
                    wasm.Invoke("_evergine_designer.ready");
                },
                () =>
                {
                    TimeSpan gameTime = clockTimer.Elapsed;
                    clockTimer.Restart();

                    // A browser drops whatever a frame throws, and the loop stops arming itself once one does,
                    // so a single fault reads as a page that renders nothing. Reported once, with its stack.
                    try
                    {
                        application.UpdateFrame(gameTime);
                        application.DrawFrame(gameTime);
                    }
                    catch (Exception error) when (ReportFrameFailure(error))
                    {
                    }
                });
        }

        /// <summary>
        /// Keeps the surface in step with a canvas the page resized.
        /// </summary>
        /// <param name="canvasId">The identifier of the canvas element.</param>
        [JSInvokable(AssemblyName + ".Program:UpdateCanvasSize")]
        public static void UpdateCanvasSize(string canvasId)
        {
            if (Canvases.TryGetValue(canvasId, out WebSurface surface))
            {
                surface.RefreshSize();
            }
        }

        private static void RequestScene(Action<Scene> created)
        {
            var assets = application.Container.Resolve<AssetsService>();
            var scene = assets.Load<MyScene>(EvergineContent.Scenes.MyScene_wescene, forceNewInstance: true);
            scene.Created = created;
            application.Container.Resolve<ScreenContextManager>().To(new ScreenContext(scene));
        }

        private static bool ReportFrameFailure(Exception error)
        {
            if (!frameFailureReported)
            {
                frameFailureReported = true;
                Console.WriteLine("A frame failed: " + error);
                wasm.Invoke("_evergine_designer.frameFailed", true, error.Message);
            }

            return false;
        }

        private static void ConfigureGraphicsContext(Application application, Surface surface, string canvasId)
        {
            wasm.Invoke("window._evergine_EGL", false, "webgl2", canvasId);

            GraphicsContext graphicsContext = new GLGraphicsContext(GraphicsBackend.WebGL2);
            graphicsContext.CreateDevice();

            var swapChainDescription = new SwapChainDescription()
            {
                SurfaceInfo = surface.SurfaceInfo,
                Width = surface.Width,
                Height = surface.Height,
                ColorTargetFormat = PixelFormat.R8G8B8A8_UNorm,
                ColorTargetFlags = TextureFlags.RenderTarget | TextureFlags.ShaderResource,
                DepthStencilTargetFormat = PixelFormat.D32_Float_S8X24_UInt,
                DepthStencilTargetFlags = TextureFlags.DepthStencil,
                SampleCount = TextureSampleCount.None,
                IsWindowed = true,
                RefreshRate = 60,
            };

            SwapChain swapChain = graphicsContext.CreateSwapChain(swapChainDescription);
            swapChain.VerticalSync = true;

            application.Container.Resolve<GraphicsPresenter>().AddDisplay("DefaultDisplay", new Display(surface, swapChain));
            application.Container.RegisterInstance(graphicsContext);
        }

        private class WasmHost : IWasmHostConfiguration
        {
            public void ConfigureHost(WebAssemblyHostBuilder builder)
            {
            }

            public void RegisterJsonConverters(IList<JsonConverter> converters)
            {
                converters.AddEvergineConverters();
            }
        }
    }
}
