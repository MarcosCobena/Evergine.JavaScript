using System;
using System.Collections.Generic;
using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using Evergine.Framework;

namespace Evergine.JavaScript.Web
{
    /// <summary>
    /// Connects the page's JavaScript, evergine-javascript.js, to a <see cref="ScriptHost"/>.
    /// </summary>
    /// <remarks>
    /// <para>
    /// The application calls <see cref="Start(Action{Action{Scene}})"/> once; from then on the page drives the engine
    /// only through the exported methods below, which are thin doors into the host. They are called
    /// synchronously and, with no threads in a browser, always between two frames, so they can touch the scene
    /// directly.
    /// </para>
    /// <para>
    /// The script calls them several times per entity and per frame, so they go through
    /// <see cref="JSExportAttribute"/> and the callbacks through <see cref="JSImportAttribute"/>: numbers and
    /// text cross as they are. JSInvokable would turn every argument and every answer into JSON first, and
    /// System.Text.Json is slow enough in the browser's interpreter to make that the largest cost of a call.
    /// </para>
    /// </remarks>
    public static partial class JavaScriptBridge
    {
        private static ScriptHost host;

        /// <summary>
        /// Creates the host the page's script talks to, with the assemblies a script may use types from by default.
        /// </summary>
        /// <param name="requestScene">
        /// How the application is asked for a new, empty scene. It gets what to call with the scene once the scene
        /// is built and entities can be added: that is where the script runs.
        /// </param>
        /// <returns>The host.</returns>
        public static ScriptHost Start(Action<Action<Scene>> requestScene)
        {
            return Start(requestScene, ScriptHost.DefaultAssemblies);
        }

        /// <summary>
        /// Creates the host the page's script talks to.
        /// </summary>
        /// <param name="requestScene">
        /// How the application is asked for a new, empty scene. It gets what to call with the scene once the scene
        /// is built and entities can be added: that is where the script runs.
        /// </param>
        /// <param name="assemblies">The assemblies a script may use types from.</param>
        /// <returns>The host.</returns>
        public static ScriptHost Start(Action<Action<Scene>> requestScene, IEnumerable<Assembly> assemblies)
        {
            host = new ScriptHost(new WebCallbacks(), requestScene, assemblies);
            return host;
        }

        [JSExport]
        public static string Namespace(string name) => Answer(started => started.Namespace(name));

        [JSExport]
        public static string Describe(string typeName) => Answer(started => started.Describe(typeName));

        [JSExport]
        public static string Create(string typeName, string argsJson, string initJson) => Answer(started => started.Create(typeName, argsJson, initJson));

        [JSExport]
        public static string CreateScript(string baseTypeName, int scriptId) => Answer(started => started.CreateScript(baseTypeName, scriptId));

        [JSExport]
        public static string Get(int handle, string member) => Answer(started => started.Get(handle, member));

        [JSExport]
        public static string Set(int handle, string member, string valueJson) => Answer(started => started.Set(handle, member, valueJson));

        [JSExport]
        public static string SetNumber(int handle, string member, double value) => Answer(started => started.SetNumber(handle, member, value));

        [JSExport]
        public static string SetBoolean(int handle, string member, bool value) => Answer(started => started.SetBoolean(handle, member, value));

        [JSExport]
        public static string SetStruct(int handle, string member, string structType, double[] components) => Answer(started => started.SetStruct(handle, member, structType, components));

        [JSExport]
        public static string Call(int handle, string method, string argsJson) => Answer(started => started.Call(handle, method, argsJson));

        [JSExport]
        public static string GetStatic(string typeName, string member) => Answer(started => started.GetStatic(typeName, member));

        [JSExport]
        public static string SetStatic(string typeName, string member, string valueJson) => Answer(started => started.SetStatic(typeName, member, valueJson));

        [JSExport]
        public static string CallStatic(string typeName, string method, string argsJson) => Answer(started => started.CallStatic(typeName, method, argsJson));

        [JSExport]
        public static string CallOnValue(string typeName, string valueJson, string method, string argsJson) => Answer(started => started.CallOnValue(typeName, valueJson, method, argsJson));

        [JSExport]
        public static string GetOnValue(string typeName, string valueJson, string member) => Answer(started => started.GetOnValue(typeName, valueJson, member));

        [JSExport]
        public static string Subscribe(int handle, string eventName, int listenerId) => Answer(started => started.Subscribe(handle, eventName, listenerId));

        [JSExport]
        public static string Unsubscribe(int listenerId) => Answer(started => started.Unsubscribe(listenerId));

        [JSExport]
        public static string Release(int handle) => Answer(started => started.Release(handle));

        [JSExport]
        public static string Reset() => Answer(started => started.Reset());

        [JSImport("globalThis._evergine_javascript.sceneCreated")]
        private static partial void SceneCreatedInScript(string sceneJson);

        [JSImport("globalThis._evergine_javascript.scriptEvent")]
        private static partial void ScriptEventInScript(int scriptId, string eventName, double seconds);

        [JSImport("globalThis._evergine_javascript.event")]
        private static partial void EventInScript(int listenerId, string argsJson);

        private static string Answer(Func<ScriptHost, string> call)
        {
            return host == null ? ScriptHost.Failure("The engine is not ready: the application has not called JavaScriptBridge.Start yet.") : call(host);
        }

        private static void Warn(string function, Exception error)
        {
            Console.WriteLine($"WARNING: function {function}: {error.Message}");
        }

        private class WebCallbacks : IScriptCallbacks
        {
            public void SceneCreated(string sceneJson)
            {
                try
                {
                    SceneCreatedInScript(sceneJson);
                }
                catch (JSException error)
                {
                    Warn("_evergine_javascript.sceneCreated", error);
                }
            }

            public void ScriptEvent(int scriptId, string eventName, double seconds)
            {
                try
                {
                    ScriptEventInScript(scriptId, eventName, seconds);
                }
                catch (JSException error)
                {
                    Warn("_evergine_javascript.scriptEvent", error);
                }
            }

            public void Event(int listenerId, string argsJson)
            {
                try
                {
                    EventInScript(listenerId, argsJson);
                }
                catch (JSException error)
                {
                    Warn("_evergine_javascript.event", error);
                }
            }
        }
    }
}
