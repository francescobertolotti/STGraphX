/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

(function initReadData(global) {
  const SUPPORTED_TYPES = new Set(["csv", "xls", "xlsx"]);

  function fileType(path) {
    const match = String(path ?? "").trim().match(/\.([a-z0-9]+)$/iu);
    const type = String(match?.[1] ?? "").toLowerCase();
    return SUPPORTED_TYPES.has(type) ? type : "";
  }

  function isSupportedPath(path) {
    return Boolean(fileType(path));
  }

  function splitCsvLine(line) {
    const fields = [];
    let current = "";
    let inQuotes = false;
    for (let idx = 0; idx < line.length; idx += 1) {
      const ch = line[idx];
      if (ch === '"') {
        if (inQuotes && line[idx + 1] === '"') {
          current += '"';
          idx += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        fields.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    if (inQuotes) throw new Error("readData CSV contains an unterminated quoted field");
    fields.push(current);
    return fields;
  }

  function parseCell(value) {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return "";
    const number = Number(trimmed);
    return Number.isFinite(number) ? number : trimmed;
  }

  function parseSpreadsheetTextCell(value) {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return 0;
    const number = Number(trimmed);
    if (Number.isFinite(number)) return number;
    if (/^[+-]?(?:(?:\d{1,3}(?:\.\d{3})+)|\d+),\d+(?:[eE][+-]?\d+)?$/u.test(trimmed)) {
      const italianNumber = Number(trimmed.replace(/\./gu, "").replace(",", "."));
      if (Number.isFinite(italianNumber)) return italianNumber;
    }
    return trimmed;
  }

  function parseCsvMatrix(text) {
    const lines = String(text ?? "").replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .map((line) => line.replace(/\r$/, ""))
      .filter((line) => line.trim().length > 0);
    if (!lines.length) throw new Error("readData CSV is empty");
    const matrix = lines.map((line) => splitCsvLine(line).map(parseCell));
    const width = matrix[0].length;
    if (!width) throw new Error("readData CSV is empty");
    if (matrix.some((row) => row.length !== width)) throw new Error("readData CSV must be rectangular");
    return matrix;
  }

  function resolveXlsx() {
    if (global.XLSX) return global.XLSX;
    if (typeof require === "function") {
      try {
        return require("xlsx");
      } catch (_err) {
        // The browser distribution supplies XLSX as a global instead.
      }
    }
    return null;
  }

  function spreadsheetCellValue(cell) {
    if (!cell || cell.v == null) return 0;
    if (cell.t === "d" || cell.v instanceof Date) return String(cell.w ?? cell.v.toISOString());
    if (typeof cell.v === "number") return Number.isFinite(cell.v) ? cell.v : "";
    if (typeof cell.v === "boolean") return cell.v ? 1 : 0;
    return parseSpreadsheetTextCell(cell.v);
  }

  function parseSpreadsheetWorkbook(data) {
    const xlsx = resolveXlsx();
    if (!xlsx) throw new Error("readData spreadsheet support is unavailable");
    let workbook;
    try {
      workbook = xlsx.read(data instanceof Uint8Array ? data : new Uint8Array(data), { type: "array", cellDates: false });
    } catch (_err) {
      throw new Error("readData spreadsheet cannot be read");
    }
    const sheets = (workbook.SheetNames || []).map((sheetName) => {
      const sheet = workbook.Sheets?.[sheetName];
      if (!sheet || !String(sheet["!ref"] ?? "").trim()) return null;
      let range;
      try {
        range = xlsx.utils.decode_range(sheet["!ref"]);
      } catch (_err) {
        return null;
      }
      const matrix = [];
      for (let row = range.s.r; row <= range.e.r; row += 1) {
        const values = [];
        for (let col = range.s.c; col <= range.e.c; col += 1) {
          values.push(spreadsheetCellValue(sheet[xlsx.utils.encode_cell({ r: row, c: col })]));
        }
        matrix.push(values);
      }
      return { matrix, startRow: range.s.r + 1, startColumn: range.s.c + 1 };
    });
    if (!sheets.some((sheet) => Array.isArray(sheet?.matrix))) throw new Error("readData spreadsheet is empty");
    return { __readDataWorkbook: true, sheets };
  }

  function parseSpreadsheetMatrix(data) {
    const workbook = parseSpreadsheetWorkbook(data);
    return workbook.sheets.find((sheet) => Array.isArray(sheet?.matrix)).matrix;
  }

  function selectSpreadsheetData(workbook, sheetNumber, startRow, startColumn, endRow, endColumn) {
    if (!workbook?.__readDataWorkbook || !Array.isArray(workbook.sheets)) {
      throw new Error("readData spreadsheet cannot be read");
    }
    const hasSheet = sheetNumber !== undefined;
    const hasStart = startRow !== undefined || startColumn !== undefined;
    const hasEnd = endRow !== undefined || endColumn !== undefined;
    if ((hasStart && (startRow === undefined || startColumn === undefined)) || (hasEnd && (endRow === undefined || endColumn === undefined))) {
      throw new Error("readData spreadsheet range is invalid");
    }
    const selectedSheet = hasSheet ? Number(sheetNumber) : null;
    if (hasSheet && (!Number.isInteger(selectedSheet) || selectedSheet < 1 || selectedSheet > workbook.sheets.length)) {
      throw new Error("readData spreadsheet sheet is invalid");
    }
    const sheet = hasSheet ? workbook.sheets[selectedSheet - 1] : workbook.sheets.find((entry) => Array.isArray(entry?.matrix));
    const matrix = sheet?.matrix;
    if (!Array.isArray(matrix)) throw new Error("readData spreadsheet is empty");
    if (!hasStart) return matrix;
    const values = [startRow, startColumn, ...(hasEnd ? [endRow, endColumn] : [])].map(Number);
    if (!values.every((value) => Number.isInteger(value) && value >= 1)) {
      throw new Error("readData spreadsheet range is invalid");
    }
    const [firstRow, firstColumn] = values;
    const lastRow = hasEnd ? values[2] : firstRow;
    const lastColumn = hasEnd ? values[3] : firstColumn;
    const firstAvailableRow = Number(sheet.startRow) || 1;
    const firstAvailableColumn = Number(sheet.startColumn) || 1;
    if (lastRow < firstRow || lastColumn < firstColumn) {
      throw new Error("readData spreadsheet range is invalid");
    }
    const valueAt = (row, column) => matrix[row - firstAvailableRow]?.[column - firstAvailableColumn] ?? 0;
    if (!hasEnd) return valueAt(firstRow, firstColumn);
    const selected = Array.from({ length: lastRow - firstRow + 1 }, (_row, rowIndex) => (
      Array.from({ length: lastColumn - firstColumn + 1 }, (_column, columnIndex) => (
        valueAt(firstRow + rowIndex, firstColumn + columnIndex)
      ))
    ));
    return selected.length === 1 || selected[0].length === 1 ? selected.flat() : selected;
  }

  async function parseReadDataFile(file, sourcePath = "", options = {}) {
    const type = fileType(sourcePath || file?.name);
    if (!type) throw new Error("readData supports only CSV, XLS and XLSX files");
    if (type === "csv") return parseCsvMatrix(await file.text(), sourcePath);
    if (typeof file?.arrayBuffer !== "function") throw new Error("readData spreadsheet cannot be read");
    const workbook = parseSpreadsheetWorkbook(await file.arrayBuffer(), sourcePath);
    return options.workbook ? workbook : selectSpreadsheetData(workbook);
  }

  const api = { fileType, isSupportedPath, parseCsvMatrix, parseSpreadsheetMatrix, parseSpreadsheetWorkbook, selectSpreadsheetData, parseReadDataFile };
  global.DSGraphReadData = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
