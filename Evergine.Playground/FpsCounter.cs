using System;

namespace Evergine.Playground
{
    /// <summary>
    /// Measures how many frames per second the application loop runs at, reporting an average every so often.
    /// </summary>
    public class FpsCounter
    {
        private static readonly TimeSpan Interval = TimeSpan.FromSeconds(0.5);

        private TimeSpan elapsed;
        private int frames;

        /// <summary>
        /// Counts a frame.
        /// </summary>
        /// <param name="gameTime">The time the frame took.</param>
        /// <param name="fps">The average frames per second since the last report, when there is one.</param>
        /// <returns><c>true</c> when enough time has gone by to report a new value.</returns>
        public bool Tick(TimeSpan gameTime, out double fps)
        {
            this.frames++;
            this.elapsed += gameTime;

            if (this.elapsed < Interval)
            {
                fps = 0;
                return false;
            }

            fps = this.frames / this.elapsed.TotalSeconds;
            this.frames = 0;
            this.elapsed = TimeSpan.Zero;
            return true;
        }
    }
}
