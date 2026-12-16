import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateExpression, formatCalculatorResult } from "./calculator.ts";

test("basic arithmetic and precedence", () => {
	assert.equal(evaluateExpression("2 + 3 * 4"), 14);
	assert.equal(evaluateExpression("(2 + 3) * 4"), 20);
	assert.equal(evaluateExpression("10 / 4"), 2.5);
	assert.equal(evaluateExpression("-2 ^ 2"), -4);
	assert.equal(evaluateExpression("2 ^ 3 ^ 2"), 512);
});

test("functions, constants and angle modes", () => {
	assert.ok(Math.abs(evaluateExpression("sin(30)", { angleMode: "deg" }) - 0.5) < 1e-12);
	assert.ok(Math.abs(evaluateExpression("cos(pi)") + 1) < 1e-12);
	assert.ok(Math.abs(evaluateExpression("sqrt(81)") - 9) < 1e-12);
	assert.ok(Math.abs(evaluateExpression("log(1000)") - 3) < 1e-12);
	assert.equal(evaluateExpression("5!"), 120);
	assert.equal(evaluateExpression("50%"), 0.5);
	assert.equal(evaluateExpression("2 × 3 + 4 ÷ 2"), 8);
});

test("rejects unsafe or invalid expressions", () => {
	assert.throws(() => evaluateExpression("__import__('os')"), /unexpected character|unknown/);
	assert.throws(() => evaluateExpression("1 / 0"), /divide by zero/);
	assert.throws(() => evaluateExpression("sqrt(-1)"), /negative/);
	assert.throws(() => evaluateExpression("2 +"), /incomplete/);
	assert.throws(() => evaluateExpression(""), /nothing/);
});

test("formats results readably", () => {
	assert.equal(formatCalculatorResult(2 + 2), "4");
	assert.equal(formatCalculatorResult(1 / 3), "0.333333333333");
	assert.equal(formatCalculatorResult(1e20), "1e+20");
});
