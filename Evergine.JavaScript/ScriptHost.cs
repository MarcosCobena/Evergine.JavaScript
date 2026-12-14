using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Evergine.Common.Graphics;
using Evergine.Components.Graphics3D;
using Evergine.Framework;
using Evergine.Mathematics;

namespace Evergine.JavaScript
{
    /// <summary>
    /// Everything a script can ask of the engine.
    /// </summary>
    /// <remarks>
    /// <para>
    /// There is no wrapper per engine type. A handful of operations (create, get, set, call, and their static
    /// forms) reach the whole public API by reflection, so a script can use any component, including one added
    /// to the engine tomorrow, with nothing written here for it.
    /// </para>
    /// <para>
    /// Every operation takes and returns text. The answer is always <c>{ "ok": true, "value": ... }</c> or
    /// <c>{ "ok": false, "error": "..." }</c>: a mistake in a script is reported to the script, never thrown
    /// across the boundary, where a browser would swallow it.
    /// </para>
    /// <para>
    /// Events go the other way. A script subscribes with a number of its own, and every time the event is raised
    /// its arguments come back with that number through <see cref="IScriptCallbacks.Event"/>.
    /// </para>
    /// </remarks>
    public class ScriptHost
    {
        private const string Done = "{\"ok\":true,\"value\":null}";

        private static readonly MethodInfo RaiseMethod = typeof(ScriptHost).GetMethod(nameof(Raise), BindingFlags.NonPublic | BindingFlags.Instance);

        // What a class written in the script extends, and the engine object behind each of its instances.
        private static readonly Dictionary<Type, Func<IScriptCallbacks, int, object>> ScriptCounterparts = new Dictionary<Type, Func<IScriptCallbacks, int, object>>
        {
            [typeof(Component)] = (callbacks, scriptId) => new ScriptComponent(callbacks, scriptId),
            [typeof(Behavior)] = (callbacks, scriptId) => new ScriptBehavior(callbacks, scriptId),
        };

        private readonly HandleRegistry registry = new HandleRegistry();
        private readonly ScriptTypeResolver types;
        private readonly ValueMarshaller marshaller;
        private readonly MemberInvoker invoker;
        private readonly IScriptCallbacks callbacks;
        private readonly Action<Action<Scene>> requestScene;
        private readonly Dictionary<int, Subscription> subscriptions = new Dictionary<int, Subscription>();

        private int resetGeneration;

        /// <summary>
        /// Initializes a new instance of the <see cref="ScriptHost"/> class.
        /// </summary>
        /// <param name="callbacks">How the engine calls the script.</param>
        /// <param name="requestScene">
        /// How the application is asked for a new, empty scene. It gets what to call with the scene once the scene
        /// is built and entities can be added: that is where the script runs.
        /// </param>
        public ScriptHost(IScriptCallbacks callbacks, Action<Action<Scene>> requestScene)
            : this(callbacks, requestScene, DefaultAssemblies)
        {
        }

        /// <summary>
        /// Initializes a new instance of the <see cref="ScriptHost"/> class.
        /// </summary>
        /// <param name="callbacks">How the engine calls the script.</param>
        /// <param name="requestScene">
        /// How the application is asked for a new, empty scene. It gets what to call with the scene once the scene
        /// is built and entities can be added: that is where the script runs.
        /// </param>
        /// <param name="assemblies">The assemblies a script may use types from.</param>
        public ScriptHost(IScriptCallbacks callbacks, Action<Action<Scene>> requestScene, IEnumerable<Assembly> assemblies)
        {
            this.callbacks = callbacks;
            this.requestScene = requestScene;
            this.types = new ScriptTypeResolver(assemblies);
            this.marshaller = new ValueMarshaller(this.registry, this.types);
            this.invoker = new MemberInvoker(this.marshaller);
        }

        /// <summary>
        /// Gets the assemblies a script may use types from by default.
        /// </summary>
        public static IEnumerable<Assembly> DefaultAssemblies => new[]
        {
            typeof(Entity).Assembly,
            typeof(Spinner).Assembly,
            typeof(Color).Assembly,
            typeof(Vector3).Assembly,
            typeof(ScriptBehavior).Assembly,
        };

        /// <summary>
        /// Gets how many engine objects the script can currently refer to.
        /// </summary>
        public int HandleCount => this.registry.Count;

        /// <summary>
        /// Gives the answer of a call that failed, which the script throws as an <c>EvergineError</c>.
        /// </summary>
        /// <param name="message">What went wrong, worded for the person who wrote the script.</param>
        /// <returns>The answer.</returns>
        public static string Failure(string message)
        {
            return new JsonObject { ["ok"] = false, ["error"] = message }.ToJsonString();
        }

        /// <summary>
        /// Lists what a namespace holds directly, as <c>{ "namespaces": [...], "types": [...] }</c>, by short names.
        /// </summary>
        /// <param name="name">The full name of the namespace, or the empty text for the root.</param>
        /// <returns>The answer.</returns>
        public string Namespace(string name)
        {
            return Respond(() =>
            {
                (IReadOnlyCollection<string> namespaces, IReadOnlyCollection<string> types) = this.types.GetNamespace(name);
                return new JsonObject
                {
                    ["namespaces"] = new JsonArray(namespaces.Select(child => (JsonNode)child).ToArray()),
                    ["types"] = new JsonArray(types.Select(type => (JsonNode)type).ToArray()),
                };
            });
        }

        /// <summary>
        /// Describes a type.
        /// </summary>
        /// <param name="typeName">A full type name.</param>
        /// <returns>The answer.</returns>
        public string Describe(string typeName)
        {
            return Respond(() => this.invoker.Describe(this.types.Resolve(typeName)));
        }

        /// <summary>
        /// Creates an object, as <c>new T(args) { init }</c> would.
        /// </summary>
        /// <param name="typeName">A full type name.</param>
        /// <param name="argsJson">The constructor arguments, as a JSON array.</param>
        /// <param name="initJson">The members to set afterwards, as a JSON object, or nothing.</param>
        /// <returns>The answer.</returns>
        public string Create(string typeName, string argsJson, string initJson)
        {
            return Respond(() =>
            {
                Type type = this.types.Resolve(typeName);
                object instance = this.invoker.Construct(type, ParseArray(argsJson));

                foreach (KeyValuePair<string, JsonElement> member in ParseObject(initJson))
                {
                    this.invoker.SetValue(type, instance, member.Key, member.Value);
                }

                return this.marshaller.ToJson(instance);
            });
        }

        /// <summary>
        /// Creates the engine side of an object of a class written in the script, which extends an engine type.
        /// </summary>
        /// <param name="baseTypeName">The full name of the engine type the class extends: Component or Behavior.</param>
        /// <param name="scriptId">The number the script gave the object.</param>
        /// <returns>The answer.</returns>
        public string CreateScript(string baseTypeName, int scriptId)
        {
            return Respond(() =>
            {
                Type baseType = this.types.Resolve(baseTypeName);

                if (!ScriptCounterparts.TryGetValue(baseType, out Func<IScriptCallbacks, int, object> create))
                {
                    string extensible = string.Join(" and ", ScriptCounterparts.Keys.Select(type => type.Name));
                    throw new ScriptException($"{baseType.Name} cannot be extended from a script; only {extensible} can.");
                }

                return this.marshaller.ToJson(create(this.callbacks, scriptId));
            });
        }

        /// <summary>
        /// Reads a member of an object.
        /// </summary>
        /// <param name="handle">The object.</param>
        /// <param name="member">The member.</param>
        /// <returns>The answer.</returns>
        public string Get(int handle, string member)
        {
            return Respond(() =>
            {
                object target = this.registry.Get(handle);
                return this.marshaller.ToJson(this.invoker.GetValue(target.GetType(), target, member));
            });
        }

        /// <summary>
        /// Writes a member of an object.
        /// </summary>
        /// <param name="handle">The object.</param>
        /// <param name="member">The member.</param>
        /// <param name="valueJson">The value, as JSON.</param>
        /// <returns>The answer.</returns>
        public string Set(int handle, string member, string valueJson)
        {
            return Respond(() =>
            {
                object target = this.registry.Get(handle);
                this.invoker.SetValue(target.GetType(), target, member, ParseValue(valueJson));
                return null;
            });
        }

        /// <summary>
        /// Writes a number to a member of an object. The same as <see cref="Set"/>, without the JSON.
        /// </summary>
        /// <param name="handle">The object.</param>
        /// <param name="member">The member.</param>
        /// <param name="value">The value.</param>
        /// <returns>The answer.</returns>
        public string SetNumber(int handle, string member, double value)
        {
            return this.SetMember(handle, member, (type, info) => this.marshaller.ConvertNumber(value, type, info));
        }

        /// <summary>
        /// Writes a boolean to a member of an object. The same as <see cref="Set"/>, without the JSON.
        /// </summary>
        /// <param name="handle">The object.</param>
        /// <param name="member">The member.</param>
        /// <param name="value">The value.</param>
        /// <returns>The answer.</returns>
        public string SetBoolean(int handle, string member, bool value)
        {
            return this.SetMember(handle, member, (type, info) => this.marshaller.ConvertBoolean(value, type, info));
        }

        /// <summary>
        /// Writes a struct made only of numbers, such as a Vector3 or a Color, to a member of an object. The same
        /// as <see cref="Set"/>, without the JSON: these are what a behavior writes every frame.
        /// </summary>
        /// <param name="handle">The object.</param>
        /// <param name="member">The member.</param>
        /// <param name="structType">The full name of the struct.</param>
        /// <param name="components">Its fields, in the order <see cref="Describe"/> lists them.</param>
        /// <returns>The answer.</returns>
        public string SetStruct(int handle, string member, string structType, double[] components)
        {
            return this.SetMember(handle, member, (type, info) => this.marshaller.ConvertStruct(structType, components, type, info));
        }

        /// <summary>
        /// Calls a method of an object.
        /// </summary>
        /// <param name="handle">The object.</param>
        /// <param name="method">The method.</param>
        /// <param name="argsJson">The arguments, as a JSON array.</param>
        /// <returns>The answer.</returns>
        public string Call(int handle, string method, string argsJson)
        {
            return Respond(() =>
            {
                object target = this.registry.Get(handle);
                return this.marshaller.ToJson(this.invoker.Invoke(target.GetType(), target, method, ParseArray(argsJson)));
            });
        }

        /// <summary>
        /// Reads a static member of a type.
        /// </summary>
        /// <param name="typeName">A full type name.</param>
        /// <param name="member">The member.</param>
        /// <returns>The answer.</returns>
        public string GetStatic(string typeName, string member)
        {
            return Respond(() => this.marshaller.ToJson(this.invoker.GetValue(this.types.Resolve(typeName), null, member)));
        }

        /// <summary>
        /// Writes a static member of a type.
        /// </summary>
        /// <param name="typeName">A full type name.</param>
        /// <param name="member">The member.</param>
        /// <param name="valueJson">The value, as JSON.</param>
        /// <returns>The answer.</returns>
        public string SetStatic(string typeName, string member, string valueJson)
        {
            return Respond(() =>
            {
                this.invoker.SetValue(this.types.Resolve(typeName), null, member, ParseValue(valueJson));
                return null;
            });
        }

        /// <summary>
        /// Calls a static method of a type.
        /// </summary>
        /// <param name="typeName">A full type name.</param>
        /// <param name="method">The method.</param>
        /// <param name="argsJson">The arguments, as a JSON array.</param>
        /// <returns>The answer.</returns>
        public string CallStatic(string typeName, string method, string argsJson)
        {
            return Respond(() => this.marshaller.ToJson(this.invoker.Invoke(this.types.Resolve(typeName), null, method, ParseArray(argsJson))));
        }

        /// <summary>
        /// Calls a method of a struct the script holds, as it would run on a C# variable: the answer is
        /// <c>{ "result": ..., "self": ... }</c>, the struct as the method left it.
        /// </summary>
        /// <param name="typeName">A full type name.</param>
        /// <param name="valueJson">The struct, as JSON.</param>
        /// <param name="method">The method.</param>
        /// <param name="argsJson">The arguments, as a JSON array.</param>
        /// <returns>The answer.</returns>
        public string CallOnValue(string typeName, string valueJson, string method, string argsJson)
        {
            return Respond(() =>
            {
                Type type = this.types.Resolve(typeName);
                object value = this.marshaller.Convert(ParseValue(valueJson), type, type.Name);
                object result = this.invoker.Invoke(type, value, method, ParseArray(argsJson));
                return new JsonObject { ["result"] = this.marshaller.ToJson(result), ["self"] = this.marshaller.ToJson(value) };
            });
        }

        /// <summary>
        /// Reads a property of a struct the script holds.
        /// </summary>
        /// <param name="typeName">A full type name.</param>
        /// <param name="valueJson">The struct, as JSON.</param>
        /// <param name="member">The property.</param>
        /// <returns>The answer.</returns>
        public string GetOnValue(string typeName, string valueJson, string member)
        {
            return Respond(() =>
            {
                Type type = this.types.Resolve(typeName);
                object value = this.marshaller.Convert(ParseValue(valueJson), type, type.Name);
                return this.marshaller.ToJson(this.invoker.GetValue(type, value, member));
            });
        }

        /// <summary>
        /// Starts passing an event of an object on to the script, as <c>+=</c> would in C#.
        /// </summary>
        /// <param name="handle">The object.</param>
        /// <param name="eventName">The event.</param>
        /// <param name="listenerId">The number the script gave the listener, which comes back with every call.</param>
        /// <returns>The answer.</returns>
        public string Subscribe(int handle, string eventName, int listenerId)
        {
            return Respond(() =>
            {
                if (this.subscriptions.ContainsKey(listenerId))
                {
                    throw new ScriptException($"Listener {listenerId} is already subscribed.");
                }

                object target = this.registry.Get(handle);
                EventInfo info = this.invoker.FindEvent(target.GetType(), false, eventName);
                Delegate relay = this.CreateRelay(info, listenerId);
                info.AddEventHandler(target, relay);
                this.subscriptions[listenerId] = new Subscription(info, target, relay);
                return null;
            });
        }

        /// <summary>
        /// Stops passing an event on to the script, as <c>-=</c> would in C#.
        /// </summary>
        /// <param name="listenerId">The number the script gave the listener when it subscribed.</param>
        /// <returns>The answer.</returns>
        public string Unsubscribe(int listenerId)
        {
            return Respond(() =>
            {
                if (this.subscriptions.Remove(listenerId, out Subscription subscription))
                {
                    subscription.Remove();
                }

                return null;
            });
        }

        /// <summary>
        /// Forgets a handle the script no longer needs.
        /// </summary>
        /// <param name="handle">The handle.</param>
        /// <returns>The answer.</returns>
        public string Release(int handle)
        {
            return Respond(() =>
            {
                this.registry.Release(handle);
                return null;
            });
        }

        /// <summary>
        /// Throws away everything the previous run of the script made and asks the application for a new, empty
        /// scene. The script runs again when that scene is built, through <see cref="IScriptCallbacks.SceneCreated"/>.
        /// </summary>
        /// <remarks>
        /// Only the scene of the latest reset reaches the script: one asked for by a reset that another has since
        /// superseded is ignored when it arrives, whether or not the application cancelled it.
        /// </remarks>
        /// <returns>The answer.</returns>
        public string Reset()
        {
            return Respond(() =>
            {
                foreach (Subscription subscription in this.subscriptions.Values)
                {
                    subscription.Remove();
                }

                this.subscriptions.Clear();
                this.registry.Clear();
                int generation = ++this.resetGeneration;
                this.requestScene(scene =>
                {
                    if (generation == this.resetGeneration)
                    {
                        this.callbacks.SceneCreated(this.marshaller.ToJson(scene).ToJsonString());
                    }
                });
                return null;
            });
        }

        // Builds a handler of the exact delegate type the event declares, whatever its parameters, that hands them
        // all to Raise as an array.
        private Delegate CreateRelay(EventInfo info, int listenerId)
        {
            MethodInfo signature = info.EventHandlerType.GetMethod("Invoke");

            if (signature.ReturnType != typeof(void) || signature.GetParameters().Any(parameter => parameter.ParameterType.IsByRef))
            {
                throw new ScriptException($"{info.DeclaringType?.Name}.{info.Name} cannot be listened to from a script: its handler returns a value or takes a parameter by reference.");
            }

            ParameterExpression[] parameters = signature.GetParameters()
                .Select(parameter => Expression.Parameter(parameter.ParameterType, parameter.Name))
                .ToArray();
            Expression arguments = Expression.NewArrayInit(typeof(object), parameters.Select(parameter => Expression.Convert(parameter, typeof(object))));
            Expression call = Expression.Call(Expression.Constant(this), RaiseMethod, Expression.Constant(listenerId), arguments);
            return Expression.Lambda(info.EventHandlerType, call, parameters).Compile();
        }

        private void Raise(int listenerId, object[] arguments)
        {
            var json = new JsonArray(arguments.Select(this.marshaller.ToJson).ToArray());
            this.callbacks.Event(listenerId, json.ToJsonString());
        }

        private string SetMember(int handle, string member, Func<Type, MemberInfo, object> convert)
        {
            return Respond(() =>
            {
                object target = this.registry.Get(handle);
                this.invoker.SetValue(target.GetType(), target, member, convert);
                return null;
            });
        }

        private static string Respond(Func<JsonNode> operation)
        {
            JsonNode value;

            try
            {
                value = operation();
            }
            catch (Exception error)
            {
                return Failure(error is ScriptException ? error.Message : $"{error.GetType().Name}: {error.Message}");
            }

            return value == null ? Done : new JsonObject { ["ok"] = true, ["value"] = value }.ToJsonString();
        }

        private static JsonElement ParseValue(string json)
        {
            using JsonDocument document = JsonDocument.Parse(string.IsNullOrEmpty(json) ? "null" : json);
            return document.RootElement.Clone();
        }

        private static IReadOnlyList<JsonElement> ParseArray(string json)
        {
            JsonElement root = ParseValue(json);

            if (root.ValueKind == JsonValueKind.Null)
            {
                return Array.Empty<JsonElement>();
            }

            if (root.ValueKind != JsonValueKind.Array)
            {
                throw new ScriptException("The arguments have to be an array.");
            }

            return root.EnumerateArray().ToList();
        }

        private static IEnumerable<KeyValuePair<string, JsonElement>> ParseObject(string json)
        {
            JsonElement root = ParseValue(json);

            if (root.ValueKind == JsonValueKind.Null)
            {
                return Enumerable.Empty<KeyValuePair<string, JsonElement>>();
            }

            if (root.ValueKind != JsonValueKind.Object)
            {
                throw new ScriptException("An initializer has to be an object.");
            }

            return root.EnumerateObject().Select(property => new KeyValuePair<string, JsonElement>(property.Name, property.Value)).ToList();
        }

        private class Subscription
        {
            private readonly EventInfo info;
            private readonly object target;
            private readonly Delegate relay;

            public Subscription(EventInfo info, object target, Delegate relay)
            {
                this.info = info;
                this.target = target;
                this.relay = relay;
            }

            public void Remove()
            {
                this.info.RemoveEventHandler(this.target, this.relay);
            }
        }
    }
}
