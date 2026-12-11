using System;
using System.Linq;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using Evergine.Common.IO;
using Evergine.Framework;
using Evergine.Framework.Managers;
using Evergine.Framework.Services;
using Evergine.JavaScript.Web;

namespace Evergine.JavaScript.TestHost
{
    /// <summary>
    /// Starts the bridge the way an application does, on an application with no graphics, for the tests to drive.
    /// </summary>
    [SupportedOSPlatform("browser")]
    public partial class Program
    {
        private static HeadlessApplication application;

        /// <summary>
        /// Starts the application and the bridge. Scripts can also use the types in this assembly.
        /// </summary>
        public static void Main()
        {
            application = new HeadlessApplication();
            application.Initialize();
            JavaScriptBridge.Start(
                ready => application.Container.Resolve<ScreenContextManager>().To(new ScreenContext(new HeadlessScene(ready))),
                ScriptHost.DefaultAssemblies.Append(typeof(Program).Assembly));
        }

        /// <summary>
        /// Runs one frame, as an application's loop does: behaviors are updated, and a scene asked for is put on
        /// screen, which happens while drawing.
        /// </summary>
        /// <param name="seconds">The time the frame takes.</param>
        [JSExport]
        public static void Tick(double seconds)
        {
            TimeSpan gameTime = TimeSpan.FromSeconds(seconds);
            application.UpdateFrame(gameTime);
            application.DrawFrame(gameTime);
        }
    }

    /// <summary>
    /// The services a scene needs to run, and none for drawing.
    /// </summary>
    public class HeadlessApplication : Application
    {
        /// <summary>
        /// Initializes a new instance of the <see cref="HeadlessApplication"/> class.
        /// </summary>
        public HeadlessApplication()
        {
            this.Container.Register<Settings>();
            this.Container.Register<Clock>();
            this.Container.Register<TimerFactory>();
            this.Container.Register<Evergine.Framework.Services.Random>();
            this.Container.Register<ErrorHandler>();
            this.Container.Register<ScreenContextManager>();
            this.Container.Register<AssetsDirectory>();
            this.Container.Register<AssetsService>();
            this.Container.Register<ForegroundTaskSchedulerService>();
            this.Container.Register<WorkActionScheduler>();
        }
    }

    /// <summary>
    /// A scene with entities and behaviors only. The render manager the base class adds needs a graphics context.
    /// </summary>
    public class HeadlessScene : Scene
    {
        private readonly Action<Scene> created;

        /// <summary>
        /// Initializes a new instance of the <see cref="HeadlessScene"/> class.
        /// </summary>
        /// <param name="created">What to do once entities can be added.</param>
        public HeadlessScene(Action<Scene> created)
        {
            this.created = created;
        }

        /// <inheritdoc/>
        public override void RegisterManagers()
        {
            this.Managers.AddManager(new EntityManager());
            this.Managers.AddManager(new BehaviorManager());
        }

        /// <inheritdoc/>
        protected override void CreateScene()
        {
            this.created(this);
        }
    }
}
