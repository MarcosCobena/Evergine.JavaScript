using System;
using Evergine.Common.Graphics;
using Evergine.Mathematics;

namespace Evergine.JavaScript.TestHost
{
    /// <summary>
    /// A bit of everything a script can find in a C# type, for the tests to reach.
    /// </summary>
    public class Gadget
    {
        /// <summary>
        /// Initializes a new instance of the <see cref="Gadget"/> class.
        /// </summary>
        public Gadget()
        {
        }

        /// <summary>
        /// Initializes a new instance of the <see cref="Gadget"/> class.
        /// </summary>
        /// <param name="name">Its name.</param>
        public Gadget(string name)
        {
            this.Name = name;
        }

        /// <summary>
        /// Raised by <see cref="Measure"/>.
        /// </summary>
        public event EventHandler<Reading> Measured;

        /// <summary>
        /// Raised by <see cref="Ping"/>, with no arguments.
        /// </summary>
        public event Action Pinged;

        /// <summary>
        /// Gets or sets a gadget everyone can reach.
        /// </summary>
        public static Gadget Shared { get; set; }

        /// <summary>
        /// Gets or sets a number everyone can reach.
        /// </summary>
        public static int Counter { get; set; }

        /// <summary>
        /// Gets or sets its name.
        /// </summary>
        public string Name { get; set; }

        /// <summary>
        /// Gets or sets its size.
        /// </summary>
        public double Size { get; set; }

        /// <summary>
        /// Gets or sets a value indicating whether it is on.
        /// </summary>
        public bool IsOn { get; set; }

        /// <summary>
        /// Gets or sets a Vector2.
        /// </summary>
        public Vector2 Offset { get; set; }

        /// <summary>
        /// Gets or sets a Vector3.
        /// </summary>
        public Vector3 Position { get; set; }

        /// <summary>
        /// Gets or sets a Vector4.
        /// </summary>
        public Vector4 Corner { get; set; }

        /// <summary>
        /// Gets or sets a Quaternion.
        /// </summary>
        public Quaternion Orientation { get; set; }

        /// <summary>
        /// Gets or sets a Color.
        /// </summary>
        public Color Tint { get; set; }

        /// <summary>
        /// Gets or sets a struct the script has no class for.
        /// </summary>
        public Reading Last { get; set; }

        /// <summary>
        /// Gets or sets a struct with fields, which the script has no class for either.
        /// </summary>
        public Range Limits { get; set; }

        /// <summary>
        /// Gets or sets another gadget.
        /// </summary>
        public Gadget Partner { get; set; }

        /// <summary>
        /// Doubles a number.
        /// </summary>
        /// <param name="value">The number.</param>
        /// <returns>Its double.</returns>
        public static double Twice(double value) => value * 2;

        /// <summary>
        /// Raises <see cref="Measured"/>.
        /// </summary>
        /// <param name="value">What was measured.</param>
        public void Measure(double value) => this.Measured?.Invoke(this, new Reading(value, this));

        /// <summary>
        /// Raises <see cref="Pinged"/>.
        /// </summary>
        public void Ping() => this.Pinged?.Invoke();

        /// <summary>
        /// Halves a number.
        /// </summary>
        /// <param name="value">The number.</param>
        /// <param name="half">Its half, rounded down.</param>
        /// <returns><c>true</c> when the number is even.</returns>
        public bool TryHalf(int value, out int half)
        {
            half = value / 2;
            return value % 2 == 0;
        }

        /// <summary>
        /// Describes the gadget.
        /// </summary>
        /// <param name="prefix">What goes first.</param>
        /// <returns>The description.</returns>
        public string Describe(string prefix) => $"{prefix} {this.Name}";
    }

    /// <summary>
    /// What <see cref="Gadget.Measured"/> carries.
    /// </summary>
    public readonly struct Reading
    {
        /// <summary>
        /// Initializes a new instance of the <see cref="Reading"/> struct.
        /// </summary>
        /// <param name="value">The value.</param>
        /// <param name="source">The gadget that measured it.</param>
        public Reading(double value, Gadget source)
        {
            this.Value = value;
            this.Source = source;
        }

        /// <summary>
        /// Gets the value.
        /// </summary>
        public double Value { get; }

        /// <summary>
        /// Gets the gadget that measured it.
        /// </summary>
        public Gadget Source { get; }
    }

    /// <summary>
    /// A struct made of public fields.
    /// </summary>
    public struct Range
    {
        /// <summary>
        /// The lower end.
        /// </summary>
        public double Min;

        /// <summary>
        /// The upper end.
        /// </summary>
        public double Max;
    }

    /// <summary>
    /// Methods with the same name, told apart by their arguments.
    /// </summary>
    public static class Overloads
    {
        /// <summary>
        /// Picks the overload for a number.
        /// </summary>
        /// <param name="value">The number.</param>
        /// <returns>Which overload ran.</returns>
        public static string Pick(int value) => "int";

        /// <summary>
        /// Picks the overload for a text.
        /// </summary>
        /// <param name="value">The text.</param>
        /// <returns>Which overload ran.</returns>
        public static string Pick(string value) => "string";

        /// <summary>
        /// Picks the overload for a gadget.
        /// </summary>
        /// <param name="value">The gadget.</param>
        /// <returns>Which overload ran.</returns>
        public static string Pick(Gadget value) => "gadget";

        /// <summary>
        /// Names a type argument.
        /// </summary>
        /// <typeparam name="T">The type.</typeparam>
        /// <returns>Its name.</returns>
        public static string NameOf<T>() => typeof(T).Name;

        /// <summary>
        /// Gives the number of a day.
        /// </summary>
        /// <param name="day">The day, by name.</param>
        /// <returns>Its number.</returns>
        public static int Day(DayOfWeek day) => (int)day;

        /// <summary>
        /// Always fails.
        /// </summary>
        public static void Fail() => throw new InvalidOperationException("broken on purpose");
    }

    /// <summary>
    /// A type the script can name.
    /// </summary>
    public class Widget
    {
        /// <summary>
        /// Gets its size.
        /// </summary>
        public int Size => 3;
    }

    /// <summary>
    /// Makes widgets of a type the script cannot name.
    /// </summary>
    public static class Widgets
    {
        /// <summary>
        /// Makes a widget.
        /// </summary>
        /// <returns>The widget.</returns>
        public static Widget Make() => new HiddenWidget();

        private class HiddenWidget : Widget
        {
        }
    }

    /// <summary>
    /// A short name two types share.
    /// </summary>
    public static class Twin
    {
        /// <summary>
        /// Gets which one this is.
        /// </summary>
        public static int Value => 1;
    }
}

namespace Evergine.JavaScript.TestHost.Other
{
    /// <summary>
    /// A short name two types share.
    /// </summary>
    public static class Twin
    {
        /// <summary>
        /// Gets which one this is.
        /// </summary>
        public static int Value => 2;
    }
}
