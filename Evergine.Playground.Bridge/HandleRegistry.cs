using System.Collections.Generic;

namespace Evergine.Playground
{
    /// <summary>
    /// Hands out the numbers a script uses to refer to engine objects.
    /// </summary>
    /// <remarks>
    /// The map works both ways so that the same object always comes back with the same number. Without that, a
    /// chain such as <c>new Entity().addComponent(a).addComponent(b)</c> would hand the script a different
    /// number at every step for what is one entity, and comparing two of them would never say they are the same.
    /// </remarks>
    public class HandleRegistry
    {
        private readonly Dictionary<int, object> objects = new Dictionary<int, object>();
        private readonly Dictionary<object, int> handles = new Dictionary<object, int>(ReferenceEqualityComparer.Instance);
        private int next = 1;

        /// <summary>
        /// Gets how many objects the script can currently refer to.
        /// </summary>
        public int Count => this.objects.Count;

        /// <summary>
        /// Gets the handle of an object, giving it one the first time it is seen.
        /// </summary>
        /// <param name="value">The object.</param>
        /// <returns>Its handle.</returns>
        public int GetOrAdd(object value)
        {
            if (this.handles.TryGetValue(value, out int handle))
            {
                return handle;
            }

            handle = this.next++;
            this.objects[handle] = value;
            this.handles[value] = handle;
            return handle;
        }

        /// <summary>
        /// Gets the object behind a handle.
        /// </summary>
        /// <param name="handle">The handle.</param>
        /// <returns>The object.</returns>
        public object Get(int handle)
        {
            if (!this.objects.TryGetValue(handle, out object value))
            {
                throw new ScriptException($"Handle {handle} does not refer to anything. It may come from a previous run of the script.");
            }

            return value;
        }

        /// <summary>
        /// Forgets a handle. The object itself is untouched.
        /// </summary>
        /// <param name="handle">The handle.</param>
        public void Release(int handle)
        {
            if (this.objects.TryGetValue(handle, out object value))
            {
                this.objects.Remove(handle);
                this.handles.Remove(value);
            }
        }

        /// <summary>
        /// Forgets every handle.
        /// </summary>
        public void Clear()
        {
            this.objects.Clear();
            this.handles.Clear();
        }
    }
}
