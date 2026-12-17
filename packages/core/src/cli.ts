#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { judgeProblem, type ProblemRequest } from "./judge.ts";
import { parseStatement } from "./parser.ts";
import { proveStatement, solveLinearEquation, ratToString } from "./math.ts";
import { answerWorldQuestion, isActiveWorldPack, isWorldAspect, type WorldPack } from "./world.ts";

function readInput(args: string[]): string {
	const textArg = args.find((a) => !a.startsWith("--"));
	if (!textArg || textArg === "-") return fs.readFileSync(0, "utf8");
	if (fs.existsSync(textArg)) return fs.readFileSync(textArg, "utf8");
	return textArg;
}

const bigintReplacer = (_key: string, value: unknown) => (typeof value === "bigint" ? value.toString() : value);

function flagValue(args: string[], name: string, fallback: string): string {
	const i = args.indexOf(name);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
}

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
	} else if (cmd === "world") {
		const packs = path.resolve(flagValue(rest, "--packs", "docs/teaching/world"));
		const aspect = flagValue(rest, "--aspect", "what");
		if (!isWorldAspect(aspect)) throw new Error(`unknown aspect: ${aspect}`);
		let concept = "";
		for (let i = 0; i < rest.length; i++) {
			if (rest[i] === "--aspect" || rest[i] === "--packs") {
				i++;
				continue;
			}
			if (!rest[i].startsWith("--")) {
				concept = rest[i];
				break;
			}
		}
		if (!concept) throw new Error("usage: core world <concept> [--aspect what|why|how|without|alternatives|failures|examples|non-examples|questions] [--packs dir]");
		const worldPacks: WorldPack[] = fs.existsSync(packs)
			? fs
					.readdirSync(packs)
					.filter((entry) => entry.endsWith(".json"))
					.map((entry) => JSON.parse(fs.readFileSync(path.join(packs, entry), "utf8")) as WorldPack)
					.filter((pack) => isActiveWorldPack(pack))
			: [];
		const answer = answerWorldQuestion(worldPacks, { concept, aspect });
		console.log(JSON.stringify(answer, null, 2));
		process.exitCode = answer.status === "known" ? 0 : 2;
	} else {
		console.error("usage: core judge '<json problem>' | core proof '<math statement>' | core world <concept> [--aspect what] [--packs docs/teaching/world]");
		console.error("example: core proof '2*x + 4 = 10' (note * for multiplication)");
		process.exit(1);
	}
} catch (err) {
	console.error(`core: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
}
