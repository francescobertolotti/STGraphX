/* Copyright (c) 2026 Francesco Bertolotti. */

const assert = require("assert");
const netlogo = require("../netlogo-web-support.js");

const model = `<?xml version="1.0"?><model><code><![CDATA[
globals [ population series caption ]
to setup
  set population 1
  set series [1 2 3]
  set caption "ignored"
end
]]></code></model>`;

assert.deepStrictEqual(netlogo.declaredGlobals(model), ["population", "series", "caption"]);
assert.deepStrictEqual(netlogo.exposedGlobals("globals [%infected chance-reproduce]"), [
  { name: "percent_infected", sourceName: "%infected" },
  { name: "chance_reproduce", sourceName: "chance-reproduce" },
]);
assert.deepStrictEqual(netlogo.exposedInputs('<slider variable="number-people"></slider><switch variable="show-labels?"></switch>'), [
  { name: "number_people", sourceName: "number-people", type: "slider" },
  { name: "show_labels", sourceName: "show-labels?", type: "switch" },
]);
assert.strictEqual(netlogo.numericValue(3), 3);
assert.deepStrictEqual(netlogo.numericValue([1, 2]), [1, 2]);
assert.strictEqual(netlogo.numericValue([1, "x"]), null);
assert.strictEqual(netlogo.numericValue({}), null);
console.log("netlogo web support tests passed");
