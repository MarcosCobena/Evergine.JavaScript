using System.Diagnostics;
using Evergine.Common.Graphics;
using Evergine.DirectX12;
using Evergine.Forms;
using Evergine.Framework;
using Evergine.Framework.Graphics;
using Evergine.Framework.Services;

namespace Evergine.Playground.Windows
{
    /// <summary>
    /// Runs the playground application on the desktop, drawing with DirectX 12.
    /// </summary>
    public class Program
    {
        private const uint Width = 1280;
        private const uint Height = 720;

        /// <summary>
        /// Starts the application in a window.
        /// </summary>
        public static void Main()
        {
            var application = new PlaygroundApplication();

            WindowsSystem windowsSystem = new FormsWindowsSystem();
            application.Container.RegisterInstance(windowsSystem);
            var window = windowsSystem.CreateWindow("Evergine Playground", Width, Height);

            ConfigureGraphicsContext(application, window);

            Stopwatch clockTimer = Stopwatch.StartNew();
            var fpsCounter = new FpsCounter();
            windowsSystem.Run(
                () =>
                {
                    application.Initialize();
                },
                () =>
                {
                    var gameTime = clockTimer.Elapsed;
                    clockTimer.Restart();

                    application.UpdateFrame(gameTime);
                    application.DrawFrame(gameTime);

                    if (fpsCounter.Tick(gameTime, out double fps))
                    {
                        window.Title = $"Evergine Playground - {fps:0} FPS";
                    }
                });

            application.Dispose();
        }

        private static void ConfigureGraphicsContext(Application application, Window window)
        {
            GraphicsContext graphicsContext = new DX12GraphicsContext();
            graphicsContext.CreateDevice();

            var swapChainDescription = new SwapChainDescription()
            {
                SurfaceInfo = window.SurfaceInfo,
                Width = window.Width,
                Height = window.Height,
                ColorTargetFormat = PixelFormat.R8G8B8A8_UNorm_SRgb,
                ColorTargetFlags = TextureFlags.RenderTarget | TextureFlags.ShaderResource,
                DepthStencilTargetFormat = PixelFormat.D32_Float_S8X24_UInt,
                DepthStencilTargetFlags = TextureFlags.DepthStencil,
                SampleCount = TextureSampleCount.None,
                IsWindowed = true,
                RefreshRate = 60,
            };

            var swapChain = graphicsContext.CreateSwapChain(swapChainDescription);
            swapChain.VerticalSync = true;

            application.Container.Resolve<GraphicsPresenter>().AddDisplay("DefaultDisplay", new Display(window, swapChain));
            application.Container.RegisterInstance(graphicsContext);
        }
    }
}
