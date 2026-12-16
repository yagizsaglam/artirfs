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


type LogicToken = { type: "id" | "op" | "lparen" | "rparen" | "end"; value: string; pos: number };

function tokenizeLogic(input: string): LogicToken[] {
	const tokens: LogicToken[] = [];
	let i = 0;
	while (i < input.length) {
		const ch = input[i];
		if (/\s/.test(ch)) {
			i++;
			continue;
		}
		if (ch === "(") {
			tokens.push({ type: "lparen", value: "(", pos: i++ });
			continue;
		}
		if (ch === ")") {
			tokens.push({ type: "rparen", value: ")", pos: i++ });
			continue;
		}
		const two = input.slice(i, i + 2);
		if (two === "->" || two === "=>") {
			tokens.push({ type: "op", value: "->", pos: i });
			i += 2;
			continue;
		}
		if (ch === "!" || ch === "~" || ch === "&" || ch === "|") {
			tokens.push({ type: "op", value: ch, pos: i++ });
			continue;
		}
		if (/[a-zA-Z_]/.test(ch)) {
			let j = i;
			while (j < input.length && /[a-zA-Z0-9_]/.test(input[j])) j++;
			const word = input.slice(i, j).toLowerCase();
			if (word === "and" || word === "or" || word === "not" || word === "implies") {
				tokens.push({ type: "op", value: word === "implies" ? "->" : word, pos: i });
			} else if (word === "true" || word === "false") {
				tokens.push({ type: "id", value: word, pos: i });
			} else {
				tokens.push({ type: "id", value: input.slice(i, j), pos: i });
			}
			i = j;
			continue;
		}
		throw new Error(`unexpected logic character '${ch}' at ${i}`);
	}
	tokens.push({ type: "end", value: "", pos: input.length });
	return tokens;
}

class LogicParser {
	i = 0;
	tokens: LogicToken[];
	constructor(tokens: LogicToken[]) {
		this.tokens = tokens;
	}
	peek(): LogicToken {
		return this.tokens[this.i];
	}
	take(): LogicToken {
		return this.tokens[this.i++];
	}
	parse(): Statement {
		const stmt = this.parseImplies();
		if (this.peek().type !== "end") throw new Error(`unexpected logic token '${this.peek().value}' at ${this.peek().pos}`);
		return stmt;
	}
	parseImplies(): Statement {
		const left = this.parseOr();
		const t = this.peek();
		if (t.type === "op" && t.value === "->") {
			this.take();
			const right = this.parseImplies();
			return { kind: "implies", left, right };
		}
		return left;
	}
	parseOr(): Statement {
		let left = this.parseAnd();
		for (;;) {
			const t = this.peek();
			if (t.type === "op" && (t.value === "or" || t.value === "|")) {
				this.take();
				left = { kind: "or", left, right: this.parseAnd() };
			} else return left;
		}
	}
	parseAnd(): Statement {
		let left = this.parseNot();
		for (;;) {
			const t = this.peek();
			if (t.type === "op" && (t.value === "and" || t.value === "&")) {
				this.take();
				left = { kind: "and", left, right: this.parseNot() };
			} else return left;
		}
	}
	parseNot(): Statement {
		const t = this.peek();
		if (t.type === "op" && (t.value === "not" || t.value === "!" || t.value === "~")) {
			this.take();
			return { kind: "not", statement: this.parseNot() };
		}
		return this.parsePrimary();
	}
	parsePrimary(): Statement {
		const t = this.take();
		if (t.type === "id") {
			if (t.value === "true") return { kind: "truth", value: true };
			if (t.value === "false") return { kind: "truth", value: false };
			return { kind: "prop", name: t.value };
		}
		if (t.type === "lparen") {
			const s = this.parseImplies();
			const close = this.take();
			if (close.type !== "rparen") throw new Error(`expected ')' at ${close.pos}`);
			return s;
		}
		throw new Error(`unexpected logic token '${t.value}' at ${t.pos}`);
	}
}

export function parseLogicStatement(input: string): Statement {
	return new LogicParser(tokenizeLogic(input)).parse();
}
