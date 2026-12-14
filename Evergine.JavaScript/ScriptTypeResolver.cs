using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;

namespace Evergine.JavaScript
{
    /// <summary>
    /// Finds engine types, and the namespaces they live in, by the names a script gives them.
    /// </summary>
    /// <remarks>
    /// A script names a type by its full name, <c>Evergine.Framework.Graphics.Transform3D</c>, as it reaches it
    /// through its namespaces: a short name would stop meaning the same type the day another assembly adds one
    /// with that name. Only the assemblies given at construction are searched, so a script cannot reach into the
    /// runtime or the file system by naming a type.
    /// </remarks>
    public class ScriptTypeResolver
    {
        private readonly IReadOnlyList<Assembly> assemblies;
        private readonly Dictionary<string, Type> resolved = new Dictionary<string, Type>(StringComparer.Ordinal);
        private readonly Dictionary<Type, bool> nameable = new Dictionary<Type, bool>();
        private Dictionary<string, NamespaceContents> namespaces;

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
        /// <param name="name">A full type name.</param>
        /// <returns>The type.</returns>
        public Type Resolve(string name)
        {
            if (string.IsNullOrWhiteSpace(name))
            {
                throw new ScriptException("A type name is needed.");
            }

            if (!this.resolved.TryGetValue(name, out Type type))
            {
                type = this.FindByFullName(name) ?? throw new ScriptException($"There is no type called '{name}'.");
                this.resolved[name] = type;
            }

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

        /// <summary>
        /// Lists what a namespace holds directly: its child namespaces and its types, by their short names.
        /// </summary>
        /// <param name="name">The full name of the namespace, or the empty text for the root, as <c>global::</c>.</param>
        /// <returns>The short names of its child namespaces and of its types.</returns>
        public (IReadOnlyCollection<string> Namespaces, IReadOnlyCollection<string> Types) GetNamespace(string name)
        {
            if (this.namespaces == null)
            {
                this.namespaces = this.IndexNamespaces();
            }

            if (!this.namespaces.TryGetValue(name ?? string.Empty, out NamespaceContents contents))
            {
                throw new ScriptException($"There is no namespace called '{name}'.");
            }

            return (contents.Namespaces, contents.Types);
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

        // A namespace no type lives in directly, such as Evergine, is still listed: it is the way to its children.
        private Dictionary<string, NamespaceContents> IndexNamespaces()
        {
            var index = new Dictionary<string, NamespaceContents>(StringComparer.Ordinal) { [string.Empty] = new NamespaceContents() };
            IEnumerable<Type> types = this.assemblies
                .SelectMany(assembly => assembly.GetExportedTypes())
                .Where(type => !type.IsNested && !type.IsGenericTypeDefinition);

            foreach (Type type in types)
            {
                string parent = string.Empty;

                foreach (string segment in (type.Namespace ?? string.Empty).Split('.', StringSplitOptions.RemoveEmptyEntries))
                {
                    string child = parent.Length == 0 ? segment : $"{parent}.{segment}";
                    index[parent].Namespaces.Add(segment);

                    if (!index.ContainsKey(child))
                    {
                        index[child] = new NamespaceContents();
                    }

                    parent = child;
                }

                index[parent].Types.Add(type.Name);
            }

            return index;
        }

        private class NamespaceContents
        {
            public SortedSet<string> Namespaces { get; } = new SortedSet<string>(StringComparer.Ordinal);

            public SortedSet<string> Types { get; } = new SortedSet<string>(StringComparer.Ordinal);
        }
    }
}
