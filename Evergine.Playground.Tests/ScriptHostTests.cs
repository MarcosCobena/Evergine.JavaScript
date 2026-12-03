using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json.Nodes;
using Evergine.Framework;
using Xunit;

namespace Evergine.Playground.Tests
{
    public class ScriptHostTests
    {
        private const string Vector3Json = "{\"$s\":\"Evergine.Mathematics.Vector3\",\"v\":{\"x\":1,\"y\":2,\"z\":3}}";

        private readonly RecordingCallbacks callbacks = new RecordingCallbacks();
        private readonly List<Scene> navigated = new List<Scene>();
        private readonly ScriptHost host;

        public ScriptHostTests()
        {
            this.host = new ScriptHost(this.callbacks, this.navigated.Add, ScriptHost.DefaultAssemblies.Append(typeof(ScriptHostTests).Assembly));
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
        public void Describe_Entity_ListsAddComponentAsAMethod()
        {
            JsonNode description = Value(this.host.Describe("Entity"));

            Assert.Equal("m", (string)description["members"]["addComponent"]);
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
        public void Reset_NavigatesToAPlaygroundScene()
        {
            this.host.Reset();

            Assert.IsType<PlaygroundScene>(this.navigated.Single());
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
            public void SceneCreated(string sceneJson)
            {
            }

            public void BehaviorEvent(int scriptId, string eventName, double seconds)
            {
            }
        }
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
}

namespace Evergine.Playground.Tests.Other
{
    public static class Ambiguous
    {
        public static int Value => 2;
    }
}
