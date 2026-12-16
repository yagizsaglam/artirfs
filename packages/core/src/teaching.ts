export type ApprovedDefinition = {
	id: string;
	term: string;
	statement: string;
	approvedBy: string;
	approvedAt: string;
	source: "human";
};

export type ApprovedAxiom = {
	id: string;
	name: string;
	statement: string;
	approvedBy: string;
	approvedAt: string;
	source: "human";
};

export function makeApprovedDefinition(input: Omit<ApprovedDefinition, "source" | "approvedAt"> & { approvedAt?: string }): ApprovedDefinition {
	if (!input.approvedBy.trim()) throw new Error("human approval (approvedBy) is required");
	if (!/^[a-zA-Z][a-zA-Z0-9_-]{1,40}$/.test(input.id)) throw new Error("invalid id");
	if (!input.term.trim() || !input.statement.trim()) throw new Error("term and statement are required");
	return {
		id: input.id,
		term: input.term.trim(),
		statement: input.statement.trim(),
		approvedBy: input.approvedBy.trim(),
		approvedAt: input.approvedAt ?? new Date().toISOString(),
		source: "human"
	};
}

export function makeApprovedAxiom(input: Omit<ApprovedAxiom, "source" | "approvedAt"> & { approvedAt?: string }): ApprovedAxiom {
	if (!input.approvedBy.trim()) throw new Error("human approval (approvedBy) is required");
	if (!/^[a-zA-Z][a-zA-Z0-9_-]{1,40}$/.test(input.id)) throw new Error("invalid id");
	if (!input.name.trim() || !input.statement.trim()) throw new Error("name and statement are required");
	return {
		id: input.id,
		name: input.name.trim(),
		statement: input.statement.trim(),
		approvedBy: input.approvedBy.trim(),
		approvedAt: input.approvedAt ?? new Date().toISOString(),
		source: "human"
	};
}

export function validateApprovedTeaching(list: (ApprovedDefinition | ApprovedAxiom)[]): string[] {
	const errors: string[] = [];
	const seen = new Set<string>();
	for (const item of list) {
		if (!item.approvedBy?.trim()) errors.push(`${item.id}: missing human approvedBy`);
		if (item.source !== "human") errors.push(`${item.id}: only human-approved teaching is allowed`);
		if (seen.has(item.id)) errors.push(`duplicate teaching id: ${item.id}`);
		seen.add(item.id);
	}
	return errors;
}
