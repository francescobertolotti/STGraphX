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

const context = { globalThis: { GraphFunctions: { helpers: {} } }, window: { addEventListener() {} } };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "widgets.js"), "utf8"), context);

const { histogramValues, histogramData } = context.globalThis.Widgets;
assert.equal(JSON.stringify(histogramValues([[1, "2"], [null, "x"]])), "[1,2]");
const automatic = histogramData([0, 1, 2, 3], 2);
assert.equal(automatic.min, 0);
assert.equal(automatic.max, 3);
assert.equal(JSON.stringify(automatic.bins.map((bin) => bin.count)), "[2,2]");
const fixed = histogramData([0, 1, 2, 3], 4, 1, 3);
assert.equal(JSON.stringify(fixed.bins.map((bin) => bin.count)), "[1,0,1,1]");
console.log("histogram widget tests passed");
