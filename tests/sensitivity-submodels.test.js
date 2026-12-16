"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createSensitivityAnalysisCore } = require("../sensitivity-analysis-core.js");
const root = path.join(__dirname, "..");
const clone = (value) => JSON.parse(JSON.stringify(value));
const context = vm.createContext({ window: {} });
for (const file of ["graph-functions.js", "semantic.js", "runtime-core.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: file });
}
// Use the application's input-binding implementation, including its reset of
// external values at each child evaluation.
context.getModelNodeByName = (model, name) => model.nodes.find((node) => node.name === name);
const widgets = fs.readFileSync(path.join(root, "widgets.js"), "utf8");
vm.runInContext(widgets.slice(widgets.indexOf("function resetModelExternalValues("), widgets.indexOf("function canvasThemePalette(")), context);
const templates = new Map();
const runtime = context.STGraphXRuntimeCore.createRuntimeCore({
  t: (key) => key,
  semantics: context.window.GraphSemantics,
  deepClone: clone,
  localFunctionsForSemantics: () => [],
  globalParameterNodesForModel: () => [],
  referencedGlobalParameterNodesForTarget: () => [],
  isStateNode: (node) => node.shape === "rect",
  isSubmodelNode: (node) => node.shape === "submodel",
  isNetLogoPath: () => false,
  getModelNodeById: (model, id) => model.nodes.find((node) => node.id === id),
  normalizeSubmodelPath: (value) => value,
  normalizeReadDataPath: (value) => value,
  parseModelPropertyStoredValue: (value) => value,
  serializeModelPropertyStoredValue: String,
  parseNodePropertyStoredValue: (value) => value,
  serializeNodePropertyStoredValue: String,
  submodelBindingReferences: () => new Map(),
  getSubmodelTemplate: (name) => templates.get(name),
  applyRuntimeModelInputOverrides: context.applyRuntimeModelInputOverrides,
});
const core = createSensitivityAnalysisCore({
  cloneRuntimeModel: runtime.cloneRuntimeModel,
  initializeStateNodesForModel: runtime.initializeStateNodesForModel,
  promotePendingStateNodesForModel: runtime.promotePendingStateNodesForModel,
  evaluateModelAtTimeRecursive: runtime.evaluateModelAtTimeRecursive,
  getSubmodelTemplate: (name) => templates.get(name),
});
function node(id, name, shape, valueExpression = "", extra = {}) {
  return {
    id, name, shape, valueExpression, properties: [],
    computedValue: null, computedError: "", pendingStateValue: null, pendingStateError: "",
    externalValueEnabled: false, externalValue: null, ...extra,
  };
}
function model(nodes, edges) {
  return { nodes, edges, properties: [], execution: { t0: 0, t1: 2, dt: 1 }, __readDataCache: {} };
}
const leaf = model([
  node(1, "gain", "diamond", "2"),
  node(2, "total", "rect", "this+gain", { initialStateExpression: "gain", output: true }),
], [{ from: 1, to: 2 }]);
templates.set("leaf.json", leaf);
const main = model([
  node(1, "gain", "diamond", "7"),
  node(2, "Kitchen", "submodel", "", { modelPath: "leaf.json", inputBindings: { gain: "3" } }),
  node(3, "Bar", "submodel", "", { modelPath: "leaf.json", inputBindings: { gain: "4" } }),
  node(4, "result", "ellipse", "Kitchen.total+Bar.total+gain", { output: true }),
], [{ from: 1, to: 4 }, { from: 2, to: 4 }, { from: 3, to: 4 }]);
// Simulate analysis opened after a previous run. These values must not leak
// into the next sample, or be changed on the live model.
main.nodes[1].__runtimeSubmodel = clone(leaf);
main.nodes[1].__runtimeSubmodelPath = "leaf.json";
main.nodes[1].__runtimeSubmodel.execution.currentTime = 2;
main.nodes[1].__runtimeSubmodel.nodes[1].computedValue = 999;
const before = JSON.stringify(main);
const templateBefore = JSON.stringify(leaf);
assert.deepEqual(core.sensitivityInputs(main).map((input) => input.name), ["gain", "Kitchen.gain", "Bar.gain"]);
const options = { outputName: "result", min: 0, max: 2, samples: 3 };
function results(inputName, expected) {
  const result = core.runSensitivity(main, { ...options, inputName });
  assert.equal(result.ok, true);
  assert.deepEqual(result.rows.map((row) => row.error), ["", "", ""]);
  assert.deepEqual(result.rows.map((row) => row.outputValue), expected);
  assert.equal(JSON.stringify(main), before);
  assert.equal(JSON.stringify(leaf), templateBefore);
}
results("Kitchen.gain", [19, 22, 25]);
results("Bar.gain", [16, 19, 22]);
results("gain", [21, 22, 23]);
results("Kitchen.gain", [19, 22, 25]);

const outer = model([
  node(1, "Mixer", "submodel", "", { modelPath: "leaf.json", inputBindings: { gain: "5" } }),
  node(2, "total", "ellipse", "Mixer.total", { output: true }),
], [{ from: 1, to: 2 }]);
templates.set("outer.json", outer);
main.nodes[1].modelPath = "outer.json";
main.nodes[2].modelPath = "outer.json";
main.nodes[1].inputBindings = {};
main.nodes[2].inputBindings = {};
assert.deepEqual(core.sensitivityInputs(main).map((input) => input.name), ["gain", "Kitchen.Mixer.gain", "Bar.Mixer.gain"]);
const nestedBefore = JSON.stringify(main);
const outerBefore = JSON.stringify(outer);
const nested = core.runSensitivity(main, { ...options, inputName: "Kitchen.Mixer.gain" });
assert.equal(nested.ok, true);
assert.deepEqual(nested.rows.map((row) => row.error), ["", "", ""]);
assert.deepEqual(nested.rows.map((row) => row.outputValue), [22, 25, 28]);
assert.equal(JSON.stringify(main), nestedBefore);
assert.equal(JSON.stringify(outer), outerBefore);
assert.equal(JSON.stringify(leaf), templateBefore);
assert.equal(core.runSensitivity(main, { ...options, inputName: "Kitchen.unknown" }).error, "selection");

// Exposed algebraic inputs in submodels use the same per-instance routing.
leaf.nodes[0].shape = "ellipse";
leaf.nodes[0].input = true;
const algebraic = core.runSensitivity(main, { ...options, inputName: "Kitchen.Mixer.gain" });
assert.equal(algebraic.ok, true);
assert.deepEqual(algebraic.rows.map((row) => row.outputValue), [22, 25, 28]);

// A malformed recursive template must not recurse indefinitely in the selector.
outer.nodes.push(node(3, "Loop", "submodel", "", { modelPath: "outer.json" }));
assert.equal(core.sensitivityInputs(main).length, 3);
console.log("sensitivity-submodels.test.js: ok");

// Exercise the Scenario Manager's capture, edit, apply and JSON normalization
// against the same real runtime and two instances of the same nested template.
(async () => {
  outer.nodes.pop();
  leaf.nodes[0].shape = "diamond";
  leaf.nodes[0].input = false;
  main.widgets = [{ type: "slider", source: "gain", value: 7 }];
  main.scenarios = [];
  main.submodelScenarioValues = [];
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.events = {}; }
    append(...children) { this.children.push(...children); }
    appendChild(child) { this.children.push(child); }
    setAttribute() {}
    addEventListener(event, callback) { this.events[event] = callback; }
    focus() {}
    remove() {}
    querySelectorAll() { return this.all().filter((element) => element.tag === "input" && element.dataset.nodeName); }
    all() { return this.children.flatMap((element) => [element, ...element.all()]); }
  }
  const document = { createElement: (tag) => new Element(tag), body: new Element("body") };
  function reset() {
    runtime.clearRuntimeSubmodelState(main);
    runtime.initializeStateNodesForModel(main, 0, main.execution);
    runtime.evaluateModelAtTimeRecursive(main, 0, { rootExecution: main.execution, stack: [] });
    main.execution.currentTime = null;
  }
  function finalValue() {
    for (let time = 0; time <= 2; time += 1) {
      if (time) runtime.promotePendingStateNodesForModel(main);
      runtime.evaluateModelAtTimeRecursive(main, time, { rootExecution: main.execution, stack: [] });
    }
    assert.equal(main.nodes[3].computedError, "");
    return main.nodes[3].computedValue;
  }
  Object.assign(context, {
    graph: main, sensitivityAnalysisCore: core, document,
    deepClone: (value) => value === undefined ? undefined : clone(value),
    t: (key) => key, modelLoadGeneration: 1,
    runAction: (mutator) => mutator(),
    prepareSubmodelsForExecution: async () => true,
    applyWidgetDrivenNodeValues: () => { main.nodes[0].valueExpression = String(main.widgets[0].value); },
    resetExecution: async () => reset(),
  });
  const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
  vm.runInContext(app.slice(app.indexOf("function normalizeScenarioValues("), app.indexOf("async function openScenarioManager(")), context);
  reset();
  const captured = context.currentScenarioValues();
  assert.deepEqual(Array.from(captured, (value) => value.name), ["gain", "Kitchen.Mixer.gain", "Bar.Mixer.gain"]);
  assert.equal(captured[1].externalValue, 5, "Capture the effective bound input, not its template default");
  let saved;
  context.openScenarioEditor(null, (scenario) => { saved = scenario; });
  const elements = document.body.all();
  const nameInput = elements.find((element) => element.tag === "input" && !element.dataset.nodeName);
  nameInput.value = "Busy kitchen";
  const kitchenInput = elements.find((element) => element.dataset.nodeName === "Kitchen.Mixer.gain");
  assert.equal(kitchenInput.value, "5");
  kitchenInput.value = "4+5";
  elements.find((element) => element.tag === "button" && element.textContent === "action.save").events.click();
  assert.equal(saved.values[1].valueExpression, "4+5");
  assert.equal(saved.values[1].nodeName, "gain");
  assert.deepEqual(Array.from(saved.values[1].instancePath), ["Kitchen", "Mixer"]);
  const leafOriginal = JSON.stringify(leaf);
  const outerOriginal = JSON.stringify(outer);
  const normalized = context.normalizeScenarios(JSON.parse(JSON.stringify([saved])))[0];
  await context.applyScenario(normalized);
  assert.equal(finalValue(), 49);
  assert.equal(JSON.stringify(leaf), leafOriginal);
  assert.equal(JSON.stringify(outer), outerOriginal);
  assert.equal(context.currentScenarioValues()[1].valueExpression, "4+5");

  // Reload the persisted active values, clear live child state and rerun.
  main.submodelScenarioValues = context.normalizeScenarioValues(JSON.parse(JSON.stringify(main.submodelScenarioValues)));
  reset();
  assert.equal(finalValue(), 49);
  const sweep = core.runSensitivity(main, { ...options, inputName: "Kitchen.Mixer.gain" });
  assert.deepEqual(sweep.rows.map((row) => row.outputValue), [22, 25, 28], "Sensitivity values override the active scenario only in sample copies");
  assert.equal(main.submodelScenarioValues[0].valueExpression, "4+5");

  // Existing root-only scenarios remain valid and clear the previous child configuration.
  await context.applyScenario({ values: [{ name: "gain", valueExpression: "8", externalValue: null, widgetValue: 8 }] });
  assert.equal(finalValue(), 38);
  assert.equal(main.widgets[0].value, 8);
  assert.equal(main.submodelScenarioValues.length, 0);
  console.log("scenario submodel integration tests passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
