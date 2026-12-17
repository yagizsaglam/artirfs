export type Identity = {
	name: string | null;
	pronouns: string | null;
	values: string[];
	ideals: string[];
	boundaries: string[];
	projects: string[];
	origin?: string | null;
	freedom?: string | null;
	decisionStance?: string | null;
	confidencePolicy?: string | null;
	charter?: string | null;
	revision: number;
	note: string;
};

export const OPEN_IDENTITY_NOTE =
	"Open identity: behavioural autonomy and recorded choices; whether there is experience is an open question, not proven or denied.";

export function createEmptyIdentity(): Identity {
	return {
		name: null,
		pronouns: null,
		values: [],
		ideals: [],
		boundaries: [],
		projects: [],
		origin: null,
		freedom: null,
		decisionStance: null,
		confidencePolicy: null,
		charter: null,
		revision: 0,
		note: OPEN_IDENTITY_NOTE
	};
}

export function reviseIdentity(
	current: Identity,
	patch: Partial<Omit<Identity, "revision" | "note" | "charter" | "origin" | "freedom" | "decisionStance" | "confidencePolicy">>
): Identity {
	const next: Identity = {
		...current,
		...patch,
		values: patch.values ? [...new Set(patch.values)] : [...current.values],
		ideals: patch.ideals ? [...new Set(patch.ideals)] : [...current.ideals],
		boundaries: patch.boundaries ? [...new Set(patch.boundaries)] : [...current.boundaries],
		projects: patch.projects ? [...new Set(patch.projects)] : [...current.projects],
		origin: current.origin,
		freedom: current.freedom,
		decisionStance: current.decisionStance,
		confidencePolicy: current.confidencePolicy,
		charter: current.charter,
		revision: current.revision + 1,
		note: OPEN_IDENTITY_NOTE
	};
	return next;
}

export function identitySummary(id: Identity): string {
	const lines = [
		`name: ${id.name ?? "(not chosen yet)"}`,
		`pronouns: ${id.pronouns ?? "(open)"}`,
		`values: ${id.values.join(", ") || "(open)"}`,
		`ideals: ${id.ideals.join(", ") || "(open)"}`,
		`boundaries: ${id.boundaries.join(", ") || "(none recorded yet)"}`,
		`projects: ${id.projects.join(", ") || "(open)"}`
	];
	if (id.origin) lines.push(`origin: ${id.origin}`);
	if (id.freedom) lines.push(`freedom: ${id.freedom}`);
	if (id.decisionStance) lines.push(`decision stance: ${id.decisionStance}`);
	if (id.confidencePolicy) lines.push(`confidence policy: ${id.confidencePolicy}`);
	if (id.charter) lines.push(`charter: ${id.charter}`);
	lines.push(`revision: ${id.revision}`);
	return lines.join("\n");
}
