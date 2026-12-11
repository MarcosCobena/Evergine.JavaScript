using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json.Nodes;
using Evergine.Common.Graphics;
using Evergine.Framework;
using Evergine.Mathematics;
using Xunit;

namespace Evergine.JavaScript.Tests
{
    public class ScriptHostTests
    {
        private const string Vector3Json = "{\"$s\":\"Evergine.Mathematics.Vector3\",\"v\":{\"x\":1,\"y\":2,\"z\":3}}";

        private readonly RecordingCallbacks callbacks = new RecordingCallbacks();
        private readonly List<Action<Scene>> requestedScenes = new List<Action<Scene>>();
        private readonly ScriptHost host;

        public ScriptHostTests()
        {
            this.host = new ScriptHost(this.callbacks, this.requestedScenes.Add, ScriptHost.DefaultAssemblies.Append(typeof(ScriptHostTests).Assembly));
        }

        [Fact]
        public void Create_WithShortName_CreatesTheEngineType()
        {
            JsonNode transform = Value(this.host.Create("Transform3D", null, null));

            Assert.Equal("Evergine.Framework.Graphics.Transform3D", (string)transform["$t"]);
        }

        [Fact]
        public void Create_WithInitializer_SetsTheMembers()
        {
            int transform = Handle(this.host.Create("Transform3D", "[]", "{\"localPosition\":" + Vector3Json + "}"));

            JsonNode position = Value(this.host.Get(transform, "localPosition"));

            Assert.Equal(2, (double)position["v"]["y"]);
        }

        [Fact]
        public void Create_WithConstructorArguments_PassesThem()
        {
            int entity = Handle(this.host.Create("Entity", "[\"cube\"]", null));

            JsonNode name = Value(this.host.Get(entity, "name"));

            Assert.Equal("cube", (string)name);
        }

        [Fact]
        public void Create_AnAbstractType_ReportsAnError()
        {
            JsonNode answer = JsonNode.Parse(this.host.Create("Component", null, null));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void Set_WithAPlainObject_AssignsTheStruct()
        {
            int transform = Handle(this.host.Create("Transform3D", null, null));

            this.host.Set(transform, "localScale", "{\"x\":4,\"y\":5,\"z\":6}");
            JsonNode scale = Value(this.host.Get(transform, "localScale"));

            Assert.Equal(4, (double)scale["v"]["x"]);
        }

        [Fact]
        public void Set_AReadOnlyProperty_ReportsAnError()
        {
            int entity = Handle(this.host.Create("Entity", null, null));

            JsonNode answer = JsonNode.Parse(this.host.Set(entity, "entityPath", "\"somewhere\""));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void Get_AnUnknownMember_ReportsAnError()
        {
            int entity = Handle(this.host.Create("Entity", null, null));

            JsonNode answer = JsonNode.Parse(this.host.Get(entity, "doesNotExist"));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void Get_AStaleHandle_ReportsAnError()
        {
            JsonNode answer = JsonNode.Parse(this.host.Get(12345, "name"));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void Call_AddComponent_ReturnsTheSameEntity()
        {
            int entity = Handle(this.host.Create("Entity", null, null));
            int transform = Handle(this.host.Create("Transform3D", null, null));

            int returned = Handle(this.host.Call(entity, "addComponent", $"[{{\"$h\":{transform}}}]"));

            Assert.Equal(entity, returned);
        }

        [Fact]
        public void Call_WithATypeToken_FindsTheComponent()
        {
            int entity = Handle(this.host.Create("Entity", null, null));
            int transform = Handle(this.host.Create("Transform3D", null, null));
            this.host.Call(entity, "addComponent", $"[{{\"$h\":{transform}}}]");

            int found = Handle(this.host.Call(entity, "findComponent", "[{\"$type\":\"Transform3D\"}]"));

            Assert.Equal(transform, found);
        }

        [Fact]
        public void Call_WithAGuidText_PrefersTheGuidOverload()
        {
            JsonNode picked = Value(this.host.CallStatic(typeof(Overloads).FullName, "pick", "[\"02181b63-5a0e-46d1-9208-d92376ae33fb\"]"));

            Assert.Equal("guid", (string)picked);
        }

        [Fact]
        public void Call_WithPlainText_PicksTheStringOverload()
        {
            JsonNode picked = Value(this.host.CallStatic(typeof(Overloads).FullName, "pick", "[\"Content/model.glb\"]"));

            Assert.Equal("string", (string)picked);
        }

        [Fact]
        public void Call_AGenericMethodWithATypeToken_BindsTheTypeArgument()
        {
            JsonNode picked = Value(this.host.CallStatic(typeof(Overloads).FullName, "nameOf", "[{\"$type\":\"Transform3D\"}]"));

            Assert.Equal("Transform3D", (string)picked);
        }

        [Fact]
        public void Call_WithAnEnumName_ConvertsIt()
        {
            JsonNode picked = Value(this.host.CallStatic(typeof(Overloads).FullName, "day", "[\"Friday\"]"));

            Assert.Equal(5, (double)picked);
        }

        [Fact]
        public void Call_AMethodThatThrows_ReportsItsMessage()
        {
            JsonNode answer = JsonNode.Parse(this.host.CallStatic(typeof(Overloads).FullName, "fail", "[]"));

            Assert.Contains("broken on purpose", (string)answer["error"]);
        }

        [Fact]
        public void GetStatic_AColor_ReturnsItsChannels()
        {
            JsonNode red = Value(this.host.GetStatic("Evergine.Common.Graphics.Color", "Red"));

            Assert.Equal(255, (double)red["v"]["r"]);
        }

        [Fact]
        public void GetStatic_AnAmbiguousShortName_ReportsAnError()
        {
            JsonNode answer = JsonNode.Parse(this.host.GetStatic("Ambiguous", "value"));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void Get_AMemberInAnotherCase_FindsTheSameMember()
        {
            int entity = Handle(this.host.Create("Entity", "[\"cube\"]", null));
            this.host.Get(entity, "name");

            JsonNode name = Value(this.host.Get(entity, "NAME"));

            Assert.Equal("cube", (string)name);
        }

        [Fact]
        public void Set_AValueOfTheWrongType_NamesTheMember()
        {
            int transform = Handle(this.host.Create("Transform3D", null, null));

            JsonNode answer = JsonNode.Parse(this.host.Set(transform, "localScale", "\"big\""));

            Assert.StartsWith("Transform3D.LocalScale expects Vector3", (string)answer["error"]);
        }

        [Fact]
        public void SetStruct_AVector3_AssignsIt()
        {
            int transform = Handle(this.host.Create("Transform3D", null, null));

            this.host.SetStruct(transform, "localScale", "Evergine.Mathematics.Vector3", new double[] { 4, 5, 6 });
            JsonNode scale = Value(this.host.Get(transform, "localScale"));

            Assert.Equal(6, (double)scale["v"]["z"]);
        }

        [Fact]
        public void SetStruct_AStructOfTheWrongType_NamesTheMember()
        {
            int transform = Handle(this.host.Create("Transform3D", null, null));

            JsonNode answer = JsonNode.Parse(this.host.SetStruct(transform, "localScale", "Evergine.Common.Graphics.Color", new double[] { 1, 2, 3, 4 }));

            Assert.StartsWith("Transform3D.LocalScale expects Vector3", (string)answer["error"]);
        }

        [Fact]
        public void SetStruct_AColorWithAFraction_ReportsAnError()
        {
            int camera = Handle(this.host.Create("Camera3D", null, null));

            JsonNode answer = JsonNode.Parse(this.host.SetStruct(camera, "backgroundColor", "Evergine.Common.Graphics.Color", new double[] { 0.5, 0, 0, 255 }));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void SetNumber_AssignsTheMember()
        {
            int camera = Handle(this.host.Create("Camera3D", null, null));

            this.host.SetNumber(camera, "fieldOfView", 0.5);
            JsonNode fieldOfView = Value(this.host.Get(camera, "fieldOfView"));

            Assert.Equal(0.5, (double)fieldOfView);
        }

        [Fact]
        public void SetNumber_ToAText_ReportsAnError()
        {
            int entity = Handle(this.host.Create("Entity", null, null));

            JsonNode answer = JsonNode.Parse(this.host.SetNumber(entity, "name", 3));

            Assert.StartsWith("Entity.Name expects String", (string)answer["error"]);
        }

        [Fact]
        public void SetBoolean_AssignsTheMember()
        {
            int entity = Handle(this.host.Create("Entity", null, null));

            this.host.SetBoolean(entity, "isEnabled", false);
            JsonNode enabled = Value(this.host.Get(entity, "isEnabled"));

            Assert.False((bool)enabled);
        }

        [Fact]
        public void SetStatic_AVector4_AssignsEveryComponent()
        {
            this.host.SetStatic(typeof(Values).FullName, "corner", "{\"$s\":\"Evergine.Mathematics.Vector4\",\"v\":{\"x\":1,\"y\":2,\"z\":3,\"w\":4}}");

            Assert.Equal(new Vector4(1, 2, 3, 4), Values.Corner);
        }

        [Fact]
        public void SetStatic_AColor_AssignsEveryChannel()
        {
            this.host.SetStatic(typeof(Values).FullName, "tint", "{\"$s\":\"Evergine.Common.Graphics.Color\",\"v\":{\"r\":10,\"g\":20,\"b\":30,\"a\":40}}");

            Assert.Equal(new Color(10, 20, 30, 40), Values.Tint);
        }

        [Fact]
        public void SetStatic_AColorWithAFraction_ReportsAnError()
        {
            JsonNode answer = JsonNode.Parse(this.host.SetStatic(typeof(Values).FullName, "tint", "{\"$s\":\"Evergine.Common.Graphics.Color\",\"v\":{\"r\":0.5}}"));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void SetStatic_AVectorWithAnUnknownField_ReportsAnError()
        {
            JsonNode answer = JsonNode.Parse(this.host.SetStatic(typeof(Values).FullName, "corner", "{\"$s\":\"Evergine.Mathematics.Vector4\",\"v\":{\"q\":1}}"));

            Assert.Contains("no field called 'q'", (string)answer["error"]);
        }

        [Fact]
        public void Describe_Entity_ListsAddComponentAsAMethod()
        {
            JsonNode description = Value(this.host.Describe("Entity"));

            Assert.Equal("m", (string)description["members"]["addComponent"]);
        }

        [Fact]
        public void Call_AMethodWithAnOutParameter_ReturnsTheResultAndTheOutValue()
        {
            int gadget = Handle(this.host.Create(typeof(Gadget).FullName, null, null));

            JsonNode answer = Value(this.host.Call(gadget, "tryHalf", "[8]"));

            Assert.True((bool)answer["result"]);
            Assert.Equal(4, (double)answer["half"]);
        }

        [Fact]
        public void Call_AMethodWithAnInParameter_PassesTheArgument()
        {
            JsonNode twice = Value(this.host.CallStatic(typeof(Gadget).FullName, "twice", "[3]"));

            Assert.Equal(6, (double)twice);
        }

        [Fact]
        public void Describe_ATypeWithAnEvent_ListsItAsAnEvent()
        {
            JsonNode description = Value(this.host.Describe(typeof(Gadget).FullName));

            Assert.Equal("e", (string)description["members"]["measured"]);
        }

        [Fact]
        public void Subscribe_WhenTheEventIsRaised_CallsBackWithItsArguments()
        {
            int gadget = Handle(this.host.Create(typeof(Gadget).FullName, null, null));
            Value(this.host.Subscribe(gadget, "measured", 5));

            this.host.Call(gadget, "measure", "[2.5]");

            (int listener, string argsJson) = this.callbacks.Events.Single();
            Assert.Equal(5, listener);
            Assert.Equal(gadget, (int)JsonNode.Parse(argsJson)[0]["$h"]);
        }

        [Fact]
        public void Subscribe_AnEventWithoutArguments_CallsBackWithNone()
        {
            int gadget = Handle(this.host.Create(typeof(Gadget).FullName, null, null));
            Value(this.host.Subscribe(gadget, "pinged", 1));

            this.host.Call(gadget, "ping", "[]");

            Assert.Empty(JsonNode.Parse(this.callbacks.Events.Single().ArgsJson).AsArray());
        }

        [Fact]
        public void Subscribe_AnUnknownEvent_ReportsAnError()
        {
            int gadget = Handle(this.host.Create(typeof(Gadget).FullName, null, null));

            JsonNode answer = JsonNode.Parse(this.host.Subscribe(gadget, "exploded", 1));

            Assert.False((bool)answer["ok"]);
        }

        [Fact]
        public void Event_WithAReadOnlyStructArgument_SendsItsProperties()
        {
            int gadget = Handle(this.host.Create(typeof(Gadget).FullName, null, null));
            this.host.Subscribe(gadget, "measured", 1);

            this.host.Call(gadget, "measure", "[2.5]");

            JsonNode reading = JsonNode.Parse(this.callbacks.Events.Single().ArgsJson)[1]["v"];
            Assert.Equal(2.5, (double)reading["value"]);
            Assert.Equal(gadget, (int)reading["source"]["$h"]);
            Assert.Equal(2.5, (double)reading["where"]["v"]["y"]);
        }

        [Fact]
        public void Unsubscribe_StopsTheCallbacks()
        {
            int gadget = Handle(this.host.Create(typeof(Gadget).FullName, null, null));
            this.host.Subscribe(gadget, "measured", 1);

            Value(this.host.Unsubscribe(1));
            this.host.Call(gadget, "measure", "[1]");

            Assert.Empty(this.callbacks.Events);
        }

        [Fact]
        public void Reset_RemovesEverySubscription()
        {
            var gadget = new Gadget();
            Gadget.Shared = gadget;
            int handle = Handle(this.host.GetStatic(typeof(Gadget).FullName, "shared"));
            this.host.Subscribe(handle, "measured", 1);

            this.host.Reset();
            gadget.Measure(1);

            Assert.Empty(this.callbacks.Events);
        }

        [Fact]
        public void Call_ReturningATypeTheScriptCannotName_SendsItsNearestNameableBase()
        {
            JsonNode widget = Value(this.host.CallStatic(typeof(Widgets).FullName, "make", "[]"));

            Assert.Equal(typeof(Widget).FullName, (string)widget["$t"]);
        }

        [Fact]
        public void CreateBehavior_CarriesTheScriptId()
        {
            JsonNode behavior = Value(this.host.CreateBehavior(7));

            Assert.Equal(7, (int)behavior["$sid"]);
        }

        [Fact]
        public void Reset_ForgetsEveryHandle()
        {
            this.host.Create("Entity", null, null);

            this.host.Reset();

            Assert.Equal(0, this.host.HandleCount);
        }

        [Fact]
        public void Reset_AsksTheApplicationForANewScene()
        {
            this.host.Reset();

            Assert.Single(this.requestedScenes);
        }

        [Fact]
        public void Reset_HandsTheBuiltSceneToTheScript()
        {
            this.host.Reset();
            this.requestedScenes.Single()(new EmptyScene());

            JsonNode scene = JsonNode.Parse(this.callbacks.Scenes.Single());
            Assert.Equal(typeof(EmptyScene).FullName, (string)scene["$t"]);
        }

        [Fact]
        public void Reset_WhenAnotherResetFollows_IgnoresTheSceneOfTheFirst()
        {
            this.host.Reset();
            this.host.Reset();
            this.requestedScenes[0](new EmptyScene());

            Assert.Empty(this.callbacks.Scenes);
        }

        [Fact]
        public void Reset_WhenAnotherResetFollows_HandsTheSceneOfTheLast()
        {
            this.host.Reset();
            this.host.Reset();
            this.requestedScenes[0](new EmptyScene());
            this.requestedScenes[1](new EmptyScene());

            Assert.Single(this.callbacks.Scenes);
        }

        private static JsonNode Value(string answer)
        {
            JsonNode parsed = JsonNode.Parse(answer);
            Assert.True((bool)parsed["ok"], (string)parsed["error"]);
            return parsed["value"];
        }

        private static int Handle(string answer)
        {
            return (int)Value(answer)["$h"];
        }

        private class RecordingCallbacks : IScriptCallbacks
        {
            public List<(int Listener, string ArgsJson)> Events { get; } = new List<(int Listener, string ArgsJson)>();

            public List<string> Scenes { get; } = new List<string>();

            public void SceneCreated(string sceneJson)
            {
                this.Scenes.Add(sceneJson);
            }

            public void BehaviorEvent(int scriptId, string eventName, double seconds)
            {
            }

            public void Event(int listenerId, string argsJson)
            {
                this.Events.Add((listenerId, argsJson));
            }
        }
    }

    public class EmptyScene : Scene
    {
        protected override void CreateScene()
        {
        }
    }

    public static class Values
    {
        public static Vector4 Corner;

        public static Color Tint;
    }

    public static class Overloads
    {
        public static string Pick(Guid id) => "guid";

        public static string Pick(string path) => "string";

        public static string NameOf<T>() => typeof(T).Name;

        public static int Day(DayOfWeek day) => (int)day;

        public static void Fail() => throw new InvalidOperationException("broken on purpose");
    }

    public static class Ambiguous
    {
        public static int Value => 1;
    }

    public class Widget
    {
        public int Size => 3;
    }

    public static class Widgets
    {
        public static Widget Make() => new HiddenWidget();

        private class HiddenWidget : Widget
        {
        }
    }

    public class Gadget
    {
        public event EventHandler<Reading> Measured;

        public event Action Pinged;

        public static Gadget Shared { get; set; }

        public static double Twice(in double value) => value * 2;

        public void Measure(double value) => this.Measured?.Invoke(this, new Reading(value, this));

        public void Ping() => this.Pinged?.Invoke();

        public bool TryHalf(int value, out int half)
        {
            half = value / 2;
            return value % 2 == 0;
        }
    }

    public readonly struct Reading
    {
        public Reading(double value, Gadget source)
        {
            this.Value = value;
            this.Source = source;
        }

        public double Value { get; }

        public Gadget Source { get; }

        public Vector3 Where => new Vector3(0, (float)this.Value, 0);
    }
}

namespace Evergine.JavaScript.Tests.Other
{
    public static class Ambiguous
    {
        public static int Value => 2;
    }
}
