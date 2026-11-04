/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Francesco Bertolotti.
 */

const assert = require("assert");

const originalFetch = global.fetch;
let request = null;
global.fetch = async (_url, options) => {
  request = JSON.parse(options.body);
  const answer = request.questions[0].type === "choice"
    ? { type: "choice", choice: request.questions[0].choices[0].value === "low" ? "medium" : "1" }
    : { type: "score", score: 1.25 };
  return { ok: true, json: async () => ({ answers: [answer] }) };
};

require("../decision-model.js");

(async () => {
  const choice = await global.DSGraphDecisionModels.decide({
    instructions: "Choose a number.", input: "yes", resultType: "choice", choices: ["0", "1"],
  }, {});
  assert.strictEqual(choice, 1);
  assert.deepStrictEqual(request.questions[0].choices, [
    { value: "0", description: "Return 0." },
    { value: "1", description: "Return 1." },
  ]);

  const textChoice = await global.DSGraphDecisionModels.decide({
    instructions: "Choose a label.", input: "yes", resultType: "choice", choices: ["low", "medium", "high"],
  }, {});
  assert.strictEqual(textChoice, 1);
  assert.strictEqual(global.DSGraphDecisionModels.validate({
    instructions: "Choose a label.", resultType: "choice", choices: ["low", "medium"],
  }, {}), "");

  const score = await global.DSGraphDecisionModels.decide({
    instructions: "Give a score.", input: "yes", resultType: "score", minimum: 10, maximum: 12,
  }, {});
  assert.strictEqual(score, 11.25);
  assert.deepStrictEqual(request.questions[0].levels.map((level) => level.label), ["10", "11", "12"]);
  assert.match(
    global.DSGraphDecisionModels.validate({ instructions: "x", resultType: "score", minimum: 0, maximum: 10 }, {}),
    /2 to 10/,
  );
  console.log("decision-model tests passed");
})().finally(() => {
  global.fetch = originalFetch;
});
