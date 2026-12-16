export type Rational = { n: bigint; d: bigint };

function gcd(a: bigint, b: bigint): bigint {
	let x = a < 0n ? -a : a;
	let y = b < 0n ? -b : b;
	while (y !== 0n) {
		const t = x % y;
		x = y;
		y = t;
	}
	return x === 0n ? 1n : x;
}

export function rat(n: bigint | number, d: bigint | number = 1n): Rational {
	let nn = BigInt(n);
	let dd = BigInt(d);
	if (dd === 0n) throw new Error("division by zero");
	if (dd < 0n) {
		nn = -nn;
		dd = -dd;
	}
	const g = gcd(nn, dd);
	return { n: nn / g, d: dd / g };
}

export function ratFromString(text: string): Rational {
	const t = text.trim();
	if (t.includes("/")) {
		const [a, b] = t.split("/");
		return rat(BigInt(a), BigInt(b));
	}
	if (/^-?\d+\.\d+$/.test(t)) {
		const neg = t.startsWith("-");
		const [whole, frac] = t.replace("-", "").split(".");
		const denom = 10n ** BigInt(frac.length);
		const num = BigInt(whole) * denom + BigInt(frac);
		return rat(neg ? -num : num, denom);
	}
	return rat(BigInt(t));
}

export function add(a: Rational, b: Rational): Rational {
	return rat(a.n * b.d + b.n * a.d, a.d * b.d);
}
export function sub(a: Rational, b: Rational): Rational {
	return rat(a.n * b.d - b.n * a.d, a.d * b.d);
}
export function mul(a: Rational, b: Rational): Rational {
	return rat(a.n * b.n, a.d * b.d);
}
export function div(a: Rational, b: Rational): Rational {
	if (b.n === 0n) throw new Error("division by zero");
	return rat(a.n * b.d, a.d * b.n);
}
export function neg(a: Rational): Rational {
	return rat(-a.n, a.d);
}
export function eqRat(a: Rational, b: Rational): boolean {
	return a.n === b.n && a.d === b.d;
}
export function cmpRat(a: Rational, b: Rational): number {
	const left = a.n * b.d;
	const right = b.n * a.d;
	return left === right ? 0 : left < right ? -1 : 1;
}
export function ratToString(a: Rational): string {
	return a.d === 1n ? a.n.toString() : `${a.n}/${a.d}`;
}

export type Expr =
	| { kind: "num"; value: Rational }
	| { kind: "var"; name: string }
	| { kind: "add" | "sub" | "mul" | "div"; left: Expr; right: Expr }
	| { kind: "neg"; value: Expr };

export type Statement =
	| { kind: "eq" | "lt" | "lte"; left: Expr; right: Expr }
	| { kind: "prop"; name: string }
	| { kind: "not"; statement: Statement }
	| { kind: "and" | "or" | "implies"; left: Statement; right: Statement }
	| { kind: "truth"; value: boolean };

export type ProofStep = { rule: string; detail: string };
export type ProofResult =
	| { status: "proved"; statement: Statement; steps: ProofStep[]; witness?: Record<string, Rational> }
	| { status: "refuted"; statement: Statement; steps: ProofStep[]; witness?: Record<string, Rational> }
	| { status: "unknown"; statement: Statement; reason: string };

function exprVars(e: Expr): Set<string> {
	const out = new Set<string>();
	if (e.kind === "var") out.add(e.name);
	else if (e.kind === "neg") for (const v of exprVars(e.value)) out.add(v);
	else if (e.kind === "add" || e.kind === "sub" || e.kind === "mul" || e.kind === "div") {
		for (const v of exprVars(e.left)) out.add(v);
		for (const v of exprVars(e.right)) out.add(v);
	}
	return out;
}

export function evaluateExpr(e: Expr, env: Record<string, Rational> = {}): Rational {
	switch (e.kind) {
		case "num":
			return e.value;
		case "var": {
			const value = env[e.name];
			if (!value) throw new Error(`unbound variable ${e.name}`);
			return value;
		}
		case "neg":
			return neg(evaluateExpr(e.value, env));
		case "add":
			return add(evaluateExpr(e.left, env), evaluateExpr(e.right, env));
		case "sub":
			return sub(evaluateExpr(e.left, env), evaluateExpr(e.right, env));
		case "mul":
			return mul(evaluateExpr(e.left, env), evaluateExpr(e.right, env));
		case "div":
			return div(evaluateExpr(e.left, env), evaluateExpr(e.right, env));
	}
}

function linearExpr(e: Expr): { a: Rational; b: Rational; variable: string | null } | null {
	switch (e.kind) {
		case "num":
			return { a: rat(0), b: e.value, variable: null };
		case "var":
			return { a: rat(1), b: rat(0), variable: e.name };
		case "neg": {
			const v = linearExpr(e.value);
			return v ? { a: neg(v.a), b: neg(v.b), variable: v.variable } : null;
		}
		case "add":
		case "sub": {
			const l = linearExpr(e.left);
			const r = linearExpr(e.right);
			if (!l || !r) return null;
			if (l.variable && r.variable && l.variable !== r.variable) return null;
			return {
				a: e.kind === "add" ? add(l.a, r.a) : sub(l.a, r.a),
				b: e.kind === "add" ? add(l.b, r.b) : sub(l.b, r.b),
				variable: l.variable ?? r.variable
			};
		}
		case "mul": {
			const l = linearExpr(e.left);
			const r = linearExpr(e.right);
			if (!l || !r) return null;
			if (l.variable && r.variable) return null;
			if (l.variable) return { a: mul(l.a, r.b), b: mul(l.b, r.b), variable: l.variable };
			if (r.variable) return { a: mul(r.a, l.b), b: mul(r.b, l.b), variable: r.variable };
			return { a: rat(0), b: mul(l.b, r.b), variable: null };
		}
		case "div": {
			const l = linearExpr(e.left);
			const r = linearExpr(e.right);
			if (!l || !r || r.variable || r.a.n !== 0n || r.b.n === 0n) return null;
			return { a: div(l.a, r.b), b: div(l.b, r.b), variable: l.variable };
		}
	}
}

function evalClosedStatement(statement: Statement, env: Record<string, Rational> = {}): ProofResult {
	if (statement.kind === "prop") return { status: "unknown", statement, reason: `proposition ${statement.name} not given` };
	if (statement.kind === "not") {
		const inner = evalClosedStatement(statement.statement, env);
		if (inner.status === "unknown") return inner;
		const value = inner.status === "proved";
		return {
			status: value ? "refuted" : "proved",
			statement,
			steps: [...inner.steps, { rule: "not-intro", detail: `${value ? "inner proved" : "inner refuted"} therefore not is ${!value}` }]
		};
	}
	if (statement.kind === "and" || statement.kind === "or" || statement.kind === "implies") {
		const l = evalClosedStatement(statement.left, env);
		const r = evalClosedStatement(statement.right, env);
		if (l.status === "unknown" || r.status === "unknown") return { status: "unknown", statement, reason: "sub-statement not decidable" };
		const lv = l.status === "proved";
		const rv = r.status === "proved";
		const truth = statement.kind === "and" ? lv && rv : statement.kind === "or" ? lv || rv : !lv || rv;
		return {
			status: truth ? "proved" : "refuted",
			statement,
			steps: [...l.steps, ...r.steps, { rule: `${statement.kind}-intro`, detail: `${lv} ${statement.kind} ${rv} = ${truth}` }]
		};
	}
	if (statement.kind === "truth") {
		return { status: statement.value ? "proved" : "refuted", statement, steps: [{ rule: "truth", detail: String(statement.value) }] };
	}
	const arith = statement as { kind: "eq" | "lt" | "lte"; left: Expr; right: Expr };
	const vars = new Set([...exprVars(arith.left), ...exprVars(arith.right)]);
	for (const name of vars) {
		if (!env[name]) return { status: "unknown", statement, reason: `variable ${name} not given` };
	}
	try {
		const left = evaluateExpr(arith.left, env);
		const right = evaluateExpr(arith.right, env);
		const comparison = cmpRat(left, right);
		const truth =
			arith.kind === "eq" ? comparison === 0 : arith.kind === "lt" ? comparison < 0 : comparison <= 0;
		const op = arith.kind === "eq" ? "=" : arith.kind === "lt" ? "<" : "<=";
		return {
			status: truth ? "proved" : "refuted",
			statement,
			steps: [
				{ rule: "evaluate-left", detail: `${ratToString(left)}` },
				{ rule: "evaluate-right", detail: `${ratToString(right)}` },
				{ rule: "compare", detail: `${ratToString(left)} ${op} ${ratToString(right)} is ${truth}` }
			]
		};
	} catch (err) {
		return { status: "unknown", statement, reason: err instanceof Error ? err.message : "evaluation failed" };
	}
}

function logicProps(statement: Statement): Set<string> {
	const out = new Set<string>();
	if (statement.kind === "prop") out.add(statement.name);
	else if (statement.kind === "not") for (const p of logicProps(statement.statement)) out.add(p);
	else if (statement.kind === "and" || statement.kind === "or" || statement.kind === "implies") {
		for (const p of logicProps(statement.left)) out.add(p);
		for (const p of logicProps(statement.right)) out.add(p);
	}
	return out;
}

function evalLogic(statement: Statement, values: Record<string, boolean> = {}): boolean {
	if (statement.kind === "truth") return statement.value;
	if (statement.kind === "prop") {
		if (!(statement.name in values)) throw new Error(`unbound proposition ${statement.name}`);
		return values[statement.name];
	}
	if (statement.kind === "not") return !evalLogic(statement.statement, values);
	if (statement.kind === "and") return evalLogic(statement.left, values) && evalLogic(statement.right, values);
	if (statement.kind === "or") return evalLogic(statement.left, values) || evalLogic(statement.right, values);
	if (statement.kind === "implies") return !evalLogic(statement.left, values) || evalLogic(statement.right, values);
	throw new Error(`not a propositional statement: ${statement.kind}`);
}

export function provePropositional(statement: Statement): ProofResult {
	const props = [...logicProps(statement)];
	if (props.length > 12) return { status: "unknown", statement, reason: "too many propositions for exact truth table" };
	const rows = 1 << props.length;
	let allTrue = true;
	let allFalse = true;
	let checked = 0;
	for (let mask = 0; mask < rows; mask++) {
		const values: Record<string, boolean> = {};
		props.forEach((p, i) => (values[p] = Boolean(mask & (1 << i))));
		let value: boolean;
		try {
			value = evalLogic(statement, values);
		} catch (err) {
			return { status: "unknown", statement, reason: err instanceof Error ? err.message : "logic evaluation failed" };
		}
		checked++;
		if (value) allFalse = false;
		else allTrue = false;
	}
	if (allTrue) {
		return {
			status: "proved",
			statement,
			steps: [{ rule: "truth-table", detail: `all ${checked} valuation(s) true over ${props.length} proposition(s)` }]
		};
	}
	if (allFalse) {
		return {
			status: "refuted",
			statement,
			steps: [{ rule: "truth-table", detail: `all ${checked} valuation(s) false over ${props.length} proposition(s)` }]
		};
	}
	return { status: "unknown", statement, reason: `contingent propositional statement (${checked} valuation(s) checked, not a tautology or contradiction)` };
}

export function proveStatement(statement: Statement, variableValues: Record<string, Rational> = {}): ProofResult {
	if (statement.kind !== "eq" && statement.kind !== "lt" && statement.kind !== "lte") {
		return provePropositional(statement);
	}
	if (statement.kind === "eq" || statement.kind === "lt" || statement.kind === "lte") {
		const vars = new Set([...exprVars(statement.left), ...exprVars(statement.right)]);
		if (vars.size === 0) return evalClosedStatement(statement, variableValues);
		const keys = [...vars];
		if (keys.every((k) => Boolean(variableValues[k]))) return evalClosedStatement(statement, variableValues);
		if (keys.length !== 1) return { status: "unknown", statement, reason: "multiple variables not supported" };
		const name = keys[0];
		const l = linearExpr(statement.left);
		const r = linearExpr(statement.right);
		if (!l || !r) return { status: "unknown", statement, reason: "non-linear expression" };
		if (l.variable && r.variable && l.variable !== r.variable) return { status: "unknown", statement, reason: "multiple variables" };
		if (statement.kind === "eq" && l.variable && !r.variable && l.a.n !== 0n) {
			const solution = div(sub(r.b, l.b), l.a);
			const check = proveStatement(statement, { [name]: solution });
			if (check.status === "unknown") return check;
			return {
				status: check.status,
				statement,
				steps: [{ rule: "solve-linear", detail: `${name} = ${ratToString(solution)}` }, ...check.steps]
			};
		}
		return evalClosedStatement(statement, variableValues);
	}
	return evalClosedStatement(statement);
}

export function solveLinearEquation(statement: Statement): { variable: string; value: Rational; proof: ProofResult } | null {
	if (statement.kind !== "eq") return null;
	const l = linearExpr(statement.left);
	const r = linearExpr(statement.right);
	if (!l || !r) return null;
	const vars = [l.variable, r.variable].filter((v): v is string => Boolean(v));
	const unique = [...new Set(vars)];
	if (unique.length !== 1) return null;
	const variable = unique[0];
	const a = sub(l.a, r.a);
	const b = sub(l.b, r.b);
	if (a.n === 0n) return null;
	const value = div(neg(b), a);
	const proof = proveStatement(statement, { [variable]: value });
	if (proof.status !== "proved") return null;
	return { variable, value, proof };
}

export type LinearInequalitySolution = {
	variable: string;
	relation: "<" | "<=" | ">" | ">=";
	value: Rational;
	proof: ProofResult;
};

export function solveLinearInequality(statement: Statement): LinearInequalitySolution | null {
	if (statement.kind !== "lt" && statement.kind !== "lte") return null;
	const l = linearExpr(statement.left);
	const r = linearExpr(statement.right);
	if (!l || !r) return null;
	const vars = [l.variable, r.variable].filter((v): v is string => Boolean(v));
	const unique = [...new Set(vars)];
	if (unique.length !== 1) return null;
	const variable = unique[0];
	const A = sub(l.a, r.a);
	const B = sub(l.b, r.b);
	if (A.n === 0n) return null;
	const boundary = div(neg(B), A);
	let relation: "<" | "<=" | ">" | ">=";
	if (A.n > 0n) relation = statement.kind === "lt" ? "<" : "<=";
	else relation = statement.kind === "lt" ? ">" : ">=";
	let witness: Rational;
	if (relation === "<") witness = sub(boundary, rat(1));
	else if (relation === "<=") witness = boundary;
	else if (relation === ">") witness = add(boundary, rat(1));
	else witness = boundary;
	const checked = proveStatement(statement, { [variable]: witness });
	if (checked.status !== "proved") return null;
	return {
		variable,
		relation,
		value: boundary,
		proof: {
			status: "proved",
			statement,
			steps: [
				{ rule: "solve-linear-inequality", detail: `${variable} ${relation} ${ratToString(boundary)} (witness ${ratToString(witness)})` },
				...checked.steps
			],
			witness: { [variable]: witness }
		}
	};
}

export function verifyProof(proof: ProofResult): boolean {
	if (proof.status === "unknown") return false;
	const witness = "witness" in proof ? proof.witness : undefined;
	return proveStatement(proof.statement, witness ?? {}).status === proof.status;
}
