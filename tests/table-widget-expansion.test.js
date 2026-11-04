/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

function element(tagName) {
  return {
    tagName,
    children: [],
    classList: { add() {} },
    style: { setProperty() {} },
    appendChild(child) { this.children.push(child); return child; },
  };
}

function cellText(row) {
  return row.children.map((cell) => cell.textContent);
}

function renderExpandedTable(widget, nodes) {
  const source = fs.readFileSync("widgets.js", "utf8").replace(
    "globalThis.Widgets = {",
    "globalThis.__renderExpandedTable = renderExpandedTableWidgetBody;\nglobalThis.Widgets = {",
  );
  const context = {
    document: { createElement: element },
    window: { addEventListener() {} },
    graph: { execution: { t0: 0, currentTime: 0 } },
    t: (key) => ({ "widget.index": "Index", "widget.columnEmpty": "(no node)" }[key] || key),
    formatNumberValue: (value) => String(value),
    formatComputedValue: (value) => String(value),
    evalReasonText: (value) => String(value),
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "widgets.js" });
  const body = element("div");
  context.__renderExpandedTable(body, widget, new Map(nodes));
  return body.children[0];
}

const baseWidget = {
  columns: ["first", "second"],
  outputOnly: false,
  tableColumnOptions: {},
  tableTextAlign: "left",
  tableDecimalDigits: 2,
  fontSize: 13,
};

const vectors = renderExpandedTable(baseWidget, [
  ["first", { computedValue: [1, 2, 3] }],
  ["second", { computedValue: [10, 20] }],
]);
assert.deepStrictEqual(cellText(vectors.children[0].children[0]), ["Index", "first", "second"]);
assert.deepStrictEqual(cellText(vectors.children[1].children[0]), ["[0]", "1.00", "10.00"]);
assert.deepStrictEqual(cellText(vectors.children[1].children[2]), ["[2]", "3.00", "-"]);

const matrix = renderExpandedTable({ ...baseWidget, columns: ["first"] }, [
  ["first", { computedValue: [[1, 2], [3, 4]] }],
]);
assert.deepStrictEqual(cellText(matrix.children[0].children[0]), ["Index", "[0]", "[1]"]);

console.log("table widget expansion tests passed");
