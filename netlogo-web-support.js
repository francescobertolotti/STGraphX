/*
 * Copyright (c) 2026 Francesco Bertolotti.
 *
 * NetLogo Web integration adapter. It is distributed with the project under
 * GPL-2.0-or-later; see LICENSE-GPL-2.0.txt and THIRD-PARTY-LICENSES.md.
 */

(function initNetLogoWebSupport(globalScope, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }
  globalScope.DSGraphNetLogoWeb = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function createNetLogoWebSupport() {
  function isNetLogoPath(path) {
    return /\.nlogox?$/iu.test(String(path || "").trim());
  }

  function codeFromModel(source) {
    const text = String(source || "");
    if (!/\.nlogox$/iu.test(text.trim())) {
      const match = text.match(/<code[^>]*>([\s\S]*?)<\/code>/iu);
      if (!match) return text;
    }
    const match = text.match(/<code[^>]*>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/code>/iu);
    return match ? match[1].replace(/<!\[CDATA\[|\]\]>/gu, "") : text;
  }

  function declaredGlobals(source) {
    const names = [];
    const seen = new Set();
    const code = codeFromModel(source).replace(/;[^\n\r]*/gu, " ");
    const matcher = /\bglobals\s*\[([^\]]*)\]/giu;
    let declaration;
    while ((declaration = matcher.exec(code))) {
      declaration[1].trim().split(/\s+/u).forEach((name) => {
        const normalized = String(name || "").trim();
        if (normalized && !seen.has(normalized)) {
          seen.add(normalized);
          names.push(normalized);
        }
      });
    }
    return names;
  }

  function exposedGlobals(source) {
    return exposeNames(declaredGlobals(source));
  }

  function exposeNames(sourceNames) {
    const used = new Set();
    return sourceNames.map((sourceName) => {
      const base = String(sourceName)
        .replace(/^%+/u, "percent_")
        .replace(/[^A-Za-z0-9_]+/gu, "_")
        .replace(/^([^A-Za-z_])/u, "_$1")
        .replace(/_+/gu, "_")
        .replace(/^_|_$/gu, "") || "global";
      let name = base;
      let suffix = 2;
      while (used.has(name)) name = `${base}_${suffix++}`;
      used.add(name);
      return { name, sourceName };
    });
  }

  function widgetInputs(source) {
    const inputs = [];
    const seen = new Set();
    const matcher = /<(slider|switch)\b([^>]*)>/giu;
    let match;
    while ((match = matcher.exec(String(source || "")))) {
      const sourceName = match[2].match(/\bvariable\s*=\s*(["'])(.*?)\1/iu)?.[2]?.trim();
      if (sourceName && !seen.has(sourceName)) {
        seen.add(sourceName);
        inputs.push({ sourceName, type: match[1].toLowerCase() });
      }
    }
    return inputs;
  }

  function exposedInputs(source) {
    const inputs = widgetInputs(source);
    const aliases = exposeNames(inputs.map((entry) => entry.sourceName));
    return aliases.map((entry) => ({
      ...entry,
      type: inputs.find((input) => input.sourceName === entry.sourceName)?.type || "slider",
    }));
  }

  function numericValue(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    const values = Array.isArray(value)
      ? value
      : (value && typeof value.toArray === "function" ? value.toArray() : null);
    if (!values || !values.every((item) => typeof item === "number" && Number.isFinite(item))) return null;
    return values.slice();
  }

  function compiledCommand(compiler, code) {
    const result = compiler.compileCommand(code);
    if (!result?.success) throw new Error(Array.isArray(result?.result) ? result.result.join("\n") : String(result?.result || "NetLogo command compilation failed"));
    return String(result.result);
  }

  function compiledReporter(compiler, code) {
    const result = compiler.compileReporter(code);
    if (!result?.success) return null;
    return String(result.result);
  }

  function createRuntime(source) {
    if (typeof BrowserCompiler !== "function" || typeof globalThis.tortoise_require !== "function") {
      throw new Error("NetLogo Web runtime is unavailable");
    }
    const compiler = new BrowserCompiler();
    const xml = /<[^>]+>/u.test(String(source || ""));
    const result = xml
      ? compiler.fromNlogoXML(String(source), [], { code: "", widgets: [] })
      : compiler.fromNlogo(String(source), [], { code: "", widgets: [] });
    if (!result?.model?.success) {
      throw new Error(Array.isArray(result?.model?.result) ? result.model.result.join("\n") : String(result?.model?.result || "NetLogo compilation failed"));
    }
    const globals = exposedGlobals(source);
    const reporterCode = globals.map(({ name, sourceName }) => {
      const code = compiledReporter(compiler, sourceName);
      return code ? `${JSON.stringify(name)}: function() { return (${code}); }` : "";
    }).filter(Boolean);
    const factory = new Function(`
      ${String(result.model.result)}
      var __widgets = ${String(result.widgets)};
      return {
        workspace: workspace,
        scope: { Extensions: Extensions, BreedManager: BreedManager, ImportExportPrims: ImportExportPrims,
          InspectionPrims: InspectionPrims, LayoutManager: LayoutManager, LinkPrims: LinkPrims,
          ListPrims: ListPrims, MousePrims: MousePrims, OutputPrims: OutputPrims,
          PrimChecks: PrimChecks, Prims: Prims, PrintPrims: PrintPrims,
          ProcedurePrims: ProcedurePrims, RandomPrims: RandomPrims, SelfManager: SelfManager,
          SelfPrims: SelfPrims, StringPrims: StringPrims, Updater: Updater,
          UserDialogPrims: UserDialogPrims, plotManager: plotManager, world: world },
        widgets: __widgets,
        setup: function() { ${compiledCommand(compiler, "setup")} },
        go: function() { ${compiledCommand(compiler, "go")} },
        reporters: { ${reporterCode.join(",")} }
      };
    `);
    return { ...factory(), globals, inputs: exposedInputs(source), initialized: false, lastOutputs: {} };
  }

  function initializeWidgetGlobals(runtime) {
    runtime.widgets.forEach((widget) => {
      const variable = String(widget?.variable || "").trim();
      if (!variable) return;
      let value;
      if (widget.type === "slider") value = widget.default;
      else if (widget.type === "chooser") value = widget.choices?.[widget.currentChoice] ?? widget.choices?.[0];
      else if (widget.type === "switch") value = Boolean(widget.on);
      else if (widget.type === "inputBox") value = widget.value;
      if (value !== undefined) runtime.workspace.world.observer.setGlobal(variable, value);
    });
  }

  function applyInputs(runtime, values) {
    if (!values || typeof values !== "object") return;
    const inputs = new Map((runtime.inputs || []).map((entry) => [entry.name, entry]));
    Object.entries(values).forEach(([name, value]) => {
      const input = inputs.get(String(name));
      if (input) {
        runtime.workspace.world.observer.setGlobal(input.sourceName, input.type === "switch" ? Boolean(value) : value);
      }
    });
  }

  function runStep(runtime, inputs = null) {
    Object.assign(globalThis, runtime.scope);
    if (!runtime.initialized) {
      initializeWidgetGlobals(runtime);
      applyInputs(runtime, inputs);
      runtime.setup();
      runtime.initialized = true;
    } else {
      applyInputs(runtime, inputs);
    }
    runtime.go();
    const outputs = {};
    Object.entries(runtime.reporters).forEach(([name, reporter]) => {
      try {
        const value = numericValue(reporter());
        if (value !== null) outputs[name] = value;
      } catch (_error) {
        // Non-numeric globals and agent objects are intentionally not exposed.
      }
    });
    return outputs;
  }

  return { isNetLogoPath, declaredGlobals, exposedGlobals, exposedInputs, createRuntime, runStep, numericValue };
});
