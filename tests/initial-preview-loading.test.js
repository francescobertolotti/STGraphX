"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}
const tick = () => new Promise((done) => setImmediate(done));

function fixture() {
  const links = deferred();
  const templates = deferred();
  const workbook = deferred();
  const events = [];
  const child = {
    nodes: [{ valueExpression: 'readData("child.xlsx")' }],
    __readDataCache: { previous: [[99]] },
  };
  const graph = {
    nodes: [{ valueExpression: 'readData("root.xlsx")' }, { shape: "submodel", modelPath: "child.json" }],
    execution: { t0: 0, currentTime: null },
    __readDataCache: {},
  };
  const context = vm.createContext({
    graph, modelLoadGeneration: 1, initialModelPreparation: null,
    currentModelDirectoryHandle: null,
    ui: { submodelsPrepared: false, expressionEditor: null },
    resolveLinkedReadDataFilesAfterLoad: async () => {
      events.push("links-start");
      return links.promise;
    },
    submodelOrchestrationHelpers: {
      preloadSubmodelsAfterLoad: async () => {
        events.push("templates-start");
        await templates.promise;
        events.push("templates-ready");
      },
    },
    ensureSubmodelTemplatesReady: async () => {
      context.ui.submodelsPrepared = true;
      return true;
    },
    clearRuntimeSubmodelState: () => { events.push("clear-runtime"); },
    initializeStateNodes: () => {
      assert.equal(graph.__readDataCache["root.xlsx"][0][0], 10);
      assert.equal(child.__readDataCache["child.xlsx"][0][0], 20);
      events.push("initialize");
    },
    evaluateAtTime: (time) => {
      assert.equal(time, 0);
      events.push("evaluate");
      graph.nodes[0].computedValue = graph.__readDataCache["root.xlsx"][0][0] + child.__readDataCache["child.xlsx"][0][0];
    },
    refreshRuntimeView: () => { events.push("render-preview"); },
    invalidateExpressionPreviewInitializationCache: () => {},
    scheduleExpressionPreviewRefresh: () => {},
    setStatusKey: (key) => { events.push(key); },
    setStatus: (message) => { events.push(message); },
    localizeExpressionErrorMessage: (message) => message,
  });
  vm.runInContext(fs.readFileSync(path.join(root, "runtime-loader.js"), "utf8"), context);
  const loader = context.STGraphXRuntimeLoader.createRuntimeLoader({
    t: (key) => key,
    normalizeReadDataPath: (value) => value,
    expressionUsesReadData: (value) => value.includes("readData("),
    validateReadDataExpressionUsage: () => ({ ok: true }),
    extractReadDataPaths: (value) => [...value.matchAll(/readData\("([^"]+)"\)/g)].map((match) => match[1]),
    getLinkedReadDataFile: async (_model, name) => ({ name }),
    parseReadDataFile: async (file) => {
      events.push(`parse-${file.name}`);
      if (file.name === "child.xlsx") await workbook.promise;
      return [[file.name === "root.xlsx" ? 10 : 20]];
    },
    isSubmodelNode: (node) => node.shape === "submodel",
    normalizeSubmodelPath: (value) => value,
    getSubmodelTemplate: () => {
      assert.ok(events.includes("templates-ready"));
      return child;
    },
  });
  context.prepareReadDataCachesForModelTree = (...args) => loader.prepareReadDataCachesForModelTree(...args);
  // Exercise the same loading barrier and preview callback used by the app.
  const start = app.indexOf("function isInitialModelPreparationPending()");
  const end = app.indexOf("async function openSubmodelNodeInNewTab", start);
  vm.runInContext(app.slice(start, end), context);
  return { context, events, graph, child, links, templates, workbook };
}

(async () => {
  const f = fixture();
  const first = f.context.preloadSubmodelsAfterLoad();
  assert.equal(first, f.context.preloadSubmodelsAfterLoad(), "Overlapping callers must share preparation");
  await tick();
  assert.deepEqual(f.events, ["links-start"]);
  f.links.resolve([]);
  await tick();
  assert.deepEqual(f.events, ["links-start", "templates-start"]);
  f.templates.resolve();
  await tick();
  assert.ok(f.events.includes("parse-child.xlsx"), "Child workbooks must load after templates");
  assert.ok(!f.events.includes("initialize"), "No t0 initialization while a child workbook is pending");
  assert.equal(f.child.__readDataCache.previous[0][0], 99, "Retain the complete old cache during parsing");
  f.workbook.resolve();
  assert.equal(await first, true);
  assert.equal(f.graph.nodes[0].computedValue, 30);
  assert.equal(f.graph.execution.currentTime, null, "The preview must leave execution ready at t0");
  assert.deepEqual(f.events.slice(-4), ["clear-runtime", "initialize", "evaluate", "render-preview"]);
  assert.equal(f.context.isInitialModelPreparationPending(), false);

  const missing = fixture();
  const missingLoad = missing.context.preloadSubmodelsAfterLoad();
  missing.links.resolve(["missing.xlsx"]);
  assert.equal(await missingLoad, false);
  assert.ok(missing.events.includes("status.linkedDataMissing"));
  assert.ok(!missing.events.includes("initialize"), "Missing files must not become formula errors");

  const stale = fixture();
  const staleLoad = stale.context.preloadSubmodelsAfterLoad();
  stale.links.resolve([]);
  stale.templates.resolve();
  await tick();
  stale.context.modelLoadGeneration += 1;
  stale.workbook.resolve();
  assert.equal(await staleLoad, false);
  assert.equal(stale.child.__readDataCache.previous[0][0], 99, "An obsolete load must not publish its cache");
  assert.ok(!stale.events.includes("initialize"), "An obsolete load must not evaluate the active model");

  const failure = fixture();
  failure.context.prepareReadDataCachesForModelTree = async () => { throw new Error("Workbook is unreadable"); };
  const failedLoad = failure.context.preloadSubmodelsAfterLoad();
  failure.links.resolve([]);
  failure.templates.resolve();
  assert.equal(await failedLoad, false);
  assert.ok(failure.events.includes("Workbook is unreadable"));
  assert.ok(!failure.events.includes("initialize"));
  assert.equal(failure.context.isInitialModelPreparationPending(), false);
  console.log("initial-preview-loading.test.js: ok");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
