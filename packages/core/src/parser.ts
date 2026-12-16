import { ratFromString, type Expr, type Statement } from "./math.ts";

type Token = { type: "num" | "id" | "op" | "lparen" | "rparen" | "end"; value: string; pos: number };

function tokenize(input: string): Token[] {
	// allow simple implicit multiplication: 2x, 2(x+1), (x+1)(x-1)
	const normalized = input
		.replace(/(\d)\s*([a-zA-Z])/g, "$1*$2")
		.replace(/(\d)\s*\(/g, "$1*(")
		.replace(/\)\s*([a-zA-Z(])/g, ")*$1")
		.replace(/^\s*-/, "-");
	const tokens: Token[] = [];
	let i = 0;
	while (i < normalized.length) {
		const ch = normalized[i];
		if (/\s/.test(ch)) {
			i++;
			continue;
		}
		if (/\d/.test(ch) || (ch === "." && /\d/.test(normalized[i + 1] ?? ""))) {
			let j = i;
			while (j < normalized.length && /[\d.]/.test(normalized[j])) j++;
			tokens.push({ type: "num", value: normalized.slice(i, j), pos: i });
			i = j;
			continue;
		}
		if (/[a-zA-Z_]/.test(ch)) {
			let j = i;
			while (j < normalized.length && /[a-zA-Z0-9_]/.test(normalized[j])) j++;
			tokens.push({ type: "id", value: normalized.slice(i, j), pos: i });
			i = j;
			continue;
		}
		if (ch === "(") {
			tokens.push({ type: "lparen", value: ch, pos: i++ });
			continue;
		}
		if (ch === ")") {
			tokens.push({ type: "rparen", value: ch, pos: i++ });
			continue;
		}
		const two = normalized.slice(i, i + 2);
		if (two === "<=" || two === ">=") {
			tokens.push({ type: "op", value: two, pos: i });
			i += 2;
			continue;
		}
		if ("+-*/=<>".includes(ch)) {
			tokens.push({ type: "op", value: ch, pos: i++ });
			continue;
		}
		throw new Error(`unexpected character '${ch}' at ${i}`);
	}
	tokens.push({ type: "end", value: "", pos: normalized.length });
	return tokens;
}

class Parser {
	i = 0;
	tokens: Token[];
	constructor(tokens: Token[]) {
		this.tokens = tokens;
	}
	peek(): Token {
		return this.tokens[this.i];
	}
	take(): Token {
		return this.tokens[this.i++];
	}
	expect(value: string) {
		const t = this.take();
		if (t.value !== value) throw new Error(`expected '${value}' at ${t.pos}, got '${t.value}'`);
	}
	parseExpression(): Expr {
		let left = this.parseTerm();
		for (;;) {
			const t = this.peek();
			if (t.type === "op" && (t.value === "+" || t.value === "-")) {
				this.take();
				const right = this.parseTerm();
				left = { kind: t.value === "+" ? "add" : "sub", left, right };
			} else return left;
		}
	}
	parseTerm(): Expr {
		let left = this.parseUnary();
		for (;;) {
			const t = this.peek();
			if (t.type === "op" && (t.value === "*" || t.value === "/")) {
				this.take();
				const right = this.parseUnary();
				left = { kind: t.value === "*" ? "mul" : "div", left, right };
			} else return left;
		}
	}
	parseUnary(): Expr {
		const t = this.peek();
		if (t.type === "op" && (t.value === "-" || t.value === "+")) {
			this.take();
			const inner = this.parseUnary();
			return t.value === "-" ? { kind: "neg", value: inner } : inner;
		}
		return this.parsePrimary();
	}
	parsePrimary(): Expr {
		const t = this.take();
		if (t.type === "num") return { kind: "num", value: ratFromString(t.value) };
		if (t.type === "id") return { kind: "var", name: t.value };
		if (t.type === "lparen") {
			const e = this.parseExpression();
			this.expect(")");
			return e;
		}
		throw new Error(`unexpected token '${t.value}' at ${t.pos}`);
	}
	parseStatement(): Statement {
		const left = this.parseExpression();
		const op = this.take();
		if (op.type !== "op" || !["=", "<", "<=", ">", ">="].includes(op.value)) {
			throw new Error(`expected comparison at ${op.pos}, got '${op.value}'`);
		}
		const right = this.parseExpression();
		if (this.peek().type !== "end") throw new Error(`unexpected token '${this.peek().value}' at ${this.peek().pos}`);
		if (op.value === "=") return { kind: "eq", left, right };
		if (op.value === "<") return { kind: "lt", left, right };
		if (op.value === "<=") return { kind: "lte", left, right };
		if (op.value === ">") return { kind: "lt", left: right, right: left };
		return { kind: "lte", left: right, right: left };
	}
}

export function parseStatement(input: string): Statement {
	return new Parser(tokenize(input)).parseStatement();
}
