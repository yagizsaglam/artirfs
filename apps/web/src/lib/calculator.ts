export type AngleMode = "rad" | "deg";

export interface CalculateOptions {
	angleMode?: AngleMode;
}

type Token =
	| { type: "number"; value: number }
	| { type: "name"; value: string }
	| { type: "op"; value: string }
	| { type: "lparen" }
	| { type: "rparen" };

function tokenize(input: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;
	while (i < input.length) {
		const ch = input[i];
		if (/\s/.test(ch)) {
			i++;
			continue;
		}
		if (/[0-9.]/.test(ch)) {
			const rest = input.slice(i);
			const match = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
			if (!match) throw new Error("invalid number");
			const value = Number(match[0]);
			if (!Number.isFinite(value)) throw new Error("number is too large");
			tokens.push({ type: "number", value });
			i += match[0].length;
			continue;
		}
		if (/[A-Za-zπ]/.test(ch)) {
			const rest = input.slice(i);
			const match = rest.match(/^π|[A-Za-z]+/);
			if (!match) throw new Error("invalid name");
			tokens.push({ type: "name", value: match[0].toLowerCase() });
			i += match[0].length;
			continue;
		}
		if (ch === "×") {
			tokens.push({ type: "op", value: "*" });
			i++;
			continue;
		}
		if (ch === "÷") {
			tokens.push({ type: "op", value: "/" });
			i++;
			continue;
		}
		if (ch === "−") {
			tokens.push({ type: "op", value: "-" });
			i++;
			continue;
		}
		if ("+-*/^%!".includes(ch)) {
			tokens.push({ type: "op", value: ch });
			i++;
			continue;
		}
		if (ch === "(") {
			tokens.push({ type: "lparen" });
			i++;
			continue;
		}
		if (ch === ")") {
			tokens.push({ type: "rparen" });
			i++;
			continue;
		}
		throw new Error(`unexpected character: ${ch}`);
	}
	return tokens;
}

const CONSTANTS: Record<string, number> = {
	pi: Math.PI,
	π: Math.PI,
	e: Math.E
};

const FUNCTIONS = new Set([
	"sin",
	"cos",
	"tan",
	"asin",
	"acos",
	"atan",
	"sqrt",
	"cbrt",
	"abs",
	"ln",
	"log",
	"log10",
	"exp",
	"floor",
	"ceil",
	"round"
]);

function factorial(n: number): number {
	if (!Number.isInteger(n) || n < 0) throw new Error("factorial needs a whole non-negative number");
	if (n > 170) throw new Error("factorial is too large");
	let out = 1;
	for (let i = 2; i <= n; i++) out *= i;
	return out;
}

function applyFunction(name: string, value: number, angleMode: AngleMode): number {
	const toRad = (v: number) => (angleMode === "deg" ? (v * Math.PI) / 180 : v);
	const fromRad = (v: number) => (angleMode === "deg" ? (v * 180) / Math.PI : v);
	switch (name) {
		case "sin":
			return Math.sin(toRad(value));
		case "cos":
			return Math.cos(toRad(value));
		case "tan": {
			const r = toRad(value);
			if (Math.abs(Math.cos(r)) < 1e-12) throw new Error("tan is undefined here");
			return Math.tan(r);
		}
		case "asin":
			if (value < -1 || value > 1) throw new Error("asin needs a value from -1 to 1");
			return fromRad(Math.asin(value));
		case "acos":
			if (value < -1 || value > 1) throw new Error("acos needs a value from -1 to 1");
			return fromRad(Math.acos(value));
		case "atan":
			return fromRad(Math.atan(value));
		case "sqrt":
			if (value < 0) throw new Error("sqrt of a negative number is not real");
			return Math.sqrt(value);
		case "cbrt":
			return Math.cbrt(value);
		case "abs":
			return Math.abs(value);
		case "ln":
			if (value <= 0) throw new Error("ln needs a positive number");
			return Math.log(value);
		case "log":
		case "log10":
			if (value <= 0) throw new Error("log needs a positive number");
			return Math.log10(value);
		case "exp":
			return Math.exp(value);
		case "floor":
			return Math.floor(value);
		case "ceil":
			return Math.ceil(value);
		case "round":
			return Math.round(value);
		default:
			throw new Error(`unknown function: ${name}`);
	}
}

class Parser {
	private pos = 0;
	private readonly tokens: Token[];
	private readonly angleMode: AngleMode;

	constructor(tokens: Token[], angleMode: AngleMode) {
		this.tokens = tokens;
		this.angleMode = angleMode;
	}

	private peek(): Token | undefined {
		return this.tokens[this.pos];
	}

	private take(): Token | undefined {
		return this.tokens[this.pos++];
	}

	private consumeOp(value?: string): boolean {
		const t = this.peek();
		if (t?.type === "op" && (value === undefined || t.value === value)) {
			this.pos++;
			return true;
		}
		return false;
	}

	parse(): number {
		if (this.tokens.length === 0) throw new Error("nothing to calculate");
		const value = this.parseExpression();
		if (this.peek()) throw new Error("unexpected extra input");
		if (!Number.isFinite(value)) throw new Error("result is not finite");
		return value;
	}

	private parseExpression(): number {
		let left = this.parseTerm();
		for (;;) {
			if (this.consumeOp("+")) {
				left += this.parseTerm();
			} else if (this.consumeOp("-")) {
				left -= this.parseTerm();
			} else {
				return left;
			}
		}
	}

	private parseTerm(): number {
		let left = this.parseUnary();
		for (;;) {
			if (this.consumeOp("*")) {
				left *= this.parseUnary();
			} else if (this.consumeOp("/")) {
				const right = this.parseUnary();
				if (right === 0) throw new Error("cannot divide by zero");
				left /= right;
			} else {
				return left;
			}
		}
	}

	private parseUnary(): number {
		if (this.consumeOp("-")) return -this.parseUnary();
		if (this.consumeOp("+")) return this.parseUnary();
		return this.parsePower();
	}

	private parsePower(): number {
		const base = this.parsePostfix();
		if (this.consumeOp("^")) {
			const exponent = this.parseUnary();
			const out = Math.pow(base, exponent);
			if (!Number.isFinite(out)) throw new Error("result is too large");
			return out;
		}
		return base;
	}

	private parsePostfix(): number {
		let value = this.parsePrimary();
		for (;;) {
			if (this.consumeOp("!")) {
				value = factorial(value);
			} else if (this.consumeOp("%")) {
				value = value / 100;
			} else {
				return value;
			}
		}
	}

	private parsePrimary(): number {
		const token = this.take();
		if (!token) throw new Error("the expression is incomplete");
		if (token.type === "number") return token.value;
		if (token.type === "lparen") {
			const value = this.parseExpression();
			const close = this.take();
			if (!close || close.type !== "rparen") throw new Error("missing closing parenthesis");
			return value;
		}
		if (token.type === "name") {
			const name = token.value;
			if (name in CONSTANTS) return CONSTANTS[name];
			if (!FUNCTIONS.has(name)) throw new Error(`unknown name: ${name}`);
			const next = this.peek();
			if (!next || next.type !== "lparen") throw new Error(`${name} needs parentheses, like ${name}(30)`);
			this.pos++;
			const arg = this.parseExpression();
			const close = this.take();
			if (!close || close.type !== "rparen") throw new Error("missing closing parenthesis");
			return applyFunction(name, arg, this.angleMode);
		}
		throw new Error("unexpected expression");
	}
}

export function evaluateExpression(input: string, options: CalculateOptions = {}): number {
	const angleMode = options.angleMode ?? "rad";
	return new Parser(tokenize(String(input)), angleMode).parse();
}

export function formatCalculatorResult(value: number): string {
	if (!Number.isFinite(value)) return "error";
	if (Object.is(value, -0) || value === 0) return "0";
	const abs = Math.abs(value);
	if (abs >= 1e15 || abs < 1e-9) return value.toExponential(10).replace(/\.?0+e/, "e");
	const text = Number(value.toPrecision(12)).toString();
	return text;
}
