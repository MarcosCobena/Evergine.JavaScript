using Evergine.Common.IO;
using Evergine.Framework;
using Evergine.Framework.Services;

namespace Evergine.Playground
{
    /// <summary>
    /// The application the playground runs. It registers the usual services and no scene: the first one comes
    /// from the script.
    /// </summary>
    public class PlaygroundApplication : Application
    {
        /// <summary>
        /// Initializes a new instance of the <see cref="PlaygroundApplication"/> class.
        /// </summary>
        public PlaygroundApplication()
        {
            this.Container.Register<Settings>();
            this.Container.Register<Clock>();
            this.Container.Register<TimerFactory>();
            this.Container.Register<Random>();
            this.Container.Register<ErrorHandler>();
            this.Container.Register<ScreenContextManager>();
            this.Container.Register<GraphicsPresenter>();
            this.Container.Register<AssetsDirectory>();
            this.Container.Register<AssetsService>();
            this.Container.Register<ForegroundTaskSchedulerService>();
            this.Container.Register<WorkActionScheduler>();
        }

        /// <summary>
        /// Replaces whatever scene is showing with a new one.
        /// </summary>
        /// <param name="scene">The scene.</param>
        public void Navigate(Scene scene)
        {
            this.Container.Resolve<ScreenContextManager>().To(new ScreenContext(scene));
        }
    }
}
