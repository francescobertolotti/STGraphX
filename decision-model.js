/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */
(function initDecisionModels(global) {
  function placeholders(text) {
    return [...String(text ?? "").matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((match) => match[1]);
  }
  function interpolate(text, values) {
    return String(text ?? "").replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_match, name) => String(values[name]));
  }
  function validate(config, values) {
    const type = String(config?.resultType ?? "predicate");
    if (!["predicate", "choice", "score"].includes(type)) return "Decision Model result type is invalid";
    if (!String(config?.instructions ?? "").trim()) return "Decision Model instructions are required";
    if (type === "choice" && (!Array.isArray(config?.choices) || config.choices.length === 0)) return "Decision Model choices are required";
    if (
      type === "score"
      && (!Number.isSafeInteger(Number(config?.minimum))
        || !Number.isSafeInteger(Number(config?.maximum))
        || !(Number(config.minimum) < Number(config.maximum))
        || Number(config.maximum) - Number(config.minimum) + 1 > 10)
    ) return "Decision Model score range must contain 2 to 10 increasing integers";
    for (const name of placeholders(`${config?.instructions ?? ""}\n${config?.input ?? ""}`)) {
      if (!Number.isFinite(Number(values?.[name]))) return `Decision Model value {${name}} must be numeric`;
    }
    return "";
  }
  async function decide(config, values) {
    const error = validate(config, values);
    if (error) throw new Error(error);
    const question = { type: config.resultType, name: "result", instructions: interpolate(config.instructions, values) };
    if (config.resultType === "choice") {
      question.choices = config.choices.map((entry) => ({
        value: String(entry),
        description: `Return ${entry}.`,
      }));
    }
    if (config.resultType === "score") {
      question.levels = Array.from(
        { length: Number(config.maximum) - Number(config.minimum) + 1 },
        (_v, index) => {
          const value = Number(config.minimum) + index;
          return { label: String(value), description: `Score ${value}.` };
        },
      );
    }
    const payload = { input: interpolate(config.input, values), questions: [question] };
    let body;
    if (global.DSGraphOpenaiSession?.useDirectRequest()) {
      body = await global.DSGraphOpenaiSession.decisions(payload);
    } else {
      const response = await fetch("/api/decisions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      body = await response.json();
      if (!response.ok) throw new Error(body.error || "Decision Model request failed");
    }
    const answer = body.answers?.[0] || {};
    if (answer.type === "refusal") throw new Error("Decision Model request was refused");
    let value = config.resultType === "predicate"
      ? answer.probability
      : Number(config.minimum) + Number(answer.score);
    if (config.resultType === "choice") {
      const choices = config.choices.map((entry) => String(entry));
      const index = choices.indexOf(String(answer.choice));
      if (index < 0) throw new Error("Decision Model returned an unknown choice");
      value = choices.some((entry) => !Number.isFinite(Number(entry))) ? index : Number(choices[index]);
    }
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) throw new Error("Decision Model returned a non-numeric value");
    return numeric;
  }
  global.DSGraphDecisionModels = { placeholders, validate, decide };
})(globalThis);
