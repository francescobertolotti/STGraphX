/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

const source = fs.readFileSync("widgets.js", "utf8")
  .replace(
    "globalThis.Widgets = {",
    "globalThis.__stepSelectedSlider = stepSelectedSliderFromKeyboard;\nglobalThis.Widgets = {",
  )
  // Rendering needs a browser DOM; it is covered by the widget UI tests. This
  // unit test isolates the selection, stepping and node-value update logic.
  .replace(
    "  renderWidgets();\n  return true;\n}\n\nwindow.addEventListener",
    "  return true;\n}\n\nwindow.addEventListener",
  );
const node = { name: "input", shape: "diamond" };
const slider = { id: 1, type: "slider", source: "input", min: 0, max: 1, step: 0.2, value: 0.4 };
const context = {
  window: { addEventListener() {} },
  document: { activeElement: null, querySelector: () => null },
  graph: { nodes: [node], widgets: [slider], execution: {} },
  ui: { selected: { type: "widget", id: 1 } },
  clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
  sliderBindableNodeNames: () => ["input"],
  canBindSliderToNode: () => true,
  isExecutionFrozen: () => false,
  refreshSidebar() {},
  scheduleFileStatusRefresh() {},
  renderWidgets() {},
};
context.globalThis = context;
vm.runInNewContext(source, context, { filename: "widgets.js" });

assert.strictEqual(context.__stepSelectedSlider("ArrowUp"), true);
assert.strictEqual(slider.value, 0.6);
assert.strictEqual(node.computedValue, 0.6);
assert.strictEqual(context.__stepSelectedSlider("ArrowDown"), true);
assert.strictEqual(slider.value, 0.4);
assert.strictEqual(context.__stepSelectedSlider("ArrowRight"), true);
assert.strictEqual(slider.value, 0.6);
assert.strictEqual(context.__stepSelectedSlider("ArrowLeft"), true);
assert.strictEqual(slider.value, 0.4);
console.log("slider keyboard tests passed");
