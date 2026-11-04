/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

"use strict";
const assert = require("assert");
const { createParameterFittingCore } = require("../parameter-fitting-core.js");
const core = createParameterFittingCore({
  cloneRuntimeModel: (model) => JSON.parse(JSON.stringify(model)),
  initializeStateNodesForModel: () => {},
  promotePendingStateNodesForModel: () => {},
  evaluateModelAtTimeRecursive: (model, time) => {
    const gain = model.nodes.find((node) => node.name === "gain");
    const observed = model.nodes.find((node) => node.name === "observed");
    const target = model.nodes.find((node) => node.name === "target");
    observed.computedValue = Number(gain.externalValue ?? gain.computedValue) * time;
    target.computedValue = [0, 2, 4];
  },
});
const model = { execution: { t0: 0, dt: 1, t1: 2 }, nodes: [
  { name: "gain", shape: "diamond", computedValue: 1 },
  { name: "observed", shape: "ellipse", computedValue: 0 },
  { name: "target", shape: "ellipse", computedValue: [0, 2, 4] },
] };
const result = core.runFitting(model, { observedName: "observed", targetName: "target", parameters: [{ name: "gain", min: 1, max: 3 }], population: 10, generations: 4 });
assert.equal(result.ok, true);
assert.ok(Number.isFinite(result.best.error));
assert.equal(result.history.length, 4);
assert.match(core.report(result, { observedName: "observed", targetName: "target" }), /Best parameters/);
const session = core.createFittingSession(model, { observedName: "observed", targetName: "target", parameters: [{ name: "gain", min: 1, max: 3 }], population: 4, generations: 2 });
assert.equal(session.ok, true);
assert.equal(session.step().generation, 1);
assert.equal(session.step().done, true);
assert.equal(session.result.history.length, 2);
console.log("parameter-fitting-core.test.js: ok");
