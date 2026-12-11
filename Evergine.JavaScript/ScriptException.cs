using System;

namespace Evergine.JavaScript
{
    /// <summary>
    /// A mistake in a script, worded for the person who wrote the script rather than for whoever reads the engine.
    /// </summary>
    public class ScriptException : Exception
    {
        /// <summary>
        /// Initializes a new instance of the <see cref="ScriptException"/> class.
        /// </summary>
        /// <param name="message">What the script did wrong.</param>
        public ScriptException(string message)
            : base(message)
        {
        }
    }
}
