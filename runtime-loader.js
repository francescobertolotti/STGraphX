/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Luca Mari
 * Modifications and additional features Copyright (c) 2026 Francesco Bertolotti.
 */

(function initRuntimeLoader(global) {
  function createRuntimeLoader(options = {}) {
    const {
      t,
      normalizeReadDataPath,
      expressionUsesReadData,
      validateReadDataExpressionUsage,
      extractReadDataPaths,
      parseReadDataFile,
      normalizeSubmodelPath,
      isSubmodelNode,
      getSubmodelTemplate,
      getDirectoryHandleForModel,
      getLinkedReadDataFile = null,
    } = options;

    if (
      !t
      || typeof normalizeReadDataPath !== "function"
      || typeof expressionUsesReadData !== "function"
      || typeof validateReadDataExpressionUsage !== "function"
      || typeof extractReadDataPaths !== "function"
      || typeof parseReadDataFile !== "function"
    ) {
      throw new Error("STGraphXRuntimeLoader requires readData and translation dependencies");
    }

    function parseJsonText(jsonText) {
      try {
        return JSON.parse(String(jsonText || "{}"));
      } catch (err) {
        throw new Error(err?.message || t("error.invalidJson"));
      }
    }

    function collectReadDataPathsForModel(model) {
      const referencedPaths = new Set();
      (model?.nodes || []).forEach((node) => {
        [node?.valueExpression, node?.initialStateExpression].forEach((expression) => {
          const source = String(expression ?? "");
          if (!expressionUsesReadData(source)) {
            return;
          }
          const usage = validateReadDataExpressionUsage(source, { allowReadData: true });
          if (!usage.ok) {
            throw new Error(usage.message || "readData expects a string literal path");
          }
          extractReadDataPaths(source).forEach((path) => {
            const normalized = normalizeReadDataPath(path);
            if (normalized) {
              referencedPaths.add(normalized);
            }
          });
        });
      });
      return referencedPaths;
    }

    async function prepareReadDataCacheForModel(model, isCurrent = () => true) {
      if (!model || !isCurrent()) {
        return;
      }
      const referencedPaths = collectReadDataPathsForModel(model);
      const cache = Object.create(null);
      if (!referencedPaths.size) {
        model.__readDataCache = cache;
        return;
      }
      let directoryHandle = null;
      for (const relativePath of referencedPaths) {
        let fileHandle;
        let file;
        try {
          file = typeof getLinkedReadDataFile === "function"
            ? await getLinkedReadDataFile(model, relativePath)
            : null;
          if (!file) {
            directoryHandle = directoryHandle || await getDirectoryHandleForModel(model);
            fileHandle = await directoryHandle.getFileHandle(relativePath);
            file = await fileHandle.getFile();
          }
        } catch (_err) {
          throw new Error(`readData file is unavailable: ${relativePath}`);
        }
        if (!isCurrent()) return;
        cache[relativePath] = await parseReadDataFile(file, relativePath, { workbook: true });
        if (!isCurrent()) return;
      }
      // Publish only a complete cache, never a partially loaded workbook set.
      model.__readDataCache = cache;
    }

    async function prepareReadDataCachesForModelTree(model, visited = new Set(), isCurrent = () => true) {
      if (!model || visited.has(model) || !isCurrent()) {
        return;
      }
      visited.add(model);
      await prepareReadDataCacheForModel(model, isCurrent);
      if (!isCurrent()) return;
      if (
        typeof isSubmodelNode !== "function"
        || typeof normalizeSubmodelPath !== "function"
        || typeof getSubmodelTemplate !== "function"
      ) {
        return;
      }
      for (const node of model.nodes || []) {
        if (!isSubmodelNode(node)) {
          continue;
        }
        const normalizedPath = normalizeSubmodelPath(node.modelPath);
        if (!normalizedPath) {
          continue;
        }
        const childModel = getSubmodelTemplate(normalizedPath);
        if (!childModel) {
          continue;
        }
        await prepareReadDataCachesForModelTree(childModel, visited, isCurrent);
      }
    }

    return {
      parseJsonText,
      collectReadDataPathsForModel,
      prepareReadDataCacheForModel,
      prepareReadDataCachesForModelTree,
    };
  }

  global.STGraphXRuntimeLoader = {
    createRuntimeLoader,
  };
})(globalThis);
