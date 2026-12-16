"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createWatchDebuggerCoreHelpers, normalizeBreakpointConfig } = require("../watch-debugger-core.js");
require("../runtime-controller.js");

const context = vm.createContext({ window: {} });
for (const file of ["graph-functions.js", "semantic.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
}
const graph = { nodes: [{ name: "stock", shape: "rect", computedValue: 1, pendingStateValue: 5 }], debug: {} };
const t = (key, values = {}) => `${key} ${JSON.stringify(values)}`;
const core = createWatchDebuggerCoreHelpers({
  getGraph: () => graph,
  semantics: context.window.GraphSemantics,
  isStateNode: (node) => node.shape === "rect",
  buildExecutionGlobals: (time) => ({ time, t0: 0, t1: 10, dt: 1 }),
  t,
});
const condition = (expression, enabled = true) => ({ expression, enabled });
function configure(expressions, mode = "all") {
  graph.debug = { watches: [], breakpointEnabled: true, breakpointMode: mode, breakpoints: expressions };
}

graph.debug = { breakpointEnabled: true, breakpointExpression: "time >= 3" };
assert.equal(core.evaluateBreakpointConditionAtTime(2).hit, false);
assert.equal(core.evaluateBreakpointConditionAtTime(3).hit, true);
assert.deepEqual(graph.debug.breakpoints, [condition("time >= 3")]);
configure([condition("time == 1"), condition("time == 2")]);
assert.equal(core.evaluateBreakpointConditionAtTime(1).hit, false);
assert.equal(core.evaluateBreakpointConditionAtTime(2).hit, false, "AND conditions must hold in the same step, not latch across steps");
configure([condition("time >= 2"), condition("time >= 4")]);
assert.equal(core.evaluateBreakpointConditionAtTime(2).hit, false);
assert.equal(core.evaluateBreakpointConditionAtTime(4).hit, true);
graph.debug.breakpointMode = "any";
assert.equal(core.evaluateBreakpointConditionAtTime(2).hit, true);
assert.deepEqual(core.evaluateBreakpointConditionAtTime(2).matches, [0]);
configure([condition("stock == 5"), condition("invalid !!!", false)]);
assert.equal(core.validateBreakpoints().ok, true);
assert.equal(core.evaluateBreakpointConditionAtTime(0).hit, true, "Preserve the pending-state context used by legacy breakpoints");
graph.debug.breakpoints[1].enabled = true;
assert.equal(core.validateBreakpoints().ok, false);
assert.equal(core.validateBreakpoints().index, 1);
assert.equal(core.evaluateBreakpointConditionAtTime(0).invalid, true);
graph.debug.breakpointMode = "any";
assert.equal(core.evaluateBreakpointConditionAtTime(0).invalid, true, "A true condition must not hide another active condition's error");
graph.debug.breakpointEnabled = false;
assert.equal(core.validateBreakpoints().ok, true);
assert.equal(core.evaluateBreakpointConditionAtTime(0).hit, false);
configure([condition("", false)]);
assert.equal(core.evaluateBreakpointConditionAtTime(0).hit, false, "No enabled conditions must never trigger AND vacuously");
graph.debug.breakpoints[0].enabled = true;
assert.equal(core.validateBreakpoints().ok, false);
assert.equal(core.evaluateBreakpointConditionAtTime(0).invalid, true);
configure([]);
graph.debug.breakpointExpression = "time > 0";
assert.deepEqual(core.ensureDebugConfig().breakpoints, [], "Deleting all conditions must not resurrect the legacy field");
configure([condition("time > 1"), condition("time < 7", false)], "any");
const saved = JSON.stringify(core.sanitizeDebugConfig());
graph.debug = JSON.parse(saved);
assert.equal(core.evaluateBreakpointConditionAtTime(2).hit, true);
assert.equal(graph.debug.breakpoints[1].enabled, false);
assert.equal(graph.debug.breakpoints[1].expression, "time < 7");
assert.deepEqual(normalizeBreakpointConfig({ breakpointEnabled: false, breakpointExpression: "time > 2" }).breakpoints, [condition("time > 2")]);

function controllerFor(mode) {
  configure([condition("time >= 2"), condition("time >= 4")], mode);
  const execution = { t0: 0, dt: 1, t1: 10, delayMs: 1, renderEverySteps: 10, currentTime: null };
  let initialized = false;
  let tick;
  let opened = 0;
  const timedState = { timedRunHandle: null, timedStepRunning: false };
  const controller = globalThis.STGraphXRuntimeController.createRuntimeController({
    session: {
      hasInitializedStateSnapshot: () => initialized,
      initializeAt: () => { initialized = true; },
      clearSubmodelState: () => {}, promotePending: () => {},
      evaluateAtTime: () => ({ successCount: 1, errorCount: 0 }),
    },
    getExecution: () => execution, timedState, t,
    enforceStrictDefinitions: () => true,
    ensureBreakpointReady: () => core.validateBreakpoints().ok,
    prepareForExecution: async () => true,
    isExecutionEnded: () => false,
    evaluateBreakpointConditionAtTime: core.evaluateBreakpointConditionAtTime,
    openWatchDebugger: () => { opened += 1; },
    refreshRuntimeView: () => {}, render: () => {}, updateEditingLockUi: () => {},
    setStatusKey: () => {}, setStatus: () => {}, formatNumberValue: String,
    clearVisualHistory: () => {}, clearSimulationHistory: () => {},
    setIntervalFn: (callback) => { tick = callback; return 1; }, clearIntervalFn: () => {},
  });
  return { controller, execution, timedState, tick: () => tick(), opened: () => opened };
}
(async () => {
  for (const [mode, expectedTime] of [["all", 4], ["any", 2]]) {
    const full = controllerFor(mode);
    await full.controller.executeAll();
    assert.equal(full.execution.currentTime, expectedTime);
    assert.equal(full.opened(), 1);
    const timed = controllerFor(mode);
    await timed.controller.toggleTimedExecution();
    await timed.tick();
    assert.equal(timed.execution.currentTime, expectedTime, "A timer batch must stop at the matching step");
    assert.equal(timed.timedState.timedRunHandle, null);
    const manual = controllerFor(mode);
    for (let time = 0; time <= expectedTime; time += 1) {
      const outcome = await manual.controller.executeOneStep();
      assert.equal(outcome.breakpointHit, time === expectedTime);
    }
    assert.equal(manual.execution.currentTime, expectedTime);
  }
  console.log("watch-breakpoints.test.js: ok");
})().catch((error) => { console.error(error); process.exitCode = 1; });
