/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

(function initParameterFittingCore(globalScope, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }
  globalScope.DSGraphParameterFittingCore = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function createParameterFittingCoreExports() {
  function createParameterFittingCore(deps = {}) {
    const { cloneRuntimeModel, initializeStateNodesForModel, promotePendingStateNodesForModel, evaluateModelAtTimeRecursive } = deps;
    if (![cloneRuntimeModel, initializeStateNodesForModel, promotePendingStateNodesForModel, evaluateModelAtTimeRecursive].every((fn) => typeof fn === "function")) {
      throw new Error("DSGraphParameterFittingCore requires runtime evaluation dependencies");
    }

    const numericArray = (value) => Array.isArray(value)
      ? value.flat(Infinity).map(Number).filter(Number.isFinite)
      : Number.isFinite(Number(value)) ? [Number(value)] : [];
    const fittingParameters = (model) => (model?.nodes || []).filter((node) => node?.shape === "diamond" && Number.isFinite(Number(node.computedValue ?? node.valueExpression)));
    const fittingVariables = (model) => (model?.nodes || []).filter((node) => node?.shape !== "submodel");
    const finiteOptions = (options) => {
      const parameters = (options.parameters || []).map((item) => ({ name: String(item?.name || ""), min: Number(item?.min), max: Number(item?.max) }))
        .filter((item) => item.name && Number.isFinite(item.min) && Number.isFinite(item.max) && item.max > item.min);
      return parameters.length && parameters.length <= 10 ? parameters : null;
    };
    function execute(model, observedName, targetName, assignments = {}) {
      const nodes = model.nodes || [];
      Object.entries(assignments).forEach(([name, value]) => {
        const node = nodes.find((candidate) => candidate?.name === name);
        if (node) { node.externalValueEnabled = true; node.externalValue = value; node.computedValue = value; node.computedError = ""; }
      });
      const execution = model.execution || {};
      const t0 = Number(execution.t0); const dt = Number(execution.dt); const t1 = Number(execution.t1);
      if (!Number.isFinite(t0) || !Number.isFinite(dt) || !Number.isFinite(t1) || dt <= 0 || t1 <= t0) return { error: "time" };
      const observed = []; const targetHistory = [];
      const epsilon = Math.max(1e-12, Math.abs(dt) * 1e-9);
      try {
        initializeStateNodesForModel(model, t0, execution);
        for (let timeValue = t0, step = 0; step < 100000 && timeValue <= t1 + epsilon; step += 1, timeValue += dt) {
          if (step) promotePendingStateNodesForModel(model);
          evaluateModelAtTimeRecursive(model, timeValue, { rootExecution: execution, stack: [] });
          const observedNode = nodes.find((node) => node?.name === observedName);
          const targetNode = nodes.find((node) => node?.name === targetName);
          if (!observedNode || observedNode.computedError || (targetName && (!targetNode || targetNode.computedError))) return { error: "runtime" };
          observed.push(...numericArray(observedNode.computedValue));
          if (targetNode) targetHistory.push(...numericArray(targetNode.computedValue));
        }
      } catch (_error) { return { error: "runtime" }; }
      return { observed, targetHistory, targetValue: targetName ? nodes.find((node) => node?.name === targetName)?.computedValue : null };
    }
    const mse = (left, right) => {
      const length = Math.min(left.length, right.length);
      if (!length) return null;
      return left.slice(0, length).reduce((total, value, index) => total + ((value - right[index]) ** 2), 0) / length;
    };
    const randomGenome = (parameters) => Object.fromEntries(parameters.map((item) => [item.name, item.min + Math.random() * (item.max - item.min)]));
    function scoreCandidate(model, parameters, observedName, targetSeries, genome) {
      const run = execute(cloneRuntimeModel(model), observedName, "", genome);
      // Target is deliberately passed separately: it is data, not recomputed for every candidate.
      const error = run.error ? null : mse(run.observed, targetSeries);
      return { genome, error: error == null ? Infinity : error };
    }
    function createFittingSession(model, options = {}) {
      const parameters = finiteOptions(options);
      const observedName = String(options.observedName || "");
      const targetName = String(options.targetName || "");
      const populationSize = Math.round(Number(options.population));
      const generations = Math.round(Number(options.generations));
      if (!parameters || !observedName || !targetName || !Number.isInteger(populationSize) || populationSize < 4 || !Number.isInteger(generations) || generations < 1) return { ok: false, error: "selection" };
      const targetRun = execute(cloneRuntimeModel(model), observedName, targetName);
      const targetSeries = numericArray(targetRun.targetValue);
      const fixedTarget = targetSeries.length > 1 ? targetSeries : targetRun.targetHistory;
      if (!fixedTarget.length) return { ok: false, error: "target" };
      const mutationRate = Math.min(1, Math.max(0, Number(options.mutationRate ?? 0.18)));
      const crossoverRate = Math.min(1, Math.max(0, Number(options.crossoverRate ?? 0.8)));
      const elitism = Math.max(1, Math.min(populationSize - 1, Math.round(Number(options.elitism ?? 2))));
      let population = Array.from({ length: populationSize }, () => randomGenome(parameters));
      const history = [];
      let best = null;
      let generation = 0;
      function step() {
        if (generation >= generations) return { done: true, generation, generations, best, result: { ok: true, best, history, targetLength: fixedTarget.length, population: populationSize, generations } };
        const scored = population.map((genome) => scoreCandidate(model, parameters, observedName, fixedTarget, genome)).sort((a, b) => a.error - b.error);
        if (!best || scored[0].error < best.error) best = scored[0];
        history.push({ generation: generation + 1, error: scored[0].error });
        const tournament = () => [scored[Math.floor(Math.random() * scored.length)], scored[Math.floor(Math.random() * scored.length)], scored[Math.floor(Math.random() * scored.length)]].sort((a, b) => a.error - b.error)[0];
        const next = scored.slice(0, elitism).map((candidate) => ({ ...candidate.genome }));
        while (next.length < populationSize) {
          const first = tournament().genome; const second = tournament().genome; const child = {};
          parameters.forEach((parameter) => {
            let value = Math.random() < crossoverRate ? ((first[parameter.name] + second[parameter.name]) / 2) : first[parameter.name];
            if (Math.random() < mutationRate) value += (Math.random() * 2 - 1) * (parameter.max - parameter.min) * 0.12;
            child[parameter.name] = Math.max(parameter.min, Math.min(parameter.max, value));
          });
          next.push(child);
        }
        population = next;
        generation += 1;
        return { done: generation >= generations, generation, generations, best };
      }
      return { ok: true, step, get result() { return { ok: true, best, history, targetLength: fixedTarget.length, population: populationSize, generations }; } };
    }
    function runFitting(model, options = {}) {
      const session = createFittingSession(model, options);
      if (!session.ok) return session;
      while (!session.step().done) { /* synchronous compatibility path */ }
      return session.result;
    }
    function report(result, options) {
      const lines = ["DSGraph parameter fitting report", "", `Observed variable: ${options.observedName}`, `Target variable: ${options.targetName}`, `Population: ${result.population}`, `Generations: ${result.generations}`, `Best mean squared error: ${result.best.error}`, "", "Best parameters:"];
      Object.entries(result.best.genome).forEach(([name, value]) => lines.push(`${name}: ${value}`));
      lines.push("", "Generation,Best MSE"); result.history.forEach((item) => lines.push(`${item.generation},${item.error}`));
      return lines.join("\n");
    }
    return { fittingParameters, fittingVariables, createFittingSession, runFitting, report };
  }
  return { createParameterFittingCore };
});
