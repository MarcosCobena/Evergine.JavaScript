using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;

namespace Evergine.JavaScript
{
    /// <summary>
    /// Finds engine types by the name a script gives them.
    /// </summary>
    /// <remarks>
    /// A script may write the full name, <c>Evergine.Framework.Graphics.Transform3D</c>, or only the short one,
    /// <c>Transform3D</c>, the way a C# file with the right usings would. Only the assemblies given at
    /// construction are searched, so a script cannot reach into the runtime or the file system by naming a type.
    /// </remarks>
    public class ScriptTypeResolver
    {
        private readonly IReadOnlyList<Assembly> assemblies;
        private readonly Dictionary<string, Type> resolved = new Dictionary<string, Type>(StringComparer.Ordinal);
        private readonly Dictionary<Type, bool> nameable = new Dictionary<Type, bool>();
        private Dictionary<string, List<Type>> byShortName;

        /// <summary>
        /// Initializes a new instance of the <see cref="ScriptTypeResolver"/> class.
        /// </summary>
        /// <param name="assemblies">The assemblies a script may use types from.</param>
        public ScriptTypeResolver(IEnumerable<Assembly> assemblies)
        {
            this.assemblies = assemblies.Distinct().ToList();
        }

        /// <summary>
        /// Resolves a type name.
        /// </summary>
        /// <param name="name">A full or a short type name.</param>
        /// <returns>The type.</returns>
        public Type Resolve(string name)
        {
            if (string.IsNullOrWhiteSpace(name))
            {
                throw new ScriptException("A type name is needed.");
            }

            if (this.resolved.TryGetValue(name, out Type type))
            {
                return type;
            }

            type = this.FindByFullName(name) ?? this.FindByShortName(name);
            this.resolved[name] = type;
            return type;
        }

        /// <summary>
        /// Gets a value indicating whether a script can name a type, which is what it needs to describe it.
        /// </summary>
        /// <param name="type">The type.</param>
        /// <returns><c>true</c> when its full name resolves to that same type.</returns>
        public bool CanName(Type type)
        {
            if (!this.nameable.TryGetValue(type, out bool canName))
            {
                canName = type.FullName != null && this.FindByFullName(type.FullName) == type;
                this.nameable[type] = canName;
            }

            return canName;
        }

        private Type FindByFullName(string name)
        {
            foreach (Assembly assembly in this.assemblies)
            {
                Type type = assembly.GetType(name, false);

                if (type != null && type.IsPublic)
                {
                    return type;
                }
            }

            return null;
        }

        private Type FindByShortName(string name)
        {
            if (this.byShortName == null)
            {
                this.byShortName = this.assemblies
                    .SelectMany(assembly => assembly.GetExportedTypes())
                    .Where(type => !type.IsNested && !type.IsGenericTypeDefinition)
                    .GroupBy(type => type.Name, StringComparer.Ordinal)
                    .ToDictionary(group => group.Key, group => group.ToList(), StringComparer.Ordinal);
            }

            if (!this.byShortName.TryGetValue(name, out List<Type> candidates))
            {
                throw new ScriptException($"There is no type called '{name}'.");
            }

            if (candidates.Count > 1)
            {
                string options = string.Join(", ", candidates.Select(candidate => candidate.FullName));
                throw new ScriptException($"'{name}' could be any of {options}. Use the full name.");
            }

            return candidates[0];
        }
    }
}
