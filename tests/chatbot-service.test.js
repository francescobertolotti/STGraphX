"use strict";

const assert = require("assert");
const { createChatbotService, isTutorQuestionInScope, RESPONSE_LENGTHS } = require("../chatbot-service.js");

assert.equal(isTutorQuestionInScope("Quali sono le equazioni di Lotka-Volterra?"), true);
assert.equal(isTutorQuestionInScope("Perché questa variabile aumenta?"), true);
assert.equal(isTutorQuestionInScope("Dammi una ricetta per la carbonara"), false);
assert.equal(RESPONSE_LENGTHS.short.words < RESPONSE_LENGTHS.medium.words, true);
assert.equal(RESPONSE_LENGTHS.medium.words < RESPONSE_LENGTHS.long.words, true);

(async () => {
  const originalFetch = global.fetch;
  let requestBody = null;
  global.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ output_text: "ok" }) };
  };
  try {
    const tutor = createChatbotService({ rootDir: process.cwd(), apiKeyProvider: () => "test-key" });
    const result = await tutor.ask({ question: "Spiegami Lotka-Volterra", responseLength: "short" });
    assert.equal(result.answer, "ok");
    assert.match(requestBody.instructions, /brief answer/u);
    assert.match(requestBody.instructions, /under 100 words/u);
  } finally {
    global.fetch = originalFetch;
  }
  console.log("chatbot-service.test.js: ok");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
