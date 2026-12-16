#!/usr/bin/env node
import fs from "node:fs";
import { judgeProblem, type ProblemRequest } from "./judge.ts";
import { parseStatement } from "./parser.ts";
import { proveStatement, solveLinearEquation, ratToString } from "./math.ts";

function readInput(args: string[]): string {
	const textArg = args.find((a) => !a.startsWith("--"));
	if (!textArg || textArg === "-") return fs.readFileSync(0, "utf8");
	if (fs.existsSync(textArg)) return fs.readFileSync(textArg, "utf8");
	return textArg;
}

const bigintReplacer = (_key: string, value: unknown) => (typeof value === "bigint" ? value.toString() : value);

const [cmd, ...rest] = process.argv.slice(2);
try {
	if (cmd === "judge") {
		const raw = readInput(rest);
		const parsed = JSON.parse(raw) as ProblemRequest;
		const result = judgeProblem(parsed);
		console.log(JSON.stringify(result, bigintReplacer, 2));
	} else if (cmd === "proof") {
		const raw = readInput(rest).trim();
		const statement = parseStatement(raw);
		const linear = solveLinearEquation(statement);
		const result = linear
			? { variable: linear.variable, value: ratToString(linear.value), proof: linear.proof }
			: proveStatement(statement);
		console.log(JSON.stringify(result, bigintReplacer, 2));
	} else {
		console.error("usage: core judge '<json problem>' | core proof '<math statement>'");
		console.error("example: core proof '2*x + 4 = 10' (note * for multiplication)");
		process.exit(1);
	}
} catch (err) {
	console.error(`core: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
}
