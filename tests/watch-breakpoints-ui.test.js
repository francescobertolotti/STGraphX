"use strict";
const assert = require("node:assert/strict");
const { createWatchDebuggerCoreHelpers } = require("../watch-debugger-core.js");
const { createWatchDebuggerUiHelpers } = require("../watch-debugger-ui.js");

class Element {
  constructor(tag = "div") {
    this.tag = tag; this.children = []; this.events = {};
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
      contains: (name) => classes.has(name),
    };
  }
  set innerHTML(_value) { this.children = []; }
  append(...children) { this.children.push(...children); }
  appendChild(child) { this.append(child); }
  addEventListener(event, callback) { this.events[event] = callback; }
  setAttribute() {}
  contains(element) { return this === element || this.children.some((child) => child.contains(element)); }
  querySelectorAll() { return this.children.flatMap((child) => [child, ...child.querySelectorAll()]).filter((child) => ["input", "button"].includes(child.tag)); }
}
const originalDocument = global.document;
global.document = { activeElement: null, createElement: (tag) => new Element(tag) };
try {
  let locked = false;
  const graph = { nodes: [], debug: { watches: [], breakpointEnabled: true, breakpoints: [
    { enabled: true, expression: "time > 1" }, { enabled: false, expression: "broken !!!" },
  ] } };
  const core = createWatchDebuggerCoreHelpers({ getGraph: () => graph });
  const list = new Element();
  const add = new Element("button");
  const mode = new Element("select");
  const beforeChanges = [];
  const mutate = (callback) => {
    beforeChanges.push(JSON.stringify(graph.debug));
    callback(core.ensureDebugConfig());
    ui.renderWatchDebugger();
  };
  const ui = createWatchDebuggerUiHelpers({
    watchDebuggerList: new Element(), watchDebuggerSummary: new Element(),
    watchBreakpointEnabledInput: new Element("input"), watchAddSelectedBtn: new Element("button"),
    watchBreakpointList: list, watchBreakpointMode: mode, watchBreakpointAddBtn: add,
    getDebugConfig: () => core.ensureDebugConfig(),
    isEditingUiLocked: () => locked,
    validateBreakpointExpressionText: () => ({ ok: true }),
    onAddBreakpoint: () => mutate((debug) => debug.breakpoints.push({ enabled: true, expression: "" })),
    onUpdateBreakpoint: (index, patch) => mutate((debug) => Object.assign(debug.breakpoints[index], patch)),
    onRemoveBreakpoint: (index) => mutate((debug) => debug.breakpoints.splice(index, 1)),
    onChangeBreakpointMode: (value) => mutate((debug) => { debug.breakpointMode = value; }),
  });
  ui.renderWatchDebugger();
  assert.equal(list.children.length, 2);
  const input = list.children[0].children[1];
  global.document.activeElement = input;
  input.value = "time > 4";
  input.events.input();
  assert.equal(graph.debug.breakpoints[0].expression, "time > 1", "Typing must not mutate undo state before commit");
  input.events.change();
  assert.equal(JSON.parse(beforeChanges[0]).breakpoints[0].expression, "time > 1");
  assert.equal(graph.debug.breakpoints[0].expression, "time > 4");
  assert.equal(list.children[0].children[1], input, "Committing must preserve the focused field");
  input.events.blur();
  assert.equal(beforeChanges.length, 1, "Blur must not commit an unchanged field twice");
  locked = true;
  ui.renderWatchDebugger();
  assert.equal(input.disabled, true, "Focused fields must also lock during execution");
  assert.equal(add.disabled, true);
  assert.equal(mode.disabled, true);
  locked = false;
  global.document.activeElement = null;
  ui.renderWatchDebugger();
  const toggle = list.children[1].children[0].children[0];
  toggle.checked = true;
  toggle.events.change();
  assert.equal(graph.debug.breakpoints[1].enabled, true);
  assert.equal(graph.debug.breakpoints[1].expression, "broken !!!", "Toggling must preserve disabled expressions");
  mode.value = "any";
  mode.events.change();
  assert.equal(graph.debug.breakpointMode, "any");
  add.events.click();
  assert.equal(list.children.length, 3);
  list.children[2].children[2].events.click();
  assert.equal(list.children.length, 2);
  console.log("watch-breakpoints-ui.test.js: ok");
} finally {
  global.document = originalDocument;
}
