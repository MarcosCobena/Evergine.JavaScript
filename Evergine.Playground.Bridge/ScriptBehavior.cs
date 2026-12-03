using System;
using Evergine.Framework;

namespace Evergine.Playground
{
    /// <summary>
    /// The engine side of a behavior written in the script.
    /// </summary>
    /// <remarks>
    /// The engine needs a real <see cref="Behavior"/> to schedule: one that attaches to an entity, is updated in
    /// order with the others and goes away with its scene. This is that behavior, and all it does is tell the
    /// script, by number, what happened to it. The script keeps the object with the code.
    /// </remarks>
    public class ScriptBehavior : Behavior
    {
        private readonly IScriptCallbacks callbacks;

        /// <summary>
        /// Initializes a new instance of the <see cref="ScriptBehavior"/> class.
        /// </summary>
        /// <param name="callbacks">How the script is told.</param>
        /// <param name="scriptId">The number the script gave the behavior.</param>
        public ScriptBehavior(IScriptCallbacks callbacks, int scriptId)
        {
            this.callbacks = callbacks;
            this.ScriptId = scriptId;
        }

        /// <summary>
        /// Gets the number the script gave the behavior.
        /// </summary>
        public int ScriptId { get; }

        /// <inheritdoc/>
        protected override bool OnAttached()
        {
            if (!base.OnAttached())
            {
                return false;
            }

            this.callbacks.BehaviorEvent(this.ScriptId, "attached", 0);
            return true;
        }

        /// <inheritdoc/>
        protected override void OnActivated()
        {
            base.OnActivated();
            this.callbacks.BehaviorEvent(this.ScriptId, "activated", 0);
        }

        /// <inheritdoc/>
        protected override void Start()
        {
            base.Start();
            this.callbacks.BehaviorEvent(this.ScriptId, "start", 0);
        }

        /// <inheritdoc/>
        protected override void OnDeactivated()
        {
            base.OnDeactivated();
            this.callbacks.BehaviorEvent(this.ScriptId, "deactivated", 0);
        }

        /// <inheritdoc/>
        protected override void OnDetached()
        {
            base.OnDetached();
            this.callbacks.BehaviorEvent(this.ScriptId, "detached", 0);
        }

        /// <inheritdoc/>
        protected override void Update(TimeSpan gameTime)
        {
            this.callbacks.BehaviorEvent(this.ScriptId, "update", gameTime.TotalSeconds);
        }
    }
}
