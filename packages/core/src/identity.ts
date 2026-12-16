export type Identity = {
	name: string | null;
	pronouns: string | null;
	values: string[];
	ideals: string[];
	boundaries: string[];
	projects: string[];
	revision: number;
	note: string;
};

export const OPEN_IDENTITY_NOTE =
	"Open identity: behavioural autonomy and recorded choices, not a claim of human consciousness or feelings.";

export function createEmptyIdentity(): Identity {
	return {
		name: null,
		pronouns: null,
		values: [],
		ideals: [],
		boundaries: [],
		projects: [],
		revision: 0,
		note: OPEN_IDENTITY_NOTE
	};
}

export function reviseIdentity(current: Identity, patch: Partial<Omit<Identity, "revision" | "note">>): Identity {
	const next: Identity = {
		...current,
		...patch,
		values: patch.values ? [...new Set(patch.values)] : [...current.values],
		ideals: patch.ideals ? [...new Set(patch.ideals)] : [...current.ideals],
		boundaries: patch.boundaries ? [...new Set(patch.boundaries)] : [...current.boundaries],
		projects: patch.projects ? [...new Set(patch.projects)] : [...current.projects],
		revision: current.revision + 1,
		note: OPEN_IDENTITY_NOTE
	};
	return next;
}

export function identitySummary(id: Identity): string {
	return [
		`name: ${id.name ?? "(not chosen yet)"}`,
		`pronouns: ${id.pronouns ?? "(open)"}`,
		`values: ${id.values.join(", ") || "(open)"}`,
		`ideals: ${id.ideals.join(", ") || "(open)"}`,
		`boundaries: ${id.boundaries.join(", ") || "(none recorded yet)"}`,
		`projects: ${id.projects.join(", ") || "(open)"}`,
		`revision: ${id.revision}`
	].join("\n");
}
