using System;
using Xunit;

namespace Evergine.Playground.Tests
{
    public class FpsCounterTests
    {
        private static readonly TimeSpan HundredFps = TimeSpan.FromMilliseconds(10);
        private static readonly TimeSpan FiftyFps = TimeSpan.FromMilliseconds(20);

        [Fact]
        public void Tick_BeforeTheIntervalElapses_ReportsNothing()
        {
            var counter = new FpsCounter();

            bool reported = counter.Tick(HundredFps, out _);

            Assert.False(reported);
        }

        [Fact]
        public void Tick_AtOneHundredFramesPerSecond_ReportsOneHundred()
        {
            var counter = new FpsCounter();

            double fps = LastReport(counter, HundredFps, 50);

            Assert.Equal(100, fps, 2);
        }

        [Fact]
        public void Tick_WhenTheIntervalElapses_ReportsOnce()
        {
            var counter = new FpsCounter();
            int reports = 0;

            for (int frame = 0; frame < 50; frame++)
            {
                if (counter.Tick(HundredFps, out _))
                {
                    reports++;
                }
            }

            Assert.Equal(1, reports);
        }

        [Fact]
        public void Tick_AfterReporting_MeasuresTheNextIntervalOnItsOwn()
        {
            var counter = new FpsCounter();
            LastReport(counter, HundredFps, 50);

            double fps = LastReport(counter, FiftyFps, 25);

            Assert.Equal(50, fps, 2);
        }

        private static double LastReport(FpsCounter counter, TimeSpan frameTime, int frames)
        {
            double last = 0;

            for (int frame = 0; frame < frames; frame++)
            {
                if (counter.Tick(frameTime, out double fps))
                {
                    last = fps;
                }
            }

            return last;
        }
    }
}
