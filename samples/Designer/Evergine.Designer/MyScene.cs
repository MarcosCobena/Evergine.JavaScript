using System;
using Evergine.Common.Graphics;
using Evergine.Components.Graphics3D;
using Evergine.Framework;
using Evergine.Framework.Graphics;
using Evergine.Framework.Services;
using Evergine.Mathematics;

namespace Evergine.Designer
{
    public class MyScene : Scene
    {
        /// <summary>
        /// Gets or sets what to do once the scene's entities exist and more can be added, such as handing the scene to
        /// a script.
        /// </summary>
        public Action<Scene> Created { get; set; }

        public override void RegisterManagers()
        {
            base.RegisterManagers();
        }

        protected override void CreateScene()
        {
            this.Created?.Invoke(this);
        }
    }
}
