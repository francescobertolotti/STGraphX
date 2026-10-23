/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = {
  globalThis: { GraphFunctions: { helpers: {} } },
  window: { addEventListener() {} },
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "widgets.js"), "utf8"), context);

const { networkMatrix, networkNodePositions, networkNodeDisplayRadius, widgetDisplayTitle, stabilizeNetworkPositions, fillNetworkPositions } = context.globalThis.Widgets;

assert.equal(JSON.stringify(networkMatrix([[0, 2], [0.5, 0]])), "[[0,2],[0.5,0]]");
assert.equal(networkMatrix([]), null);
assert.equal(networkMatrix([[0, 1, 2], [0, 1, 2]]), null);
assert.equal(networkMatrix([[0, -1], [0, 0]]), null);
assert.equal(networkMatrix([[0, "not-a-number"], [0, 0]]), null);

const adjacency = [[0, 1, 0], [0, 0, 1], [0, 0, 0]];
["circular", "kamada-kawai", "sugiyama", "radial", "spring"].forEach((layout) => {
  const positions = networkNodePositions(3, 300, 180, layout, 1, adjacency);
  assert.equal(positions.length, 3);
  positions.forEach((point) => assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y)));
});

const stabilized = stabilizeNetworkPositions([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 1000, y: 1000 }], 400, 400);
assert.ok(Math.max(...stabilized.map((point) => Math.hypot(point.x - 200, point.y - 200))) <= 92.01);

const filled = fillNetworkPositions([{ x: 0, y: 0 }, { x: 10, y: 10 }], 400, 200);
assert.ok(Math.abs(filled[0].x - 14) < 1e-8 && Math.abs(filled[0].y - 7) < 1e-8);
assert.ok(Math.abs(filled[1].x - 386) < 1e-8 && Math.abs(filled[1].y - 193) < 1e-8);

const squareRootScaling = { networkScaleNodesByInDegree: true, networkNodeRadius: 10, networkNodeDegreeExponent: 0.5 };
assert.ok(Math.abs(networkNodeDisplayRadius(squareRootScaling, 4) - 14.4) < 1e-10);
assert.ok(networkNodeDisplayRadius({ ...squareRootScaling, networkNodeDegreeExponent: 1 }, 4) > networkNodeDisplayRadius(squareRootScaling, 4));
assert.equal(widgetDisplayTitle({ type: "xychart", customTitle: "Profit", xyPairs: [{ xSource: "time", ySource: "profit" }] }), "Profit");

console.log("network widget tests passed");
