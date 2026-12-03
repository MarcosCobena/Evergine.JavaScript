using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text.Json.Serialization;
using Evergine.Common.Graphics;
using Evergine.Framework;
using Evergine.Framework.Graphics;
using Evergine.Framework.Services;
using Evergine.OpenGL;
using Evergine.Web;
using Microsoft.AspNetCore.Components.WebAssembly.Hosting;
using Microsoft.JSInterop;

namespace Evergine.Playground.Web
{
    /// <summary>
    /// Runs the playground in a browser, drawing with WebGL 2.
    /// </summary>
    /// <remarks>
    /// The page starts the runtime and calls <see cref="Run"/> with the canvas. From then on the page drives the
    /// engine only through the <c>Playground:*</c> methods below, which are thin doors into <see cref="ScriptHost"/>.
    /// They are called synchronously and, with no threads in a browser, always between two frames, so they can
    /// touch the scene directly.
    /// </remarks>
    public class Program
    {
        private const string AssemblyName = "Evergine.Playground.Web";

        private static readonly Dictionary<string, WebSurface> Canvases = new Dictionary<string, WebSurface>();

        private static Evergine.Web.WebAssembly wasm;
        private static WindowsSystem windowsSystem;
        private static PlaygroundApplication application;
        private static ScriptHost host;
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

            application = new PlaygroundApplication();
            host = new ScriptHost(new WebCallbacks(), application.Navigate);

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
                    wasm.Invoke("_evergine_playground.ready");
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

        [JSInvokable("Playground:Describe")]
        public static string Describe(string typeName) => host.Describe(typeName);

        [JSInvokable("Playground:Create")]
        public static string Create(string typeName, string argsJson, string initJson) => host.Create(typeName, argsJson, initJson);

        [JSInvokable("Playground:CreateBehavior")]
        public static string CreateBehavior(int scriptId) => host.CreateBehavior(scriptId);

        [JSInvokable("Playground:Get")]
        public static string Get(int handle, string member) => host.Get(handle, member);

        [JSInvokable("Playground:Set")]
        public static string Set(int handle, string member, string valueJson) => host.Set(handle, member, valueJson);

        [JSInvokable("Playground:Call")]
        public static string Call(int handle, string method, string argsJson) => host.Call(handle, method, argsJson);

        [JSInvokable("Playground:GetStatic")]
        public static string GetStatic(string typeName, string member) => host.GetStatic(typeName, member);

        [JSInvokable("Playground:SetStatic")]
        public static string SetStatic(string typeName, string member, string valueJson) => host.SetStatic(typeName, member, valueJson);

        [JSInvokable("Playground:CallStatic")]
        public static string CallStatic(string typeName, string method, string argsJson) => host.CallStatic(typeName, method, argsJson);

        [JSInvokable("Playground:Release")]
        public static string Release(int handle) => host.Release(handle);

        [JSInvokable("Playground:Reset")]
        public static string Reset() => host.Reset();

        private static bool ReportFrameFailure(Exception error)
        {
            if (!frameFailureReported)
            {
                frameFailureReported = true;
                Console.WriteLine("A frame failed: " + error);
                wasm.Invoke("_evergine_playground.frameFailed", true, error.Message);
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

        private class WebCallbacks : IScriptCallbacks
        {
            public void SceneCreated(string sceneJson)
            {
                wasm.Invoke("_evergine_playground.sceneCreated", true, sceneJson);
            }

            public void BehaviorEvent(int scriptId, string eventName, double seconds)
            {
                wasm.Invoke("_evergine_playground.behaviorEvent", true, scriptId, eventName, seconds);
            }
        }

        private class WasmHost : IWasmHostConfiguration
        {
            public void ConfigureHost(WebAssemblyHostBuilder builder)
            {
            }

            public void RegisterJsonConverters(IList<JsonConverter> converters)
            {
            }
        }
    }
}
