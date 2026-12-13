"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const root = path.join(__dirname, "..");

function page(hostname = "example.github.io", protocol = "https:") {
  const requests = [];
  const context = vm.createContext({
    location: { hostname, protocol },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (!options?.method) {
        assert.ok(!url.startsWith("/"), "Reference paths must preserve the project subdirectory");
        assert.ok(!options.headers?.Authorization, "Reference requests must not receive the key");
        return { ok: true, text: async () => "# Modelli\n" + "Un modello descrive variabili e relazioni dinamiche. ".repeat(4) };
      }
      return { ok: true, json: async () => url.endsWith("/decisions")
        ? { answers: [{ type: "choice", choice: "1" }] }
        : { output_text: "Test answer" } };
    },
  });
  for (const file of ["chatbot-service.js", "openai-session.js", "decision-model.js"]) {
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: file });
  }
  return { context, requests, session: context.DSGraphOpenaiSession };
}

(async () => {
  const { context, requests, session } = page();
  assert.equal(session.useDirectRequest(), true);
  await assert.rejects(session.decisions({}), /Enter and save/);
  await assert.rejects(session.ask({ question: "Spiega questo modello" }), /not configured/);
  assert.equal(requests.length, 0, "Missing credentials must not hit a static server endpoint");

  // Exercise the real save button handler without a server or browser storage.
  let save;
  const input = { value: " test-session-key " };
  let status;
  Object.assign(context, {
    window: context,
    saveOpenaiApiKeyBtn: { addEventListener: (_event, handler) => { save = handler; } },
    openaiApiKeyInput: input,
    setStatus: (message, error) => { status = { message, error }; },
  });
  const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const start = app.indexOf('saveOpenaiApiKeyBtn?.addEventListener("click"');
  vm.runInContext(app.slice(start, app.indexOf("\n});", start) + 4), context);
  await save();
  assert.equal(status.error, false);
  assert.equal(input.value, "");
  assert.ok(input.placeholder);
  assert.equal(requests.length, 0, "Saving a key must not make any network request");

  const result = await session.ask({ question: "Spiega questo modello", model: {}, responseLength: "short" });
  assert.equal(result.answer, "Test answer");
  const choice = await context.DSGraphDecisionModels.decide({
    instructions: "Choose a number", input: "test", resultType: "choice", choices: ["0", "1"],
  }, {});
  assert.equal(choice, 1);
  const apiRequests = requests.filter(({ options }) => options?.method);
  assert.equal(apiRequests.length, 2);
  for (const { url, options } of apiRequests) {
    assert.ok(url.startsWith("https://api.openai.com/v1/"));
    assert.equal(options.headers.Authorization, "Bearer test-session-key");
    assert.ok(!options.body.includes("test-session-key"));
  }
  assert.ok(!JSON.stringify(session).includes("test-session-key"));
  session.saveKey("replacement-test-key");
  await session.decisions({});
  assert.equal(requests.at(-1).options.headers.Authorization, "Bearer replacement-test-key");

  const reloaded = page();
  await assert.rejects(reloaded.session.decisions({}), /Enter and save/);
  const local = page("localhost", "http:");
  assert.equal(local.session.useDirectRequest(), false, "Keep local env-key fallback");
  local.session.saveKey("local-test-key");
  assert.equal(local.session.useDirectRequest(), true);
  assert.equal(page("localhost").session.useDirectRequest("per-question-key"), true);

  context.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: "Invalid API key" } }) });
  await assert.rejects(session.decisions({}), /Invalid API key/);
  await assert.rejects(session.ask({ question: "Spiega questo modello" }), /Invalid API key/);
  console.log("openai-session.test.js: ok");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
