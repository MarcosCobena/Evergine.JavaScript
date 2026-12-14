namespace Evergine.JavaScript
{
    /// <summary>
    /// The only ways the engine calls the script.
    /// </summary>
    public interface IScriptCallbacks
    {
        /// <summary>
        /// The scene a reset asked for is being built: this is where the script runs, the same place a C# scene
        /// runs its CreateScene.
        /// </summary>
        /// <param name="sceneJson">The scene, as the script receives any engine object.</param>
        void SceneCreated(string sceneJson);

        /// <summary>
        /// Something happened to a component or a behavior written in the script.
        /// </summary>
        /// <param name="scriptId">The number the script gave it.</param>
        /// <param name="eventName">
        /// One of loaded, attached, activated, start, update (only for a behavior), deactivated, detached or destroy.
        /// </param>
        /// <param name="seconds">For update, the time since the previous frame; otherwise zero.</param>
        void ScriptEvent(int scriptId, string eventName, double seconds);

        /// <summary>
        /// An engine event the script subscribed to was raised.
        /// </summary>
        /// <param name="listenerId">The number the script gave the listener when it subscribed.</param>
        /// <param name="argsJson">The arguments of the event, sender included, as a JSON array.</param>
        void Event(int listenerId, string argsJson);
    }
}
