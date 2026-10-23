/*
 * Copyright (c) 2026 Francesco Bertolotti.
 *
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
const assert = require("node:assert/strict");

global.window = { addEventListener() {} };
global.graph = { nodes: [] };
global.clamp = (value, min, max) => Math.max(min, Math.min(max, value));
global.CHART_SERIES_PALETTE = ["#2563eb"];
require("../widgets.js");

const { sanitizeWidgetXYPairs, resolveChartAxisLimit } = global.Widgets;
const widget = { xyPairs: [{ xSource: "time", ySource: "y", pointSize: 0.01, lineAlpha: 1.5, pointAlpha: -1 }] };
sanitizeWidgetXYPairs(widget);
assert.equal(widget.xyPairs[0].pointSize, 0.1);
assert.equal(widget.xyPairs[0].lineAlpha, 1);
assert.equal(widget.xyPairs[0].pointAlpha, 0);

const nodeMap = new Map([["bordi", { computedValue: [3, 9] }], ["limite", { computedValue: 7 }]]);
assert.equal(resolveChartAxisLimit("bordi[1]", nodeMap), 9);
assert.equal(resolveChartAxisLimit("limite", nodeMap), 7);
assert.equal(resolveChartAxisLimit("bordi[x]", nodeMap), null);
