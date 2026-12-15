using System;
using System.Collections;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Evergine.Common.Graphics;
using Evergine.Mathematics;

namespace Evergine.JavaScript
{
    /// <summary>
    /// Turns engine values into the JSON a script receives, and the JSON a script sends into engine values.
    /// </summary>
    /// <remarks>
    /// <para>
    /// The wire format has five special shapes. A reference type travels as <c>{ "$h": handle, "$t": type }</c>,
    /// so the script holds a number rather than a copy. A struct travels as <c>{ "$s": type, "v": fields }</c>,
    /// by value, exactly as C# copies it. A type travels as <c>{ "$type": name }</c>, which is how a script
    /// writes <c>FindComponent&lt;Transform3D&gt;()</c>. A number JSON cannot write travels as
    /// <c>{ "$n": "NaN" }</c>, <c>"Infinity"</c> or <c>"-Infinity"</c>. Everything else is plain JSON.
    /// </para>
    /// <para>
    /// Structs are read and written through their public fields rather than through the converters in
    /// Evergine.Serialization.Converters. Those write <c>Color</c> as a hexadecimal string, which a script
    /// cannot do arithmetic on, and they do not cover every struct a script may meet. Fields cover all of
    /// them the same way.
    /// </para>
    /// <para>
    /// Reading is a question rather than an order: <see cref="TryConvert"/> also says how well a value fits
    /// a type, which is what picking between overloads needs.
    /// </para>
    /// </remarks>
    public class ValueMarshaller
    {
        private const int Exact = 4;
        private const int Good = 3;
        private const int Fair = 2;
        private const int Loose = 1;

        private static readonly ConcurrentDictionary<Type, StructMember[]> StructMembers = new ConcurrentDictionary<Type, StructMember[]>();
        private static readonly ConcurrentDictionary<Type, StructMember[]> ReadableStructMembers = new ConcurrentDictionary<Type, StructMember[]>();

        private static readonly Dictionary<Type, string> KnownStructs = new Dictionary<Type, string>
        {
            [typeof(Vector2)] = "xy",
            [typeof(Vector3)] = "xyz",
            [typeof(Vector4)] = "xyzw",
            [typeof(Quaternion)] = "xyzw",
            [typeof(Color)] = "rgba",
        };

        private readonly HandleRegistry registry;
        private readonly ScriptTypeResolver types;

        /// <summary>
        /// Initializes a new instance of the <see cref="ValueMarshaller"/> class.
        /// </summary>
        /// <param name="registry">The handles the script holds.</param>
        /// <param name="types">Where type names are looked up.</param>
        public ValueMarshaller(HandleRegistry registry, ScriptTypeResolver types)
        {
            this.registry = registry;
            this.types = types;
        }

        /// <summary>
        /// Gets the name a script uses for a member: the C# name in camel case, so IBLEnabled reads iblEnabled.
        /// </summary>
        /// <param name="name">The C# name.</param>
        /// <returns>The script name.</returns>
        public static string ToScriptName(string name)
        {
            return JsonNamingPolicy.CamelCase.ConvertName(name);
        }

        /// <summary>
        /// Gets the fields a struct is copied through.
        /// </summary>
        /// <param name="type">The struct type.</param>
        /// <returns>Its public instance fields, or its settable properties when it has no public fields.</returns>
        public static IEnumerable<MemberInfo> GetStructMembers(Type type)
        {
            return GetCachedStructMembers(type).Select(member => member.Info);
        }

        /// <summary>
        /// Gets the names the fields of a struct have in the script, in the order <see cref="ConvertStruct"/> takes
        /// them: what it is copied through, or, for a struct the engine only hands out, the properties it is read
        /// through.
        /// </summary>
        /// <param name="type">The struct type.</param>
        /// <returns>The names, in camel case.</returns>
        public static IEnumerable<string> GetStructFieldNames(Type type)
        {
            return GetCachedReadableStructMembers(type).Select(member => member.ScriptName);
        }

        /// <summary>
        /// Gets a value indicating whether a struct is made only of numbers, so the script can write it as a list of
        /// them through <see cref="ConvertStruct"/>.
        /// </summary>
        /// <param name="type">The struct type.</param>
        /// <returns><c>true</c> when it has fields and every one is a number.</returns>
        public static bool IsNumericStruct(Type type)
        {
            StructMember[] members = GetCachedStructMembers(type);
            return members.Length > 0 && members.All(member => IsNumber(member.ValueType));
        }

        /// <summary>
        /// Gets the nearest base of a type that a script can name.
        /// </summary>
        /// <param name="type">The type.</param>
        /// <returns>The base, or null when it has none the script can name.</returns>
        public Type NameableBaseOf(Type type)
        {
            for (Type candidate = type.BaseType; candidate != null; candidate = candidate.BaseType)
            {
                if (this.types.CanName(candidate))
                {
                    return candidate;
                }
            }

            return null;
        }

        /// <summary>
        /// Writes a value the way the script receives it.
        /// </summary>
        /// <param name="value">The value.</param>
        /// <returns>Its JSON.</returns>
        public JsonNode ToJson(object value)
        {
            switch (value)
            {
                case null:
                    return null;
                case string text:
                    return JsonValue.Create(text);
                case char character:
                    return JsonValue.Create(character.ToString());
                case bool flag:
                    return JsonValue.Create(flag);
                case Guid id:
                    return JsonValue.Create(id.ToString());
                case TimeSpan time:
                    return JsonValue.Create(time.TotalSeconds);
                case Enum enumeration:
                    return JsonValue.Create(enumeration.ToString());
                case Type type:
                    return new JsonObject { ["$type"] = type.FullName };
                case OutArguments outputs:
                    return this.OutArgumentsToJson(outputs);
            }

            Type valueType = value.GetType();

            if (IsNumber(valueType))
            {
                double number = System.Convert.ToDouble(value, CultureInfo.InvariantCulture);
                return double.IsFinite(number)
                    ? JsonValue.Create(number)
                    : new JsonObject { ["$n"] = number.ToString(CultureInfo.InvariantCulture) };
            }

            if (valueType.IsPrimitive)
            {
                return null;
            }

            if (valueType.IsValueType)
            {
                return this.StructToJson(value, valueType);
            }

            if (value is IEnumerable sequence && IsPlainCollection(valueType))
            {
                return new JsonArray(sequence.Cast<object>().Select(this.ToJson).ToArray());
            }

            var reference = new JsonObject
            {
                ["$h"] = this.registry.GetOrAdd(value),
                ["$t"] = this.NameableTypeOf(valueType).FullName,
            };

            if (value is IScriptObject script)
            {
                reference["$sid"] = script.ScriptId;
            }

            return reference;
        }

        /// <summary>
        /// Reads a value the script sent, failing with a message that names what was expected.
        /// </summary>
        /// <param name="json">The value as the script sent it.</param>
        /// <param name="target">The type it has to become.</param>
        /// <param name="what">What is being assigned, for the message.</param>
        /// <returns>The value.</returns>
        public object Convert(JsonElement json, Type target, string what)
        {
            if (!this.TryConvert(json, target, out object value, out int _))
            {
                throw new ScriptException($"{what} expects {target.Name}, but was given {Describe(json)}.");
            }

            return value;
        }

        /// <summary>
        /// Reads a value the script sent for a member, failing with a message that names the member.
        /// </summary>
        /// <param name="json">The value as the script sent it.</param>
        /// <param name="target">The type it has to become.</param>
        /// <param name="member">The member being assigned, for the message.</param>
        /// <returns>The value.</returns>
        /// <remarks>
        /// The message is only written when the value does not fit, so the common case pays nothing for it.
        /// </remarks>
        public object Convert(JsonElement json, Type target, MemberInfo member)
        {
            if (!this.TryConvert(json, target, out object value, out int _))
            {
                throw new ScriptException($"{member.ReflectedType?.Name}.{member.Name} expects {target.Name}, but was given {Describe(json)}.");
            }

            return value;
        }

        /// <summary>
        /// Reads a number the script sent for a member, without going through JSON.
        /// </summary>
        /// <param name="number">The number.</param>
        /// <param name="target">The type it has to become.</param>
        /// <param name="member">The member being assigned, for the message.</param>
        /// <returns>The value.</returns>
        public object ConvertNumber(double number, Type target, MemberInfo member)
        {
            if (!TryNumber(number, Nullable.GetUnderlyingType(target) ?? target, out object value, out int _))
            {
                throw new ScriptException($"{member.ReflectedType?.Name}.{member.Name} expects {target.Name}, but was given {number.ToString(CultureInfo.InvariantCulture)}.");
            }

            return value;
        }

        /// <summary>
        /// Reads a boolean the script sent for a member, without going through JSON.
        /// </summary>
        /// <param name="flag">The boolean.</param>
        /// <param name="target">The type it has to become.</param>
        /// <param name="member">The member being assigned, for the message.</param>
        /// <returns>The value.</returns>
        public object ConvertBoolean(bool flag, Type target, MemberInfo member)
        {
            if (!TryBoolean(flag, Nullable.GetUnderlyingType(target) ?? target, out object value, out int _))
            {
                throw new ScriptException($"{member.ReflectedType?.Name}.{member.Name} expects {target.Name}, but was given {(flag ? "true" : "false")}.");
            }

            return value;
        }

        /// <summary>
        /// Builds a struct made only of numbers from its fields in declaration order, without going through JSON.
        /// </summary>
        /// <param name="structType">The full name of the struct the script sent.</param>
        /// <param name="components">Its fields, in the order <see cref="GetStructFieldNames"/> gives them.</param>
        /// <param name="target">The type it has to become.</param>
        /// <param name="member">The member being assigned, for the message.</param>
        /// <returns>The value.</returns>
        public object ConvertStruct(string structType, double[] components, Type target, MemberInfo member)
        {
            Type type = this.types.Resolve(structType);

            if (!(Nullable.GetUnderlyingType(target) ?? target).IsAssignableFrom(type))
            {
                throw new ScriptException($"{member.ReflectedType?.Name}.{member.Name} expects {target.Name}, but was given a {type.FullName}.");
            }

            if (!TryCreateKnownStruct(type, components, out object value) && !TryCreateNumericStruct(type, components, out value))
            {
                throw new ScriptException($"{type.Name} cannot be made from ({string.Join(", ", components.Select(c => c.ToString(CultureInfo.InvariantCulture)))}).");
            }

            return value;
        }

        /// <summary>
        /// Reads a value the script sent, if it fits.
        /// </summary>
        /// <param name="json">The value as the script sent it.</param>
        /// <param name="target">The type it has to become.</param>
        /// <param name="value">The value, when it fits.</param>
        /// <param name="score">How well it fits; higher is better.</param>
        /// <returns>Whether it fits.</returns>
        public bool TryConvert(JsonElement json, Type target, out object value, out int score)
        {
            value = null;
            score = 0;

            if (target.IsByRef || target.IsPointer)
            {
                return false;
            }

            Type underlying = Nullable.GetUnderlyingType(target);

            if (json.ValueKind == JsonValueKind.Null || json.ValueKind == JsonValueKind.Undefined)
            {
                if (target.IsValueType && underlying == null)
                {
                    return false;
                }

                score = Fair;
                return true;
            }

            target = underlying ?? target;

            switch (json.ValueKind)
            {
                case JsonValueKind.True:
                case JsonValueKind.False:
                    return TryBoolean(json.GetBoolean(), target, out value, out score);
                case JsonValueKind.Number:
                    return TryNumber(json.GetDouble(), target, out value, out score);
                case JsonValueKind.String:
                    return this.TryString(json, target, out value, out score);
                case JsonValueKind.Array:
                    return this.TryArray(json, target, out value, out score);
                case JsonValueKind.Object:
                    return this.TryObject(json, target, out value, out score);
                default:
                    return false;
            }
        }

        /// <summary>
        /// Reads a type the script wrote as <c>{ "$type": name }</c>.
        /// </summary>
        /// <param name="json">The value as the script sent it.</param>
        /// <param name="type">The type, when it is one.</param>
        /// <returns>Whether it is a type.</returns>
        public bool TryGetType(JsonElement json, out Type type)
        {
            type = null;

            if (json.ValueKind != JsonValueKind.Object || !json.TryGetProperty("$type", out JsonElement name))
            {
                return false;
            }

            type = this.types.Resolve(name.GetString());
            return true;
        }

        private static StructMember[] GetCachedStructMembers(Type type)
        {
            return StructMembers.GetOrAdd(type, key =>
            {
                FieldInfo[] fields = key.GetFields(BindingFlags.Public | BindingFlags.Instance);
                IEnumerable<MemberInfo> members = fields.Length > 0
                    ? fields
                    : key.GetProperties(BindingFlags.Public | BindingFlags.Instance)
                        .Where(property => property.CanRead && property.CanWrite && property.GetIndexParameters().Length == 0);

                return members.Select(member => new StructMember(member)).ToArray();
            });
        }

        // A struct the engine only hands out, such as a collision or a ray cast hit, has neither public fields nor
        // settable properties, so it is read through its properties. A property of its own type is left out: it is
        // derived, as Normalized is, and following it would never end.
        private static StructMember[] GetCachedReadableStructMembers(Type type)
        {
            return ReadableStructMembers.GetOrAdd(type, key =>
            {
                StructMember[] writable = GetCachedStructMembers(key);

                return writable.Length > 0
                    ? writable
                    : key.GetProperties(BindingFlags.Public | BindingFlags.Instance)
                        .Where(property => property.CanRead && property.GetIndexParameters().Length == 0 && property.PropertyType != key)
                        .Select(property => new StructMember(property))
                        .ToArray();
            });
        }

        // Vector2/3/4, Quaternion and Color are what a script sends every frame, so they are built directly
        // rather than field by field through reflection. Anything unusual takes the general path, which also
        // writes the error messages.
        private static bool TryBuildKnownStruct(Type type, JsonElement fields, out object value)
        {
            value = null;
            return KnownStructs.TryGetValue(type, out string names)
                && TryReadComponents(fields, names, out double[] components)
                && TryCreateKnownStruct(type, components, out value);
        }

        private static bool TryReadComponents(JsonElement fields, string names, out double[] components)
        {
            components = new double[names.Length];

            if (fields.ValueKind != JsonValueKind.Object)
            {
                return false;
            }

            foreach (JsonProperty field in fields.EnumerateObject())
            {
                int index = field.Name.Length == 1 ? names.IndexOf(char.ToLowerInvariant(field.Name[0])) : -1;

                if (index < 0 || field.Value.ValueKind != JsonValueKind.Number)
                {
                    return false;
                }

                components[index] = field.Value.GetDouble();
            }

            return true;
        }

        private static bool TryCreateKnownStruct(Type type, double[] c, out object value)
        {
            value = null;

            if (!KnownStructs.TryGetValue(type, out string names) || c.Length != names.Length)
            {
                return false;
            }

            if (type == typeof(Vector2))
            {
                value = new Vector2((float)c[0], (float)c[1]);
            }
            else if (type == typeof(Vector3))
            {
                value = new Vector3((float)c[0], (float)c[1], (float)c[2]);
            }
            else if (type == typeof(Vector4))
            {
                value = new Vector4((float)c[0], (float)c[1], (float)c[2], (float)c[3]);
            }
            else if (type == typeof(Quaternion))
            {
                value = new Quaternion((float)c[0], (float)c[1], (float)c[2], (float)c[3]);
            }
            else if (c.All(channel => channel >= byte.MinValue && channel <= byte.MaxValue && Math.Floor(channel) == channel))
            {
                value = new Color((byte)c[0], (byte)c[1], (byte)c[2], (byte)c[3]);
            }

            return value != null;
        }

        private static bool TryCreateNumericStruct(Type type, double[] components, out object value)
        {
            value = null;
            StructMember[] members = GetCachedStructMembers(type);

            if (!IsNumericStruct(type) || components.Length != members.Length)
            {
                return false;
            }

            object instance = Activator.CreateInstance(type);

            for (int i = 0; i < members.Length; i++)
            {
                if (!TryNumber(components[i], members[i].ValueType, out object field, out int _))
                {
                    return false;
                }

                members[i].SetValue(instance, field);
            }

            value = instance;
            return true;
        }

        private static bool IsNumber(Type type)
        {
            switch (Type.GetTypeCode(type))
            {
                case TypeCode.Byte:
                case TypeCode.SByte:
                case TypeCode.Int16:
                case TypeCode.UInt16:
                case TypeCode.Int32:
                case TypeCode.UInt32:
                case TypeCode.Int64:
                case TypeCode.UInt64:
                case TypeCode.Single:
                case TypeCode.Double:
                case TypeCode.Decimal:
                    return true;
                default:
                    return false;
            }
        }

        private static bool IsWholeNumber(Type type)
        {
            TypeCode code = Type.GetTypeCode(type);
            return code >= TypeCode.SByte && code <= TypeCode.UInt64;
        }

        private static bool IsPlainCollection(Type type)
        {
            return type.IsArray || (type.Namespace?.StartsWith("System.Collections", StringComparison.Ordinal) ?? false);
        }

        private static string Describe(JsonElement json)
        {
            switch (json.ValueKind)
            {
                case JsonValueKind.Object when json.TryGetProperty("$t", out JsonElement type):
                    return $"a {type.GetString()}";
                case JsonValueKind.Object when json.TryGetProperty("$s", out JsonElement type):
                    return $"a {type.GetString()}";
                case JsonValueKind.Object when json.TryGetProperty("$type", out JsonElement _):
                    return "a type";
                case JsonValueKind.Object when json.TryGetProperty("$n", out JsonElement number):
                    return number.GetString();
                case JsonValueKind.Object:
                    return "an object";
                case JsonValueKind.Array:
                    return "an array";
                case JsonValueKind.String:
                    return $"the text \"{json.GetString()}\"";
                default:
                    return json.GetRawText();
            }
        }

        private static Type GetSequenceElement(Type target)
        {
            if (target.IsArray)
            {
                return target.GetElementType();
            }

            if (target.IsGenericType && target.GetGenericArguments().Length == 1)
            {
                Type element = target.GetGenericArguments()[0];

                if (target.IsAssignableFrom(typeof(List<>).MakeGenericType(element)))
                {
                    return element;
                }
            }

            return null;
        }

        private static bool TryBoolean(bool flag, Type target, out object value, out int score)
        {
            value = flag;
            score = target == typeof(bool) ? Good : Loose;
            return target == typeof(bool) || target == typeof(object);
        }

        private static bool TryNumber(double number, Type target, out object value, out int score)
        {
            value = null;
            score = 0;
            bool whole = Math.Floor(number) == number;

            if (target == typeof(object))
            {
                value = number;
                score = Loose;
                return true;
            }

            if (target == typeof(TimeSpan))
            {
                value = TimeSpan.FromSeconds(number);
                score = Fair;
                return true;
            }

            if (target.IsEnum && whole)
            {
                value = Enum.ToObject(target, (long)number);
                score = Loose;
                return true;
            }

            if (!IsNumber(target) || (IsWholeNumber(target) && !whole))
            {
                return false;
            }

            try
            {
                value = System.Convert.ChangeType(number, target, CultureInfo.InvariantCulture);
            }
            catch (OverflowException)
            {
                return false;
            }

            score = Good;
            return true;
        }

        private bool TryString(JsonElement json, Type target, out object value, out int score)
        {
            value = null;
            score = 0;
            string text = json.GetString();
            bool isGuid = Guid.TryParse(text, out Guid id);

            if (target == typeof(string))
            {
                value = text;
                score = isGuid ? Fair : Good;
                return true;
            }

            if (target == typeof(Guid) && isGuid)
            {
                value = id;
                score = Good;
                return true;
            }

            if (target.IsEnum && Enum.TryParse(target, text, true, out object member))
            {
                value = member;
                score = Good;
                return true;
            }

            if (target == typeof(char) && text.Length == 1)
            {
                value = text[0];
                score = Fair;
                return true;
            }

            if (target == typeof(object))
            {
                value = text;
                score = Loose;
                return true;
            }

            return false;
        }

        private bool TryArray(JsonElement json, Type target, out object value, out int score)
        {
            value = null;
            score = 0;
            Type element = GetSequenceElement(target);

            if (element == null)
            {
                return false;
            }

            var items = new List<object>();

            foreach (JsonElement item in json.EnumerateArray())
            {
                if (!this.TryConvert(item, element, out object converted, out int _))
                {
                    return false;
                }

                items.Add(converted);
            }

            if (target.IsArray)
            {
                Array array = Array.CreateInstance(element, items.Count);

                for (int i = 0; i < items.Count; i++)
                {
                    array.SetValue(items[i], i);
                }

                value = array;
            }
            else
            {
                IList list = (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(element));

                foreach (object item in items)
                {
                    list.Add(item);
                }

                value = list;
            }

            score = Fair;
            return true;
        }

        private bool TryObject(JsonElement json, Type target, out object value, out int score)
        {
            value = null;
            score = 0;

            if (json.TryGetProperty("$h", out JsonElement handle))
            {
                object instance = this.registry.Get(handle.GetInt32());

                if (!target.IsInstanceOfType(instance))
                {
                    return false;
                }

                value = instance;
                score = instance.GetType() == target ? Exact : (target == typeof(object) ? Loose : Good);
                return true;
            }

            if (this.TryGetType(json, out Type type))
            {
                value = type;
                score = Good;
                return target == typeof(Type) || target == typeof(object);
            }

            if (json.TryGetProperty("$n", out JsonElement number))
            {
                return (target == typeof(float) || target == typeof(double) || target == typeof(object))
                    && TryNumber(double.Parse(number.GetString(), CultureInfo.InvariantCulture), target, out value, out score);
            }

            if (json.TryGetProperty("$s", out JsonElement structName))
            {
                Type structType = this.types.Resolve(structName.GetString());

                if (!target.IsAssignableFrom(structType) || !json.TryGetProperty("v", out JsonElement fields))
                {
                    return false;
                }

                value = this.BuildStruct(structType, fields);
                score = structType == target ? Exact : Fair;
                return true;
            }

            if (!target.IsValueType || target.IsPrimitive || target.IsEnum)
            {
                return false;
            }

            try
            {
                value = this.BuildStruct(target, json);
            }
            catch (ScriptException)
            {
                return false;
            }

            score = Loose;
            return true;
        }

        private object BuildStruct(Type type, JsonElement fields)
        {
            if (TryBuildKnownStruct(type, fields, out object known))
            {
                return known;
            }

            object instance = Activator.CreateInstance(type);
            StructMember[] members = GetCachedStructMembers(type);

            foreach (JsonProperty field in fields.EnumerateObject())
            {
                StructMember member = members.FirstOrDefault(candidate => string.Equals(candidate.Info.Name, field.Name, StringComparison.OrdinalIgnoreCase))
                    ?? throw new ScriptException($"{type.Name} has no field called '{field.Name}'.");

                switch (member.Info)
                {
                    case FieldInfo info:
                        info.SetValue(instance, this.Convert(field.Value, info.FieldType, info));
                        break;
                    case PropertyInfo info:
                        info.SetValue(instance, this.Convert(field.Value, info.PropertyType, info));
                        break;
                }
            }

            return instance;
        }

        // An object may be of a type the script cannot name, such as the GLGraphicsContext behind a
        // GraphicsContext, which lives in an assembly the script has no access to. The script is told the nearest
        // base it can name, which is the type it would have declared in C#. Members are still found on the object
        // itself, so nothing is lost. A type with no such base is sent as it is.
        private Type NameableTypeOf(Type type)
        {
            for (Type candidate = type; candidate != null; candidate = candidate.BaseType)
            {
                if (this.types.CanName(candidate))
                {
                    return candidate;
                }
            }

            return type;
        }

        private JsonNode OutArgumentsToJson(OutArguments outputs)
        {
            var json = new JsonObject { ["result"] = this.ToJson(outputs.Result) };

            foreach (KeyValuePair<string, object> output in outputs.Values)
            {
                json[ToScriptName(output.Key)] = this.ToJson(output.Value);
            }

            return json;
        }

        private JsonNode StructToJson(object value, Type type)
        {
            var fields = new JsonObject();

            foreach (StructMember member in GetCachedReadableStructMembers(type))
            {
                object fieldValue = member.Info is FieldInfo field ? field.GetValue(value) : ((PropertyInfo)member.Info).GetValue(value);
                fields[member.ScriptName] = this.ToJson(fieldValue);
            }

            return new JsonObject
            {
                ["$s"] = type.FullName,
                ["v"] = fields,
            };
        }

        private class StructMember
        {
            public StructMember(MemberInfo info)
            {
                this.Info = info;
                this.ScriptName = ToScriptName(info.Name);
            }

            public MemberInfo Info { get; }

            public string ScriptName { get; }

            public Type ValueType => (this.Info as FieldInfo)?.FieldType ?? ((PropertyInfo)this.Info).PropertyType;

            public void SetValue(object instance, object value)
            {
                if (this.Info is FieldInfo field)
                {
                    field.SetValue(instance, value);
                }
                else
                {
                    ((PropertyInfo)this.Info).SetValue(instance, value);
                }
            }
        }
    }
}
