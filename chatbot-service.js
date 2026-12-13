/*
 * Read-only Socratic tutor backed by the OpenAI Responses API.
 * The service receives a model snapshot but deliberately exposes no tools and
 * never writes to the model or the filesystem.
 */
(function initChatbotService(global) {

function readCorpus(root, folders = ["help", "libro"]) {
  const fs = require("fs");
  const path = require("path");
  const chunks = [];
  const walk = (directory) => {
    if (!fs.existsSync(directory)) return;
    fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) return walk(absolute);
      if (!entry.isFile() || !/\.(md|json)$/iu.test(entry.name)) return;
      const relative = path.relative(root, absolute).replace(/\\/gu, "/");
      const text = fs.readFileSync(absolute, "utf8");
      let heading = "";
      text.split(/\r?\n/gu).forEach((part) => {
        const nextHeading = /^(#{1,6})\s+(.+)$/u.exec(part);
        if (nextHeading) heading = nextHeading[2].trim();
        if (part.trim().length >= 90) chunks.push({ source: relative, heading, text: part.trim() });
      });
    });
  };
  folders.forEach((folder) => walk(path.join(root, folder)));
  return chunks;
}

function keywords(text) {
  return new Set(String(text || "").toLocaleLowerCase("it").match(/[\p{L}\p{N}_-]{3,}/gu) || []);
}

function relevantReferences(corpus, question, model) {
  const terms = keywords(`${question}\n${JSON.stringify(model || {})}`);
  return corpus
    .map((item) => ({ ...item, score: [...keywords(`${item.heading} ${item.text}`)].filter((word) => terms.has(word)).length }))
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 8)
    .map((item) => ({ ...item, text: item.text.slice(0, 1200) }));
}

function modelDigest(model) {
  const source = model && typeof model === "object" ? model : {};
  return JSON.stringify({
    title: source.modelTitle || "",
    execution: source.execution || {},
    nodes: Array.isArray(source.nodes) ? source.nodes.map((node) => ({
      name: node.name, type: node.type || node.shape, global: Boolean(node.global),
      valueExpression: node.valueExpression || node.stateTransition || "", initialState: node.initialState || "",
    })) : [],
    edges: Array.isArray(source.edges) ? source.edges.map((edge) => ({ from: edge.from, to: edge.to, relationType: edge.relationType })) : [],
  }).slice(0, 28000);
}

const TUTOR_MODELS = new Set(["gpt-6-luna", "gpt-6.1-terra", "gpt-6.1-sol"]);
const RESPONSE_LENGTHS = {
  short: { words: 100, instruction: "Use a brief answer: normally one compact paragraph, plus at most one follow-up question." },
  medium: { words: 260, instruction: "Use a medium-length answer: explain the key idea, then add one or two useful follow-up questions or checks." },
  long: { words: 520, instruction: "Use a thorough answer: develop the reasoning with clear structure, examples or equations when useful, then add one or two useful follow-up questions or checks." },
};
const STEL_GUIDE = `STEL / STGraphX expression grammar: scalar, vector and matrix values are supported; many mathematical operators and functions are vectorized. Arithmetic: + - * / ^, comparisons < <= > >= == !=, logical ! / not, && / and, || / or. # concatenates a value/vector and ## deconcatenates a vector: n ## vector removes the first n values, vector ## n removes the last n. Constants: pi, e. Common functions: abs, min, max, sqrt, pow, exp, log, log10, sin, cos, tan, round, floor, ceil, if(condition, value, ..., default), piecewise(cx, cy, x), spline(cx, cy, x), range(stop) or range(start, stop[, step]), array(axis..., expr), size, sum, average, stdev, append, flatten, row, col, setAt, getProperty, getModelProperty, readData. Vectors use [a,b]; matrices use [[a,b],[c,d]]; indexing and slicing use v[i], v[start:end], and negative indexes. In array expressions, $0, $1... are axis values and $i0, $i1... their indices. State transitions may use this and integral(x); time variables are time, t0, t1 and timeD (with dt retained as a compatibility alias). Validate a formula against node names, connected/global variables, value types and the state/parameter role before suggesting a correction.`;

function isTutorQuestionInScope(question, model = null) {
  const text = String(question || "").toLocaleLowerCase();
  // Do not make a learner know our vocabulary before they can ask.  The tutor
  // receives the model and its own instructions, so a refusal is reserved for
  // requests that are plainly unrelated to this learning environment.
  if (/\b(meteo|weather|ricetta|recipe|calcio|football|politica|politics|film|musica|music|barzelletta|joke|celebrity|oroscopo|horoscope|borsa|stock market|viaggio|travel)\b/u.test(text)) {
    return false;
  }
  if (/\b(sistem[ai]|dynamic|dinamic[ai]|modell|model|simul|variabil|variable|parametr|parameter|stato|state|flusso|flow|stock|causal|feedback|retroazion|equazion|equation|graf[oi]|graph|relazion|relationship|scenario)\b/u.test(text)) {
    return true;
  }
  return text.length >= 3 && text.length <= 2000;
}

function isFormulaQuestion(question) {
  return /\b(formula|formule|equazion|equation|espression|expression|sintassi|syntax|funzion|function|operatore|operator|stel|errore|error|corregg|correct|valid[ao]|parse)\b|[=+*/^\[\]{}()]/iu.test(String(question || ""));
}

function responseOutputText(payload) {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }
  return (Array.isArray(payload?.output) ? payload.output : [])
    .flatMap((item) => Array.isArray(item?.content) ? item.content : [])
    .map((part) => String(part?.text ?? part?.text?.value ?? "").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function createChatbotService({ rootDir, apiKeyProvider, corpusProvider }) {
  let corpus;
  const getCorpus = () => corpus ||= corpusProvider ? Promise.resolve().then(corpusProvider) : Promise.resolve(readCorpus(rootDir));
  return {
    async ask({ question, history = [], model, apiKey = "", modelName = "gpt-6-luna", responseLength = "medium" } = {}) {
      const key = String(apiKey || apiKeyProvider?.() || "").trim();
      if (!key) throw new Error("OpenAI API key is not configured.");
      const prompt = String(question || "").trim();
      if (!prompt) throw new Error("Enter a question for the tutor.");
      if (!isTutorQuestionInScope(prompt, model)) return { outOfScope: true, answer: "", references: [] };
      const references = relevantReferences(await getCorpus(), prompt, model);
      const sources = references.map((item) => `[${item.source}${item.heading ? `, § ${item.heading}` : ""}]\n${item.text}`).join("\n\n");
      const formulaGuide = isFormulaQuestion(prompt) ? `\n\nSTEL FORMULA REFERENCE\n${STEL_GUIDE}` : "";
      const length = RESPONSE_LENGTHS[responseLength] || RESPONSE_LENGTHS.medium;
      const instructions = `You are a read-only tutor for a system-dynamics learning application. Always reply in the same language as the user's most recent question. Never modify, execute, create, delete, or propose UI actions. First answer a precise question directly, accurately and concisely. Then add one or two follow-up questions or checks that help the learner reason more deeply. Base claims about the current model only on MODEL CONTEXT. When the supplied references support an idea, cite them exactly using [path, § heading]. Do not invent citations. If evidence is insufficient, say which model detail or concept the learner should examine next. For formula questions, use STEL FORMULA REFERENCE to explain, validate and correct expressions. Use LaTex between $...$ or $$...$$ when mathematical notation improves clarity. ${length.instruction} Keep the response under ${length.words} words.` + formulaGuide;
      const recent = Array.isArray(history) ? history.slice(-8).map((item) => ({ role: item.role === "assistant" ? "assistant" : "user", content: String(item.content || "").slice(0, 2500) })) : [];
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: TUTOR_MODELS.has(String(modelName)) ? String(modelName) : "gpt-6-luna", instructions, input: [
          ...recent,
          { role: "user", content: `QUESTION\n${prompt}\n\nMODEL CONTEXT\n${modelDigest(model)}\n\nREFERENCE EXCERPTS\n${sources || "No relevant local excerpt was found."}` },
        ] }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error?.message || "OpenAI request failed.");
      return { answer: responseOutputText(payload), references: references.map(({ source, heading }) => ({ source, heading })) };
    },
  };
}

const service = { createChatbotService, responseOutputText, isTutorQuestionInScope, isFormulaQuestion, RESPONSE_LENGTHS };
if (typeof module !== "undefined" && module.exports) module.exports = service;
else global.DSGraphChatbotService = service;
})(globalThis);
