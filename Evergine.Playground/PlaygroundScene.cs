using System;
using System.Runtime.InteropServices;
using Evergine.Common.Graphics;
using Evergine.Framework;
using Evergine.Framework.Graphics;
using Evergine.Framework.Managers;
using Evergine.Framework.Physics;

namespace Evergine.Playground
{
    /// <summary>
    /// The scene a script builds. It starts empty but for the ambient light, and hands itself to the script at
    /// the point a C# scene would run its own CreateScene.
    /// </summary>
    public class PlaygroundScene : Scene
    {
        private readonly Action<PlaygroundScene> created;

        /// <summary>
        /// Initializes a new instance of the <see cref="PlaygroundScene"/> class.
        /// </summary>
        /// <param name="created">What to do once the managers exist and entities can be added.</param>
        public PlaygroundScene(Action<PlaygroundScene> created)
        {
            this.created = created;
        }

        /// <inheritdoc/>
        /// <remarks>
        /// Bodies, colliders and constraints look for the physics manager when they are attached and do nothing
        /// without one, so every scene gets it, whether or not the script uses physics.
        /// </remarks>
        public override void RegisterManagers()
        {
            base.RegisterManagers();
            this.Managers.AddManager(new PhysicsManager());
        }

        /// <inheritdoc/>
        protected override void CreateScene()
        {
            this.CreateAmbientProbe();
            this.created?.Invoke(this);
        }

        /// <summary>
        /// Gives the scene the environment probe that lit materials expect to sample.
        /// </summary>
        /// <remarks>
        /// On the web only the effect permutations exported with the content exist, and the one every profile has
        /// is lit plus IBL. IBL samples two cube maps, and without a probe there are none to sample. A script has
        /// no way to make a cube map from pixels, so the scene provides a tiny one with a single ambient colour,
        /// the same way the physics samples do.
        /// </remarks>
        private void CreateAmbientProbe()
        {
            GraphicsContext graphics = (this.Managers.RenderManager as RenderManager)?.GraphicsContext;

            if (graphics == null)
            {
                return;
            }

            var description = new TextureDescription()
            {
                Type = TextureType.TextureCube,
                Format = PixelFormat.R8G8B8A8_UNorm,
                Width = 1,
                Height = 1,
                Depth = 1,
                ArraySize = 6,
                Flags = TextureFlags.ShaderResource,
                CpuAccess = ResourceCpuAccess.None,
                MipLevels = 1,
                Usage = ResourceUsage.Default,
                SampleCount = TextureSampleCount.None,
            };

            byte[] ambient = new byte[] { 38, 40, 46, 255 };
            GCHandle pinned = GCHandle.Alloc(ambient, GCHandleType.Pinned);

            try
            {
                var faces = new DataBox[6];

                for (int face = 0; face < faces.Length; face++)
                {
                    faces[face] = new DataBox(pinned.AddrOfPinnedObject(), 4, 4);
                }

                this.Managers.EnvironmentManager.IBLReflectionProbe = new ReflectionProbe()
                {
                    IBLRadianceTexture = graphics.Factory.CreateTexture(faces, ref description),
                    IBLIrradianceTexture = graphics.Factory.CreateTexture(faces, ref description),
                };
            }
            finally
            {
                pinned.Free();
            }
        }
    }
}
