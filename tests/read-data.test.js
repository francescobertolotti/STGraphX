/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const XLSX = require("xlsx");
const readData = require("../read-data.js");
require("../runtime-loader.js");
const { STGraphXHeadlessRuntime } = require("../headless-runtime.js");

function workbookBuffer(bookType) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([[1, "alpha", null], [2, 3, 4]]), "Data");
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([[8, 9], [10, 11]]), "Second");
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([[12, 13]], { origin: "C5" }), "Offset");
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["0,012", null, "1.234,50", "text"]]), "Italian");
  return XLSX.write(workbook, { bookType, type: "buffer" });
}

function binaryFile(name, buffer) {
  return {
    name,
    async arrayBuffer() {
      return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    },
  };
}

async function run() {
  assert.deepStrictEqual(readData.parseCsvMatrix('1,"two, too"\n3,4'), [[1, "two, too"], [3, 4]]);
  assert.strictEqual(readData.fileType("values.CSV"), "csv");
  assert.strictEqual(readData.fileType("values.xlsx"), "xlsx");
  assert.strictEqual(readData.fileType("values.xls"), "xls");
  assert.strictEqual(readData.fileType("values.ods"), "");
  const expected = [[1, "alpha", 0], [2, 3, 4]];
  assert.deepStrictEqual(await readData.parseReadDataFile(binaryFile("values.xlsx", workbookBuffer("xlsx")), "values.xlsx"), expected);
  assert.deepStrictEqual(await readData.parseReadDataFile(binaryFile("values.xls", workbookBuffer("biff8")), "values.xls"), expected);
  const workbook = await readData.parseReadDataFile(binaryFile("values.xlsx", workbookBuffer("xlsx")), "values.xlsx", { workbook: true });
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 1), expected);
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 2), [[8, 9], [10, 11]]);
  assert.strictEqual(readData.selectSpreadsheetData(workbook, 3, 5, 3), 12);
  assert.strictEqual(readData.selectSpreadsheetData(workbook, 3, 1, 1), 0);
  assert.strictEqual(readData.selectSpreadsheetData(workbook, 1, 2, 2), 3);
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 2, 1, 1, 2, 1), [8, 10]);
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 2, 1, 1, 1, 2), [8, 9]);
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 2, 1, 1, 1, 1), [8]);
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 1, 1, 2, 2, 3), [["alpha", 0], [3, 4]]);
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 1, 1, 1, 4, 5), [[1, "alpha", 0, 0, 0], [2, 3, 4, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]);
  assert.deepStrictEqual(readData.selectSpreadsheetData(workbook, 4), [[0.012, 0, 1234.5, "text"]]);

  const runtimeLoader = global.STGraphXRuntimeLoader.createRuntimeLoader({
    t: (key) => key,
    normalizeReadDataPath: (value) => String(value ?? ""),
    expressionUsesReadData: (expression) => /\breadData\s*\(/.test(String(expression ?? "")),
    validateReadDataExpressionUsage: () => ({ ok: true }),
    extractReadDataPaths: () => ["values.xlsx"],
    parseReadDataFile: readData.parseReadDataFile,
    getDirectoryHandleForModel: async () => null,
    getLinkedReadDataFile: async () => binaryFile("values.xlsx", workbookBuffer("xlsx")),
  });
  const model = {
    nodes: [
      { shape: "circle", valueExpression: 'readData("values.xlsx")' },
      { shape: "square", initialStateExpression: 'readData("values.xlsx")' },
    ],
  };
  await runtimeLoader.prepareReadDataCacheForModel(model);
  assert.deepStrictEqual(readData.selectSpreadsheetData(model.__readDataCache["values.xlsx"], 1), expected);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dsgraph-read-data-"));
  try {
    fs.writeFileSync(path.join(tempDir, "values.xlsx"), workbookBuffer("xlsx"));
    const runtime = await STGraphXHeadlessRuntime.load({
      basePath: tempDir,
      data: {
        execution: { t0: 0, t1: 1, dt: 1 },
        externalData: [{ id: "values-link", path: "values.xlsx", type: "xlsx" }],
        nodes: [
          { id: 1, name: "sheet", type: "parameter", output: true, valueExpression: 'readData("values.xlsx", 2)' },
          { id: 2, name: "cell", type: "parameter", output: true, valueExpression: 'readData("values.xlsx", 3, 5, 3)' },
          { id: 3, name: "range", type: "parameter", output: true, valueExpression: 'readData("values.xlsx", 1, 1, 2, 2, 3)' },
          { id: 4, name: "algebraicSheet", type: "algebraic", output: true, valueExpression: 'readData("values.xlsx", 2)' },
          { id: 5, name: "region", type: "parameter", global: true, output: true, valueExpression: "2" },
          { id: 6, name: "startRow", type: "parameter", global: true, output: true, valueExpression: "1" },
          { id: 7, name: "startColumn", type: "parameter", global: true, output: true, valueExpression: "1" },
          { id: 8, name: "endRow", type: "parameter", global: true, output: true, valueExpression: "1" },
          { id: 9, name: "endColumn", type: "parameter", global: true, output: true, valueExpression: "2" },
          { id: 10, name: "dynamicSheet", type: "algebraic", global: true, output: true, valueExpression: 'readData("values.xlsx", region, startRow, startColumn, endRow, endColumn)' },
          { id: 11, name: "meanFromGlobalData", type: "algebraic", output: true, valueExpression: "average(dynamicSheet)" },
        ],
        edges: [],
      },
    });
    assert.deepStrictEqual(readData.selectSpreadsheetData(runtime._runtimeModel.__readDataCache["values.xlsx"], 1), expected);
    assert.deepStrictEqual(runtime._runtimeModel.externalData, [{ id: "values-link", path: "values.xlsx", type: "xlsx" }]);
    assert.ok(runtime._runtimeModel.nodes.every((node) => node.output === true), "output flags survive runtime model reconstruction");
    assert.ok(runtime._runtimeModel.nodes.filter((node) => [5, 6, 7, 8, 9, 10].includes(node.id)).every((node) => node.global), "global flags survive runtime model reconstruction");
    assert.deepStrictEqual(runtime._runtimeModel.nodes.find((node) => node.id === 1).computedValue, [[8, 9], [10, 11]]);
    assert.strictEqual(runtime._runtimeModel.nodes.find((node) => node.id === 2).computedValue, 12);
    assert.deepStrictEqual(runtime._runtimeModel.nodes.find((node) => node.id === 3).computedValue, [["alpha", 0], [3, 4]]);
    assert.deepStrictEqual(runtime._runtimeModel.nodes.find((node) => node.id === 4).computedValue, [[8, 9], [10, 11]]);
    assert.deepStrictEqual(runtime._runtimeModel.nodes.find((node) => node.id === 10).computedValue, [8, 9]);
    assert.strictEqual(runtime._runtimeModel.nodes.find((node) => node.id === 11).computedValue, 8.5);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  console.log("read-data tests passed");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
