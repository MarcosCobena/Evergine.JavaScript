using Evergine.Framework;

namespace Evergine.JavaScript
{
    /// <summary>
    /// The engine side of a component written in the script, as <c>class Tag extends Evergine.Framework.Component</c>.
    /// </summary>
    /// <remarks>
    /// The engine needs a real <see cref="Component"/> to attach to an entity. This is that component, and all it
    /// does is tell the script, by number, what happened to it. The script keeps the object with the code.
    /// </remarks>
    public class ScriptComponent : Component, IScriptObject
    {
        private readonly IScriptCallbacks callbacks;

        /// <summary>
        /// Initializes a new instance of the <see cref="ScriptComponent"/> class.
        /// </summary>
        /// <param name="callbacks">How the script is told.</param>
        /// <param name="scriptId">The number the script gave the component.</param>
        public ScriptComponent(IScriptCallbacks callbacks, int scriptId)
        {
            this.callbacks = callbacks;
            this.ScriptId = scriptId;
        }

        /// <inheritdoc/>
        public int ScriptId { get; }

        /// <inheritdoc/>
        protected override void OnLoaded()
        {
            base.OnLoaded();
            this.callbacks.ScriptEvent(this.ScriptId, "loaded", 0);
        }

        /// <inheritdoc/>
        protected override bool OnAttached()
        {
            if (!base.OnAttached())
            {
                return false;
            }

            this.callbacks.ScriptEvent(this.ScriptId, "attached", 0);
            return true;
        }

        /// <inheritdoc/>
        protected override void OnActivated()
        {
            base.OnActivated();
            this.callbacks.ScriptEvent(this.ScriptId, "activated", 0);
        }

        /// <inheritdoc/>
        protected override void Start()
        {
            base.Start();
            this.callbacks.ScriptEvent(this.ScriptId, "start", 0);
        }

        /// <inheritdoc/>
        protected override void OnDeactivated()
        {
            base.OnDeactivated();
            this.callbacks.ScriptEvent(this.ScriptId, "deactivated", 0);
        }

        /// <inheritdoc/>
        protected override void OnDetached()
        {
            base.OnDetached();
            this.callbacks.ScriptEvent(this.ScriptId, "detached", 0);
        }

        /// <inheritdoc/>
        protected override void OnDestroy()
        {
            base.OnDestroy();
            this.callbacks.ScriptEvent(this.ScriptId, "destroy", 0);
        }
    }
}
