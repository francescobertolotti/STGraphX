/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Luca Mari
 */

(function initWatchDebuggerCoreModule(globalScope, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }
  globalScope.STGraphXWatchDebuggerCore = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function createWatchDebuggerCoreExports() {
  function normalizeBreakpointConfig(debug = {}) {
    const legacy = String(debug.breakpointExpression ?? "");
    const entries = Array.isArray(debug.breakpoints) ? debug.breakpoints
      : (legacy.trim() || debug.breakpointEnabled ? [{ enabled: true, expression: legacy }] : []);
    const breakpoints = entries.map((entry) => ({
      enabled: entry?.enabled !== false,
      expression: String(entry?.expression ?? ""),
    }));
    return {
      breakpointEnabled: Boolean(debug.breakpointEnabled),
      breakpointMode: debug.breakpointMode === "any" ? "any" : "all",
      breakpoints,
      breakpointExpression: breakpoints[0]?.expression || "",
    };
  }

  function createWatchDebuggerCoreHelpers(options = {}) {
    const t = typeof options.t === "function" ? options.t : (key) => key;
    const getGraph = typeof options.getGraph === "function" ? options.getGraph : () => ({ nodes: [], debug: {} });
    const getNodeByName = typeof options.getNodeByName === "function" ? options.getNodeByName : () => null;
    const isStateNode = typeof options.isStateNode === "function" ? options.isStateNode : () => false;
    const buildExecutionGlobals = typeof options.buildExecutionGlobals === "function" ? options.buildExecutionGlobals : () => ({});
    const localFunctionsForSemantics = typeof options.localFunctionsForSemantics === "function"
      ? options.localFunctionsForSemantics
      : () => [];
    const semantics = options.semantics || null;
    const localizeExpressionErrorMessage = typeof options.localizeExpressionErrorMessage === "function"
      ? options.localizeExpressionErrorMessage
      : (message) => String(message ?? "");
    const summarizeWatchValue = typeof options.summarizeWatchValue === "function"
      ? options.summarizeWatchValue
      : (value) => String(value ?? "");

    function ensureDebugConfig(model = getGraph()) {
      if (!model.debug || typeof model.debug !== "object") {
        model.debug = {};
      }
      if (!Array.isArray(model.debug.watches)) {
        model.debug.watches = [];
      }
      Object.assign(model.debug, normalizeBreakpointConfig(model.debug));
      return model.debug;
    }

    function sanitizeDebugConfig(model = getGraph()) {
      const debug = ensureDebugConfig(model);
      const validNames = new Set((model?.nodes || []).map((node) => String(node?.name ?? "").trim()).filter(Boolean));
      debug.watches = [...new Set(
        debug.watches
          .map((name) => String(name ?? "").trim())
          .filter((name) => validNames.has(name)),
      )];
      debug.breakpointEnabled = Boolean(debug.breakpointEnabled);
      debug.breakpointExpression = String(debug.breakpointExpression ?? "");
      return debug;
    }

    function captureWatchSnapshot() {
      try {
        const debug = sanitizeDebugConfig();
        const snapshot = new Map();
        debug.watches.forEach((name) => {
          const node = getNodeByName(name);
          if (!node) {
            return;
          }
          snapshot.set(name, {
            summary: summarizeWatchValue(node.computedValue, node.computedError),
          });
        });
        return snapshot;
      } catch (_err) {
        return new Map();
      }
    }

    function breakpointAvailableNames() {
      return [...new Set([
        "time",
        "t0",
        "t1",
        "dt",
        ...(getGraph()?.nodes || []).map((node) => String(node?.name ?? "")).filter(Boolean),
      ])];
    }

    function validateBreakpointExpressionText(source = "") {
      const text = String(source ?? "").trim();
      if (!text) {
        return { ok: true, empty: true };
      }
      if (!semantics?.validateExpressionSyntax) {
        return { ok: false, message: "Expression validation is unavailable" };
      }
      return semantics.validateExpressionSyntax(text, breakpointAvailableNames(), {
        localFunctions: localFunctionsForSemantics(getGraph()),
      });
    }

    function breakpointResultTruthy(value) {
      if (typeof value === "number") {
        return value !== 0;
      }
      if (typeof value === "string") {
        return value.trim().length > 0 && value.trim().toLowerCase() !== "false";
      }
      return Boolean(value);
    }

    function breakpointNodeContextValue(node) {
      if (!node) {
        return undefined;
      }
      if (isStateNode(node) && node.pendingStateValue !== null && node.pendingStateValue !== undefined) {
        return node.pendingStateValue;
      }
      return node.computedValue;
    }

    function buildBreakpointContext(timeValue) {
      const context = buildExecutionGlobals(timeValue);
      (getGraph()?.nodes || []).forEach((node) => {
        const value = breakpointNodeContextValue(node);
        if (value !== undefined && value !== null) {
          context[node.name] = value;
        }
      });
      return context;
    }

    function validateBreakpoints() {
      const debug = sanitizeDebugConfig();
      if (!debug.breakpointEnabled) return { ok: true };
      for (const [index, condition] of debug.breakpoints.entries()) {
        if (!condition.enabled) continue;
        if (!condition.expression.trim()) return { ok: false, index, message: t("watch.breakpointEmpty") };
        const result = validateBreakpointExpressionText(condition.expression);
        if (!result.ok) return { ...result, index };
      }
      return { ok: true };
    }

    function evaluateBreakpointConditionAtTime(timeValue) {
      const debug = sanitizeDebugConfig();
      if (!debug.breakpointEnabled) return { enabled: false, hit: false };
      const active = debug.breakpoints.map((condition, index) => ({ ...condition, index }))
        .filter((condition) => condition.enabled);
      if (!active.length) return { enabled: true, hit: false, matches: [] };
      const validation = validateBreakpoints();
      if (!validation.ok) return { enabled: true, hit: false, invalid: true, ...validation,
        message: t("watch.breakpointRowError", { index: validation.index + 1, message: localizeExpressionErrorMessage(validation.message || "") }) };
      if (!semantics?.evaluateValueExpression) {
        return { enabled: true, hit: false, invalid: true, message: "Expression evaluation is unavailable" };
      }
      const context = buildBreakpointContext(timeValue);
      const results = [];
      for (const condition of active) {
        const result = semantics.evaluateValueExpression(condition.expression, context, {
          localFunctions: localFunctionsForSemantics(getGraph()),
        });
        if (!result.ok) {
          return { enabled: true, hit: false, invalid: true, index: condition.index,
            message: t("watch.breakpointRowError", { index: condition.index + 1,
              message: localizeExpressionErrorMessage(result.message || result.reason || "") }) };
        }
        results.push({ index: condition.index, hit: breakpointResultTruthy(result.value), value: result.value });
      }
      const matches = results.filter((result) => result.hit).map((result) => result.index);
      return {
        enabled: true,
        hit: debug.breakpointMode === "all" ? matches.length === active.length : matches.length > 0,
        matches, results,
      };
    }

    return {
      breakpointAvailableNames,
      captureWatchSnapshot,
      ensureDebugConfig,
      evaluateBreakpointConditionAtTime,
      sanitizeDebugConfig,
      validateBreakpointExpressionText,
      validateBreakpoints,
    };
  }

  return {
    createWatchDebuggerCoreHelpers,
    normalizeBreakpointConfig,
  };
});
