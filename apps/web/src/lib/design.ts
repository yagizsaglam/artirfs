import { z } from "zod";

export const PUBLIC_HOME_ID = "public-home";

export const PUBLIC_HOME_V1 = {
	id: PUBLIC_HOME_ID,
	version: 1,
	updatedBy: "artirfs",
	reason: "public home v1 — fixed for logged-out visitors until artirfs chooses to change it",
	spec: {
		name: "artirfs-home",
		version: 1,
		locked: true,
		features: {
			collage: true,
			flyAndShake: true,
			expandingTalkBar: true,
			legalCorner: true,
			clickPhotosToCorners: true,
			noSignInButton: true,
			noPhotosButton: true,
			noAskCreatorButton: true
		}
	}
} as const;

const tokenKeySchema = z.string().min(2).max(64).regex(/^--[a-zA-Z0-9-]+$/);
const tokenValueSchema = z
	.string()
	.min(1)
	.max(300)
	.refine((value) => !/[;{}<>]/.test(value) && !/\/\*|\*\//.test(value), "invalid token value");
const copyKeySchema = z.string().min(1).max(240);
const copyValueSchema = z.string().max(500);

export const userDesignSchema = z.object({
	version: z.number().int().min(1).max(100).default(1),
	theme: z.enum(["default", "dark", "custom"]).default("default"),
	tokens: z.record(tokenKeySchema, tokenValueSchema).default({}).refine((value) => Object.keys(value).length <= 120, "too many design tokens"),
	customCss: z.string().max(60000).default(""),
	hidden: z
		.array(z.enum(["nav", "ask-creator", "recommended", "legal", "mark", "talk", "room-hint"]))
		.max(12)
		.default([]),
	copy: z.record(copyKeySchema, copyValueSchema).default({}).refine((value) => Object.keys(value).length <= 120, "too many copy overrides")
});

export type UserDesign = z.infer<typeof userDesignSchema>;

export function defaultUserDesign(): UserDesign {
	return { version: 1, theme: "default", tokens: {}, customCss: "", hidden: [], copy: {} };
}

export function normalizeUserDesign(input: unknown): UserDesign {
	const parsed = userDesignSchema.safeParse(input);
	return parsed.success ? parsed.data : defaultUserDesign();
}

export function isValidUserDesign(input: unknown): input is UserDesign {
	return userDesignSchema.safeParse(input).success;
}

export { userDesignSchema as designSchema };

export const DARK_TOKENS: Record<string, string> = {
	"--paper": "#0c0e13",
	"--ink": "#f2f4f8",
	"--drawing-invert": "1"
};

export const LIGHT_TOKENS: Record<string, string> = {
	"--paper": "#f1f1ef",
	"--ink": "#111111",
	"--drawing-invert": "0"
};

export const DARK_THEME_CSS = `
html, body {
  background: #0c0e13 !important;
  color: #f2f4f8 !important;
}
body :where(h1, h2, h3, h4, h5, h6, p, span, strong, em, label, li, a, small, button, summary) {
  color: inherit;
}
body :where(input, textarea, select) {
  background: #141821 !important;
  color: #f2f4f8 !important;
  border-color: #2b3242 !important;
}
body :where(input, textarea)::placeholder {
  color: #7f8a9e !important;
}
body :where(button) {
  background-color: #1b2130;
  color: #f2f4f8;
  border-color: #333d52;
}
body :where(a) {
  color: #9cc4ff;
}
body :where(nav) {
  background: #0e1118 !important;
  border-color: #232a37 !important;
}
body :where(nav a) {
  color: #e8eef8 !important;
}
body :where(dialog, .box, .settings, .data-card, .memory-card, .rec-card, .rec-chip, .ask-panel, .ask-tab, .legal-link, .room-item) {
  background: #121722 !important;
  color: #f2f4f8 !important;
  border-color: #2b3242 !important;
}
body :where(.talk) {
  background: #f2f4f8 !important;
  color: #0c0e13 !important;
}
body :where(.talk input) {
  color: #0c0e13 !important;
}
body :where(.talk input::placeholder) {
  color: #0c0e13 !important;
  opacity: 0.68 !important;
}
body :where(.room) {
  background: radial-gradient(ellipse at 50% 42%, #151b27 0%, #0c1017 55%, #05070a 100%) !important;
  color: #f2f4f8 !important;
}
body :where(.room-head span, .room-item p, .room-kind, .room-use, .site-links, .site-links a, .legal-link) {
  color: #a9b4c7 !important;
}
body :where(.it img) {
  filter: brightness(0.9) contrast(1.05);
}
`.trim();

export function lightUserDesign(base = defaultUserDesign()): UserDesign {
	return {
		...base,
		theme: "default",
		tokens: { ...base.tokens, ...LIGHT_TOKENS },
		hidden: [...base.hidden],
		copy: { ...base.copy }
	};
}

export function darkUserDesign(base = defaultUserDesign()): UserDesign {
	return {
		...base,
		theme: "dark",
		tokens: { ...base.tokens },
		hidden: [...base.hidden],
		copy: { ...base.copy }
	};
}

export function inferLocalDesignInstruction(text: string, current: UserDesign): UserDesign | null {
	const lower = text.trim().toLowerCase();
	if (!lower) return null;
	if (/\b(reset|default design|original artirfs|undo everything|back to normal)\b/.test(lower)) {
		return defaultUserDesign();
	}
	const next: UserDesign = {
		version: 1,
		theme: current.theme,
		tokens: { ...current.tokens },
		customCss: current.customCss,
		hidden: [...current.hidden],
		copy: { ...current.copy }
	};
	let changed = false;
	if (/\b(light mode|light theme|make it light|paper mode)\b/.test(lower)) {
		next.theme = "default";
		Object.assign(next.tokens, LIGHT_TOKENS);
		changed = true;
	} else if (/\b(dark mode|dark theme|night mode|black theme|make (it|everything) dark|darken)\b/.test(lower)) {
		next.theme = "dark";
		changed = true;
	}
	const hideMatch = lower.match(/\b(hide|remove)\s+(the\s+)?(nav|navigation|ask the creator|ask creator|recommended|legal|wordmark|logo|talk bar|room hint)\b/);
	if (hideMatch) {
		const map: Record<string, UserDesign["hidden"][number]> = {
			nav: "nav",
			navigation: "nav",
			"ask the creator": "ask-creator",
			"ask creator": "ask-creator",
			recommended: "recommended",
			legal: "legal",
			wordmark: "mark",
			logo: "mark",
			"talk bar": "talk",
			"room hint": "room-hint"
		};
		const id = map[hideMatch[3] ?? ""];
		if (id && !next.hidden.includes(id)) {
			next.hidden.push(id);
			changed = true;
		}
	}
	const showMatch = lower.match(/\b(show|bring back|restore)\s+(the\s+)?(nav|navigation|ask the creator|ask creator|recommended|legal|wordmark|logo|talk bar|room hint)\b/);
	if (showMatch) {
		const map: Record<string, UserDesign["hidden"][number]> = {
			nav: "nav",
			navigation: "nav",
			"ask the creator": "ask-creator",
			"ask creator": "ask-creator",
			recommended: "recommended",
			legal: "legal",
			wordmark: "mark",
			logo: "mark",
			"talk bar": "talk",
			"room hint": "room-hint"
		};
		const id = map[showMatch[3] ?? ""];
		if (id) {
			next.hidden = next.hidden.filter((item) => item !== id);
			changed = true;
		}
	}
	return changed ? next : null;
}

function sanitizeStyleText(css: string): string {
	return css.replace(/<\//g, "<\\/");
}

export function generateDesignCss(design: UserDesign | null | undefined): string {
	if (!design) return "";
	const parts: string[] = [];
	const tokens: Record<string, string> = { ...(design.theme === "dark" ? DARK_TOKENS : {}), ...design.tokens };
	const tokenLines = Object.entries(tokens)
		.filter(([key, value]) => /^--[a-zA-Z0-9-]+$/.test(key) && /^[^;{}<>]+$/.test(value))
		.map(([key, value]) => `${key}: ${value};`);
	if (tokenLines.length) parts.push(`:root:root {\n  ${tokenLines.join("\n  ")}\n}`);
	if (design.theme === "dark") parts.push(DARK_THEME_CSS);
	if (design.hidden.length) {
		parts.push(design.hidden.map((id) => `[data-artirfs-id="${id}"] { display: none !important; }`).join("\n"));
	}
	if (design.customCss.trim()) parts.push(design.customCss.trim());
	return sanitizeStyleText(parts.join("\n\n"));
}

export const DESIGN_MODEL_PROMPT = [
	"You are artirfs's personal web-design interpreter. You change ONLY the visual and interaction design of one logged-in person's artirfs account.",
	"The logged-out public homepage is fixed and never changes. Never try to edit servers, accounts, security, auth, data, or other people. Output only client-side visual design: theme, CSS tokens, safe CSS, hidden supported UI ids, and exact copy string overrides.",
	"The user can describe ANY look or feel: colors, dark mode, typography, background, layout, shapes, borders, shadows, motion, spacing, backgrounds, visibility, wording, page style. Be bold and satisfy the full request; do not limit imagination. CSS may use any standard CSS features and selectors, pseudo-elements, gradients, transforms, animations, grid, flex, and local/external CSS properties. Never output JavaScript, HTML, <script>, or closing style tags.",
	"Return ONLY a valid JSON object with this exact shape:",
	'{"version":1,"theme":"default"|"dark"|"custom","tokens":{"--css-variable":"safe value"},"customCss":"CSS string","hidden":["nav"|"ask-creator"|"recommended"|"legal"|"mark"|"talk"|"room-hint"],"copy":{"exact existing text":"replacement text"}}',
	"Start from the supplied current design and preserve everything the user did not ask to change. Put durable CSS rules in customCss. Use tokens for simple color/font/radius overrides such as --paper, --ink. Supported hidden ids only: nav, ask-creator, recommended, legal, mark, talk, room-hint. If the user says dark mode, use theme dark. Use theme custom when you provide customCss. No markdown fences, no commentary.",
	"Useful hooks in the app: body, .artirfs-shell, .artirfs-shell [class], .talk, .legal-link, .room, .room-item, .room-head, .rec-card, .ask-panel, .settings, dialog, nav, main, #stage, #mark. Custom CSS applies only to this person's logged-in view, across all artirfs pages."
].join("\n");

export function parseDesignResponse(raw: string, current: UserDesign): UserDesign | null {
	let text = raw.trim();
	const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
	if (fence) text = fence[1].trim();
	const start = text.indexOf("{");
	const end = text.lastIndexOf("}");
	if (start === -1 || end <= start) return null;
	try {
		const parsed = JSON.parse(text.slice(start, end + 1));
		if (!parsed || typeof parsed !== "object") return null;
		parsed.version = 1;
		if (!("hidden" in parsed)) parsed.hidden = current.hidden;
		if (!("copy" in parsed)) parsed.copy = current.copy;
		if (!("tokens" in parsed)) parsed.tokens = current.tokens;
		if (!("customCss" in parsed)) parsed.customCss = current.customCss;
		if (!("theme" in parsed)) parsed.theme = current.theme;
		const result = userDesignSchema.safeParse(parsed);
		return result.success ? result.data : null;
	} catch {
		return null;
	}
}
