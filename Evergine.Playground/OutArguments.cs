using System.Collections.Generic;
using System.Reflection;

namespace Evergine.Playground
{
    /// <summary>
    /// What a call to a method with <c>out</c> or <c>ref</c> parameters gives back to the script.
    /// </summary>
    /// <remarks>
    /// JavaScript has no way to pass a variable by reference, so the script leaves <c>out</c> parameters out of
    /// the call and receives them next to the returned value, by parameter name:
    /// <c>const { result, hit } = physics.rayCast(origin, direction, 50);</c> stands for
    /// <c>bool result = physics.RayCast(origin, direction, 50, out RayCastHit hit);</c>.
    /// </remarks>
    public sealed class OutArguments
    {
        /// <summary>
        /// Initializes a new instance of the <see cref="OutArguments"/> class.
        /// </summary>
        /// <param name="result">What the method returned.</param>
        /// <param name="parameters">The parameters of the method.</param>
        /// <param name="arguments">The arguments after the call, which hold what the method wrote.</param>
        public OutArguments(object result, IReadOnlyList<ParameterInfo> parameters, IReadOnlyList<object> arguments)
        {
            this.Result = result;

            for (int i = 0; i < parameters.Count; i++)
            {
                if (IsOutput(parameters[i]))
                {
                    this.Values.Add(new KeyValuePair<string, object>(parameters[i].Name, arguments[i]));
                }
            }
        }

        /// <summary>
        /// Gets what the method returned.
        /// </summary>
        public object Result { get; }

        /// <summary>
        /// Gets the value of every <c>out</c> and <c>ref</c> parameter after the call, by parameter name.
        /// </summary>
        public List<KeyValuePair<string, object>> Values { get; } = new List<KeyValuePair<string, object>>();

        /// <summary>
        /// Gets a value indicating whether a parameter gives a value back: <c>out</c> and <c>ref</c> do, <c>in</c>
        /// does not.
        /// </summary>
        /// <param name="parameter">The parameter.</param>
        /// <returns><c>true</c> when the caller has to be told what the method wrote to it.</returns>
        public static bool IsOutput(ParameterInfo parameter)
        {
            return parameter.ParameterType.IsByRef && !parameter.IsIn;
        }
    }
}
