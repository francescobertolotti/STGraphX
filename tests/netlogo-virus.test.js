/* Copyright (c) 2026 Francesco Bertolotti. */

const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");

global.window = global;
global.document = { createElement: () => ({ getContext: () => ({}), style: {} }) };
vm.runInThisContext(fs.readFileSync(path.join(root, "vendor/netlogo-web/tortoise-engine.min.js"), "utf8"));
vm.runInThisContext(fs.readFileSync(path.join(root, "vendor/netlogo-web/tortoise-compiler.js"), "utf8"));

const netlogo = require("../netlogo-web-support.js");
const runtime = netlogo.createRuntime(fs.readFileSync(path.join(__dirname, "fixtures/netlogo/Virus.nlogox"), "utf8"));
assert(runtime.inputs.some((entry) => entry.name === "number_people" && entry.type === "slider"));
const first = netlogo.runStep(runtime, { number_people: 20, chance_recover: 60 });
const second = netlogo.runStep(runtime);

assert(Number.isFinite(first.percent_infected));
assert(Number.isFinite(second.percent_infected));
assert.strictEqual(first.carrying_capacity, 300);
assert(!Object.hasOwn(first, "%infected"));
assert.strictEqual(runtime.workspace.world.observer.getGlobal("number-people"), 20);
assert.strictEqual(runtime.workspace.world.observer.getGlobal("chance-recover"), 60);
console.log("netlogo Virus.nlogox test passed");
