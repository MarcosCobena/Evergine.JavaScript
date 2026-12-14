namespace Evergine.JavaScript
{
    /// <summary>
    /// The engine side of an object written in the script, which the script knows by a number of its own.
    /// </summary>
    public interface IScriptObject
    {
        /// <summary>
        /// Gets the number the script gave the object.
        /// </summary>
        int ScriptId { get; }
    }
}
