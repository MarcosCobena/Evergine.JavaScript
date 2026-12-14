using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Evergine.Framework;

namespace Evergine.JavaScript
{
    /// <summary>
    /// Reads, writes and calls members of engine types by the names a script uses.
    /// </summary>
    /// <remarks>
    /// <para>
    /// Names are matched without regard to case, so <c>addComponent</c> finds <c>AddComponent</c>.
    /// </para>
    /// <para>
    /// A script has no static types, so the overload is chosen the way a person reading the call would choose
    /// it: by how many arguments there are and how well each one fits, using <see cref="ValueMarshaller.TryConvert"/>
    /// to judge the fit. A generic method takes its type arguments from the front of the argument list, so
    /// <c>findComponent(Transform3D)</c> can bind to <c>FindComponent&lt;Transform3D&gt;()</c> as well as to
    /// <c>FindComponent(typeof(Transform3D))</c>. When both fit equally, the one that is not generic wins, and then
    /// the one that takes its arguments by value, as <c>Color.Lerp(Color, Color, float)</c> does next to the overload
    /// that takes them by reference.
    /// </para>
    /// <para>
    /// An <c>out</c> parameter takes no argument from the script: its value comes back with the result, through
    /// <see cref="OutArguments"/>. An <c>in</c> or <c>ref</c> parameter takes one, as any other parameter does.
    /// </para>
    /// </remarks>
    public class MemberInvoker
    {
        private const BindingFlags InstanceMembers = BindingFlags.Public | BindingFlags.Instance | BindingFlags.FlattenHierarchy;
        private const BindingFlags StaticMembers = BindingFlags.Public | BindingFlags.Static | BindingFlags.FlattenHierarchy;

        private readonly ValueMarshaller marshaller;
        private readonly Dictionary<(Type Type, bool IsStatic), Dictionary<string, MemberInfo>> dataMembers = new Dictionary<(Type Type, bool IsStatic), Dictionary<string, MemberInfo>>();
        private readonly Dictionary<(Type Type, bool IsStatic), Dictionary<string, List<MethodInfo>>> methods = new Dictionary<(Type Type, bool IsStatic), Dictionary<string, List<MethodInfo>>>();
        private readonly Dictionary<Type, ConstructorInfo[]> constructors = new Dictionary<Type, ConstructorInfo[]>();
        private readonly Dictionary<(Type Type, bool IsStatic), Dictionary<string, EventInfo>> events = new Dictionary<(Type Type, bool IsStatic), Dictionary<string, EventInfo>>();

        /// <summary>
        /// Initializes a new instance of the <see cref="MemberInvoker"/> class.
        /// </summary>
        /// <param name="marshaller">How arguments are read.</param>
        public MemberInvoker(ValueMarshaller marshaller)
        {
            this.marshaller = marshaller;
        }

        /// <summary>
        /// Lists what a script can do with a type, so it can tell a property from a method without asking every time.
        /// A struct also lists its fields, which the script holds as they are rather than asking for them.
        /// </summary>
        /// <param name="type">The type.</param>
        /// <returns>Its description.</returns>
        public JsonObject Describe(Type type)
        {
            var description = new JsonObject
            {
                ["name"] = type.FullName,
                ["shortName"] = type.Name,
                ["baseType"] = this.marshaller.NameableBaseOf(type)?.FullName,
                ["isValueType"] = type.IsValueType,
                ["isEnum"] = type.IsEnum,
                ["isAbstract"] = type.IsAbstract,
                ["isComponent"] = typeof(Component).IsAssignableFrom(type),
                ["members"] = DescribeMembers(type, InstanceMembers),
                ["statics"] = DescribeMembers(type, StaticMembers),
            };

            if (type.IsValueType && !type.IsPrimitive && !type.IsEnum)
            {
                description["fields"] = new JsonArray(ValueMarshaller.GetStructFieldNames(type).Select(name => (JsonNode)name).ToArray());
                description["numeric"] = ValueMarshaller.IsNumericStruct(type);
            }

            return description;
        }

        /// <summary>
        /// Reads a property or a field.
        /// </summary>
        /// <param name="type">The type that declares it.</param>
        /// <param name="target">The instance, or null for a static member.</param>
        /// <param name="name">Its name.</param>
        /// <returns>Its value.</returns>
        public object GetValue(Type type, object target, string name)
        {
            MemberInfo member = this.FindDataMember(type, target == null, name);

            if (member is FieldInfo field)
            {
                return field.GetValue(target);
            }

            PropertyInfo property = (PropertyInfo)member;

            if (!(property.GetMethod?.IsPublic ?? false))
            {
                throw new ScriptException($"{type.Name}.{property.Name} can be set but not read.");
            }

            return Run(property, () => property.GetValue(target));
        }

        /// <summary>
        /// Writes a property or a field.
        /// </summary>
        /// <param name="type">The type that declares it.</param>
        /// <param name="target">The instance, or null for a static member.</param>
        /// <param name="name">Its name.</param>
        /// <param name="json">The value as the script sent it.</param>
        public void SetValue(Type type, object target, string name, JsonElement json)
        {
            this.SetValue(type, target, name, (valueType, member) => this.marshaller.Convert(json, valueType, member));
        }

        /// <summary>
        /// Writes a property or a field with a value the caller converts once the member is known.
        /// </summary>
        /// <param name="type">The type that declares it.</param>
        /// <param name="target">The instance, or null for a static member.</param>
        /// <param name="name">Its name.</param>
        /// <param name="convert">Turns what the script sent into the member's type.</param>
        public void SetValue(Type type, object target, string name, Func<Type, MemberInfo, object> convert)
        {
            switch (this.FindDataMember(type, target == null, name))
            {
                case PropertyInfo property when property.SetMethod?.IsPublic ?? false:
                    object value = convert(property.PropertyType, property);
                    Run(property, () => property.SetValue(target, value));
                    break;
                case PropertyInfo property:
                    throw new ScriptException($"{type.Name}.{property.Name} is read-only.");
                case FieldInfo field when field.IsInitOnly || field.IsLiteral:
                    throw new ScriptException($"{type.Name}.{field.Name} is read-only.");
                case FieldInfo field:
                    field.SetValue(target, convert(field.FieldType, field));
                    break;
            }
        }

        /// <summary>
        /// Calls a method.
        /// </summary>
        /// <param name="type">The type that declares it.</param>
        /// <param name="target">The instance, or null for a static method.</param>
        /// <param name="name">Its name.</param>
        /// <param name="args">The arguments as the script sent them.</param>
        /// <returns>What it returned, or null.</returns>
        public object Invoke(Type type, object target, string name, IReadOnlyList<JsonElement> args)
        {
            if (!this.MethodsOf(type, target == null).TryGetValue(name, out List<MethodInfo> methods))
            {
                throw new ScriptException($"{type.Name} has no {(target == null ? "static " : string.Empty)}method called '{name}'.");
            }

            Binding binding = this.Choose(methods, args, $"{type.Name}.{methods[0].Name}");
            object result = Run(binding.Method, () => binding.Method.Invoke(target, binding.Arguments));
            return binding.HasOutputs ? new OutArguments(result, binding.Method.GetParameters(), binding.Arguments) : result;
        }

        /// <summary>
        /// Finds an event.
        /// </summary>
        /// <param name="type">The type that declares it.</param>
        /// <param name="isStatic">Whether the event is static.</param>
        /// <param name="name">Its name.</param>
        /// <returns>The event.</returns>
        public EventInfo FindEvent(Type type, bool isStatic, string name)
        {
            if (!this.events.TryGetValue((type, isStatic), out Dictionary<string, EventInfo> byName))
            {
                byName = new Dictionary<string, EventInfo>(StringComparer.OrdinalIgnoreCase);

                foreach (EventInfo info in type.GetEvents(isStatic ? StaticMembers : InstanceMembers))
                {
                    byName.TryAdd(info.Name, info);
                }

                this.events[(type, isStatic)] = byName;
            }

            if (!byName.TryGetValue(name, out EventInfo found))
            {
                throw new ScriptException($"{type.Name} has no {(isStatic ? "static " : string.Empty)}event called '{name}'.");
            }

            return found;
        }

        /// <summary>
        /// Creates an instance.
        /// </summary>
        /// <param name="type">The type.</param>
        /// <param name="args">The constructor arguments as the script sent them.</param>
        /// <returns>The instance.</returns>
        public object Construct(Type type, IReadOnlyList<JsonElement> args)
        {
            if (type.IsAbstract)
            {
                throw new ScriptException($"{type.Name} is abstract and cannot be created.");
            }

            if (type.IsValueType && args.Count == 0)
            {
                return Activator.CreateInstance(type);
            }

            if (!this.constructors.TryGetValue(type, out ConstructorInfo[] candidates))
            {
                candidates = type.GetConstructors();
                this.constructors[type] = candidates;
            }

            Binding binding = this.Choose(candidates, args, $"new {type.Name}");
            return Run(binding.Method, () => ((ConstructorInfo)binding.Method).Invoke(binding.Arguments));
        }

        private static JsonObject DescribeMembers(Type type, BindingFlags flags)
        {
            var members = new JsonObject();

            foreach (PropertyInfo property in type.GetProperties(flags).Where(property => property.GetIndexParameters().Length == 0))
            {
                members[ValueMarshaller.ToScriptName(property.Name)] = "p";
            }

            foreach (FieldInfo field in type.GetFields(flags))
            {
                members[ValueMarshaller.ToScriptName(field.Name)] = "p";
            }

            foreach (MethodInfo method in type.GetMethods(flags).Where(method => !method.IsSpecialName))
            {
                members[ValueMarshaller.ToScriptName(method.Name)] = "m";
            }

            foreach (EventInfo info in type.GetEvents(flags))
            {
                members[ValueMarshaller.ToScriptName(info.Name)] = "e";
            }

            return members;
        }

        private static object Run(MemberInfo member, Func<object> call)
        {
            try
            {
                return call();
            }
            catch (TargetInvocationException error) when (error.InnerException != null)
            {
                throw new ScriptException($"{member.DeclaringType?.Name}.{member.Name} failed: {error.InnerException.Message}");
            }
        }

        private static void Run(MemberInfo member, Action call)
        {
            Run(member, () =>
            {
                call();
                return null;
            });
        }

        private static object DefaultOf(ParameterInfo parameter)
        {
            Type type = Nullable.GetUnderlyingType(parameter.ParameterType) ?? parameter.ParameterType;
            object value = parameter.DefaultValue;

            if (value == null)
            {
                return parameter.ParameterType.IsValueType && Nullable.GetUnderlyingType(parameter.ParameterType) == null
                    ? Activator.CreateInstance(parameter.ParameterType)
                    : null;
            }

            return type.IsEnum && !(value is Enum) ? Enum.ToObject(type, value) : value;
        }

        private static string Signature(MethodBase method)
        {
            string generic = method.IsGenericMethodDefinition ? $"<{string.Join(", ", method.GetGenericArguments().Select(argument => argument.Name))}>" : string.Empty;
            return $"{method.Name}{generic}({string.Join(", ", method.GetParameters().Select(parameter => $"{parameter.ParameterType.Name} {parameter.Name}"))})";
        }

        private MemberInfo FindDataMember(Type type, bool isStatic, string name)
        {
            if (!this.dataMembers.TryGetValue((type, isStatic), out Dictionary<string, MemberInfo> members))
            {
                BindingFlags flags = isStatic ? StaticMembers : InstanceMembers;
                members = new Dictionary<string, MemberInfo>(StringComparer.OrdinalIgnoreCase);

                foreach (PropertyInfo property in type.GetProperties(flags).Where(property => property.GetIndexParameters().Length == 0))
                {
                    members.TryAdd(property.Name, property);
                }

                foreach (FieldInfo field in type.GetFields(flags))
                {
                    members.TryAdd(field.Name, field);
                }

                this.dataMembers[(type, isStatic)] = members;
            }

            if (members.TryGetValue(name, out MemberInfo member))
            {
                return member;
            }

            string reason = this.MethodsOf(type, isStatic).ContainsKey(name) ? "is a method, not a property" : "does not exist";
            throw new ScriptException($"{type.Name}.{name} {reason}.");
        }

        private Dictionary<string, List<MethodInfo>> MethodsOf(Type type, bool isStatic)
        {
            if (!this.methods.TryGetValue((type, isStatic), out Dictionary<string, List<MethodInfo>> byName))
            {
                byName = type.GetMethods(isStatic ? StaticMembers : InstanceMembers)
                    .Where(method => !method.IsSpecialName)
                    .GroupBy(method => method.Name, StringComparer.OrdinalIgnoreCase)
                    .ToDictionary(group => group.Key, group => group.ToList(), StringComparer.OrdinalIgnoreCase);
                this.methods[(type, isStatic)] = byName;
            }

            return byName;
        }

        private Binding Choose(IEnumerable<MethodBase> candidates, IReadOnlyList<JsonElement> args, string what)
        {
            List<MethodBase> all = candidates.ToList();
            Binding best = all
                .Select(candidate => this.Bind(candidate, args))
                .Where(binding => binding != null)
                .OrderByDescending(binding => binding.Score)
                .ThenBy(binding => binding.IsGeneric)
                .ThenBy(binding => binding.HasOutputs)
                .ThenBy(binding => binding.Method.GetParameters().Length)
                .FirstOrDefault();

            if (best == null)
            {
                string options = string.Join("; ", all.Select(Signature));
                throw new ScriptException($"No overload of {what} accepts these {args.Count} argument(s). Available: {options}.");
            }

            return best;
        }

        private Binding Bind(MethodBase candidate, IReadOnlyList<JsonElement> args)
        {
            MethodBase method = candidate;
            int consumed = 0;

            if (candidate is MethodInfo info && info.IsGenericMethodDefinition)
            {
                Type[] parameters = info.GetGenericArguments();

                if (args.Count < parameters.Length)
                {
                    return null;
                }

                var arguments = new Type[parameters.Length];

                for (int i = 0; i < parameters.Length; i++)
                {
                    if (!this.marshaller.TryGetType(args[i], out arguments[i]))
                    {
                        return null;
                    }
                }

                try
                {
                    method = info.MakeGenericMethod(arguments);
                }
                catch (ArgumentException)
                {
                    return null;
                }

                consumed = parameters.Length;
            }

            ParameterInfo[] formal = method.GetParameters();
            int given = args.Count - consumed;

            if (given > formal.Count(parameter => !parameter.IsOut))
            {
                return null;
            }

            var values = new object[formal.Length];
            int score = 0;
            int next = consumed;
            bool hasOutputs = false;

            for (int i = 0; i < formal.Length; i++)
            {
                Type parameterType = formal[i].ParameterType.IsByRef ? formal[i].ParameterType.GetElementType() : formal[i].ParameterType;
                hasOutputs |= OutArguments.IsOutput(formal[i]);

                if (formal[i].IsOut)
                {
                    values[i] = parameterType.IsValueType ? Activator.CreateInstance(parameterType) : null;
                }
                else if (next < args.Count)
                {
                    if (!this.marshaller.TryConvert(args[next++], parameterType, out values[i], out int fit))
                    {
                        return null;
                    }

                    score += fit;
                }
                else if (formal[i].HasDefaultValue)
                {
                    values[i] = DefaultOf(formal[i]);
                }
                else if (formal[i].IsOptional)
                {
                    values[i] = Type.Missing;
                }
                else
                {
                    return null;
                }
            }

            return new Binding(method, values, score, consumed > 0, hasOutputs);
        }

        private class Binding
        {
            public Binding(MethodBase method, object[] arguments, int score, bool isGeneric, bool hasOutputs)
            {
                this.Method = method;
                this.Arguments = arguments;
                this.Score = score;
                this.IsGeneric = isGeneric;
                this.HasOutputs = hasOutputs;
            }

            public MethodBase Method { get; }

            public object[] Arguments { get; }

            public int Score { get; }

            public bool IsGeneric { get; }

            public bool HasOutputs { get; }
        }
    }
}
