using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Evergine.Playground
{
    /// <summary>
    /// Turns engine values into the JSON a script receives, and the JSON a script sends into engine values.
    /// </summary>
    /// <remarks>
    /// <para>
    /// The wire format has four special shapes. A reference type travels as <c>{ "$h": handle, "$t": type }</c>,
    /// so the script holds a number rather than a copy. A struct travels as <c>{ "$s": type, "v": fields }</c>,
    /// by value, exactly as C# copies it. A type travels as <c>{ "$type": name }</c>, which is how a script
    /// writes <c>FindComponent&lt;Transform3D&gt;()</c>. Everything else is plain JSON.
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
            FieldInfo[] fields = type.GetFields(BindingFlags.Public | BindingFlags.Instance);

            if (fields.Length > 0)
            {
                return fields;
            }

            return type.GetProperties(BindingFlags.Public | BindingFlags.Instance)
                .Where(property => property.CanRead && property.CanWrite && property.GetIndexParameters().Length == 0);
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
            }

            Type valueType = value.GetType();

            if (IsNumber(valueType))
            {
                double number = System.Convert.ToDouble(value, CultureInfo.InvariantCulture);
                return double.IsFinite(number) ? JsonValue.Create(number) : null;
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
                ["$t"] = valueType.FullName,
            };

            if (value is ScriptBehavior behavior)
            {
                reference["$sid"] = behavior.ScriptId;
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
                    return this.TryBoolean(json, target, out value, out score);
                case JsonValueKind.Number:
                    return this.TryNumber(json, target, out value, out score);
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

        private bool TryBoolean(JsonElement json, Type target, out object value, out int score)
        {
            value = json.GetBoolean();
            score = target == typeof(bool) ? Good : Loose;
            return target == typeof(bool) || target == typeof(object);
        }

        private bool TryNumber(JsonElement json, Type target, out object value, out int score)
        {
            value = null;
            score = 0;
            double number = json.GetDouble();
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
            object instance = Activator.CreateInstance(type);
            List<MemberInfo> members = GetStructMembers(type).ToList();

            foreach (JsonProperty field in fields.EnumerateObject())
            {
                MemberInfo member = members.FirstOrDefault(candidate => string.Equals(candidate.Name, field.Name, StringComparison.OrdinalIgnoreCase))
                    ?? throw new ScriptException($"{type.Name} has no field called '{field.Name}'.");

                switch (member)
                {
                    case FieldInfo info:
                        info.SetValue(instance, this.Convert(field.Value, info.FieldType, $"{type.Name}.{info.Name}"));
                        break;
                    case PropertyInfo info:
                        info.SetValue(instance, this.Convert(field.Value, info.PropertyType, $"{type.Name}.{info.Name}"));
                        break;
                }
            }

            return instance;
        }

        private JsonNode StructToJson(object value, Type type)
        {
            var fields = new JsonObject();

            foreach (MemberInfo member in GetStructMembers(type))
            {
                object fieldValue = member is FieldInfo field ? field.GetValue(value) : ((PropertyInfo)member).GetValue(value);
                fields[ToScriptName(member.Name)] = this.ToJson(fieldValue);
            }

            return new JsonObject
            {
                ["$s"] = type.FullName,
                ["v"] = fields,
            };
        }
    }
}
