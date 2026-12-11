import { DUPLICATE_OFFSET } from "../input/controller";
import { vec3, type Vec3 } from "../math/vector";
import type { Design, Shape } from "../model/design";

type Field = "position" | "rotation" | "size";

const GROUPS: { field: Field; title: string; axes: [keyof Vec3, string][]; step: number }[] = [
  { field: "position", title: "Position", axes: [["x", "X"], ["z", "Z"], ["y", "Elevation"]], step: 0.5 },
  { field: "rotation", title: "Rotation (°)", axes: [["x", "X"], ["y", "Y"], ["z", "Z"]], step: 15 },
  { field: "size", title: "Size", axes: [["x", "Width"], ["z", "Depth"], ["y", "Height"]], step: 0.5 },
];

const round = (value: number): string => String(Math.round(value * 1000) / 1000);

/** Edits the selected shape with plain form fields; the design tells it when the shape changes elsewhere. */
export function createInspector(container: HTMLElement, design: Design): void {
  const empty = document.createElement("p");
  empty.className = "hint";
  empty.textContent = "Select a shape to edit it, or add one from above.";

  const form = document.createElement("form");
  form.className = "inspector";
  form.addEventListener("submit", (event) => event.preventDefault());

  const title = document.createElement("h3");
  form.appendChild(title);

  const inputs: { field: Field; axis: keyof Vec3; input: HTMLInputElement }[] = [];
  for (const group of GROUPS) {
    const fieldset = document.createElement("fieldset");
    fieldset.innerHTML = `<legend>${group.title}</legend>`;
    for (const [axis, label] of group.axes) {
      const wrapper = document.createElement("label");
      wrapper.textContent = label;
      const input = document.createElement("input");
      input.type = "number";
      input.step = String(group.step);
      input.addEventListener("input", () => {
        const shape = design.selected;
        const value = input.valueAsNumber;
        if (!shape || Number.isNaN(value)) {
          return;
        }
        const current = shape[group.field];
        design.update(shape.id, { [group.field]: vec3(axis === "x" ? value : current.x, axis === "y" ? value : current.y, axis === "z" ? value : current.z) });
      });
      wrapper.appendChild(input);
      fieldset.appendChild(wrapper);
      inputs.push({ field: group.field, axis, input });
    }
    form.appendChild(fieldset);
  }

  const colorLabel = document.createElement("label");
  colorLabel.className = "color";
  colorLabel.textContent = "Color";
  const color = document.createElement("input");
  color.type = "color";
  color.addEventListener("input", () => design.selected && design.update(design.selected.id, { color: color.value }));
  colorLabel.appendChild(color);
  form.appendChild(colorLabel);

  const actions = document.createElement("div");
  actions.className = "actions";
  const duplicate = document.createElement("button");
  duplicate.type = "button";
  duplicate.textContent = "Duplicate";
  duplicate.title = "Ctrl+D";
  duplicate.addEventListener("click", () => design.selected && design.duplicate(design.selected.id, DUPLICATE_OFFSET));
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "danger";
  remove.textContent = "Delete";
  remove.title = "Delete";
  remove.addEventListener("click", () => design.selected && design.remove(design.selected.id));
  actions.append(duplicate, remove);
  form.appendChild(actions);

  container.append(empty, form);

  const show = (shape: Shape | null) => {
    empty.hidden = shape !== null;
    form.hidden = shape === null;
    if (!shape) {
      return;
    }
    title.textContent = shape.kind[0].toUpperCase() + shape.kind.slice(1);
    for (const { field, axis, input } of inputs) {
      if (document.activeElement !== input) {
        input.value = round(shape[field][axis]);
      }
    }
    if (document.activeElement !== color) {
      color.value = shape.color;
    }
  };

  design.subscribe((event) => {
    if (event.type === "selected" || (event.type === "updated" && event.shape.id === design.selected?.id)) {
      show(design.selected);
    }
  });
  show(null);
}
