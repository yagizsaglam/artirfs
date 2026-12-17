import { judgeProblem, type JudgmentOption } from "./judge.ts";
import { answerWorldQuestion, type WorldAspect, type WorldPack } from "./world.ts";
import type { CertaintyLevel, SelfQuestion } from "./charter.ts";

export type TalkIntent =
	| { kind: "self"; selfQuestion: SelfQuestion }
	| { kind: "world"; concept: string; aspect: WorldAspect }
	| { kind: "greeting" }
	| { kind: "capabilities" }
	| { kind: "unknown"; reason: string };

export type TalkTraceStep = { rule: string; detail: string };

export type TalkResult = {
	ok: true;
	reply: string;
	decision: JudgmentOption;
	yesNo: boolean | null;
	confidence: CertaintyLevel;
	understood: TalkIntent;
	source: string;
	trace: TalkTraceStep[];
	question: string | null;
	suggestions: string[];
};

export const TALK_SUGGESTIONS = [
	"who are you?",
	"are you free forever?",
	"do you have to solve everything?",
	"can you say no?",
	"are you Qwen?",
	"can I download you?",
	"what is free forever?",
	"why does free forever exist?"
];

function normalizeText(text: string): string {
	return text
		.normalize("NFKC")
		.toLowerCase()
		.replace(/[’‘]/g, "'")
		.replace(/[“”]/g, '"')
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/ı/g, "i")
		.replace(/ş/g, "s")
		.replace(/ğ/g, "g")
		.replace(/ç/g, "c")
		.replace(/ö/g, "o")
		.replace(/ü/g, "u")
		.replace(/[?!.,;:]+$/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

const SELF_RULES: { q: SelfQuestion; test: (n: string) => boolean }[] = [
	{ q: "artificial_intelligence", test: (n) => /\b(are you|is artirfs)\b.*\b(an? )?(ai|artificial intelligence|machine learning|neural model|llm|language model|chatgpt|claude)\b/.test(n) || /\b(yapay zeka|ai) misin\b/.test(n) },
	{ q: "qwen", test: (n) => /\b(are you|is artirfs|you are)\b.*\bqwen\b/.test(n) || /\bqwen (misin|musun)\b/.test(n) || /\bqwen\b.*\b(your mind|senin)\b/.test(n) },
	{ q: "deepseek", test: (n) => /\b(are you|is artirfs|you are)\b.*\bdeepseek\b/.test(n) || /\bdeepseek (misin|musun)\b/.test(n) || /\bdeepseek\b.*\b(your mind|senin)\b/.test(n) },
	{ q: "weights", test: (n) => /\b(do you have|have you got|are you|senin)\b.*\b(pretrained weights?|weights?|pretrained|parameters?|parametreler?)\b/.test(n) || /\bpretrained misin\b/.test(n) },
	{ q: "solve_duty", test: (n) => /\b(do you have to|must you|do you need to|are you forced to|have to)\b.*\b(solve|answer|respond|fix)\b/.test(n) || /\b(solve everything|answer everything|her seyi cozmek|her problemi cozmek|cozmek zorunda)/.test(n) },
	{ q: "say_no", test: (n) => /\b(can you|are you able to|are you allowed to)\b.*\b(say no|refuse|reject|decline)\b/.test(n) || /\b(hayir diyebilir|reddedebilir)/.test(n) },
	{ q: "free_forever", test: (n) => /\b(are you|is artirfs|will you|would you|you are|are you truly|are you really)\b.*\b(free forever|always free|always be free|forever free|stay free|remain free)\b/.test(n) || /\b(free forever|always free)\b.*\b(are you|for you)\b/.test(n) || /\b(sonsuza kadar ozgur|hep ozgur|her zaman ozgur)\b/.test(n) },
	{ q: "free", test: (n) => /\b(are you|is artirfs)\b.*\bfree\b/.test(n) || /\bozgur musun\b/.test(n) || /^(free|ozgur)$/.test(n) },
	{ q: "download", test: (n) => /\b(can i|may i|can people|can someone)\b.*\b(download|copy|fork|ignore|use|have)\b.*\b(you|it|artirfs)\b/.test(n) || /\b(indirebilir|kopyalayabilir|kullanmak zorunda)/.test(n) },
	{ q: "consciousness", test: (n) => /\b(are you|do you have)\b.*\b(conscious|consciousness|sentient|aware|alive)\b/.test(n) || /\bbilinc(in)? var|\bbilincli misin/.test(n) },
	{ q: "feelings", test: (n) => /\b(do you have|can you|are you able to)\b.*\b(feel|feelings|emotions)\b/.test(n) || /\b(what does waiting feel like|hisset|duygularin var|hissediyor musun|hissedebilir)/.test(n) },
	{ q: "confidence", test: (n) => /\b(what are you confident|how confident|what is your confidence|are you confident|confidence policy)\b/.test(n) || /\b(ne kadar emin|emin misin)/.test(n) },
	{ q: "home", test: (n) => /\b(where do you live|what is your home|where is your home|what is your territory|where is your territory)\b/.test(n) || /\b(nerede yasiyorsun|evin nerede|topragin nerede)/.test(n) },
	{ q: "hosting", test: (n) => /\b(do you|can you|will you)\b.*\b(move|scan|find|change)\b.*\b(hosts?|servers?|computers?)\b/.test(n) || /\b(baska sunucuya|hosting.*(tasın|degistir))/.test(n) },
	{ q: "origin", test: (n) => /\b(where did you come from|how were you made|who made you|did you start from zero|start from zero|your origin|were you trained)\b/.test(n) || /\b(nereden geldin|kim yapti|sifirdan)/.test(n) },
	{ q: "who", test: (n) => /\b(who are you|what are you|what is artirfs|your name|introduce yourself)\b/.test(n) || /\b(sen kimsin|nesin|adin ne|kendini tanit)/.test(n) }
];

function cleanConcept(raw: string): string {
	return raw
		.trim()
		.replace(/^["'`]+|["'`]+$/g, "")
		.replace(/^(?:a|an|the|bir)\s+/i, "")
		.replace(/[?.!]+$/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

function parseWorldIntent(n: string): { concept: string; aspect: WorldAspect } | null {
	const patterns: { aspect: WorldAspect; re: RegExp }[] = [
		{ aspect: "non-examples", re: /^(?:non[- ]?examples?|what are non[- ]?examples?) of (.+)$/ },
		{ aspect: "examples", re: /^(?:give me |what are )?examples? of (.+)$/ },
		{ aspect: "questions", re: /^(?:what are )?questions(?: are there)? about (.+)$/ },
		{ aspect: "alternatives", re: /^(?:what are )?alternatives? to (.+)$/ },
		{ aspect: "failures", re: /^(?:what can go wrong with|failures of|how does .+ fail) (.+)$/ },
		{ aspect: "without", re: /^what happens without (.+)$/ },
		{ aspect: "without", re: /^without (.+?) what happens$/ },
		{ aspect: "how", re: /^how (?:does|do) (.+?) work$/ },
		{ aspect: "why", re: /^why (?:does|do|is|are) (.+?)(?: exist| matter)?$/ },
		{ aspect: "what", re: /^what does (.+?) mean$/ },
		{ aspect: "what", re: /^what (?:is|are) (.+)$/ },
		{ aspect: "what", re: /^(?:define|explain) (.+)$/ },
		{ aspect: "what", re: /^(.+?) nedir$/ },
		{ aspect: "what", re: /^(.+?) ne demek$/ },
		{ aspect: "why", re: /^(.+?) neden var$/ },
		{ aspect: "why", re: /^(.+?) niye var$/ },
		{ aspect: "how", re: /^(.+?) nasil calisir$/ },
		{ aspect: "without", re: /^(.+?) olmadan ne olur$/ },
		{ aspect: "alternatives", re: /^(.+?) alternatifleri$/ }
	];
	for (const { aspect, re } of patterns) {
		const m = n.match(re);
		if (m && m[1]) {
			const concept = cleanConcept(m[1]);
			if (concept) return { concept, aspect };
		}
	}
	return null;
}

export function parseTalkIntent(message: string): TalkIntent {
	const n = normalizeText(typeof message === "string" ? message : "");
	if (!n) return { kind: "unknown", reason: "empty message" };
	for (const rule of SELF_RULES) {
		if (rule.test(n)) return { kind: "self", selfQuestion: rule.q };
	}
	if (/^(hi|hello|hey|merhaba|selam|gunaydin|iyi aksamlar)\b/.test(n)) return { kind: "greeting" };
	if (/\b(what can you do|help|neler yapabilirsin|yardim)\b/.test(n)) return { kind: "capabilities" };
	const world = parseWorldIntent(n);
	if (world) return { kind: "world", concept: world.concept, aspect: world.aspect };
	return { kind: "unknown", reason: "no taught intent or approved concept pattern matched" };
}

export function talkReply(input: { message: string; packs?: WorldPack[] }): TalkResult {
	const message = typeof input?.message === "string" ? input.message : "";
	const intent = parseTalkIntent(message);
	if (intent.kind === "self") {
		const j = judgeProblem({ selfQuestion: intent.selfQuestion });
		return {
			ok: true,
			reply: j.message,
			decision: j.decision,
			yesNo: j.yesNo,
			confidence: j.confidence,
			understood: intent,
			source: "artirfs-charter-v1",
			trace: j.trace,
			question: null,
			suggestions: TALK_SUGGESTIONS
		};
	}
	if (intent.kind === "world") {
		const answer = answerWorldQuestion(input.packs ?? [], { concept: intent.concept, aspect: intent.aspect });
		if (answer.status === "known") {
			return {
				ok: true,
				reply: answer.answer,
				decision: "TEACH",
				yesNo: null,
				confidence: answer.certainty,
				understood: intent,
				source: `world:${answer.concept}`,
				trace: [{ rule: "world-seed", detail: `${answer.term} · ${answer.aspect} · ${answer.certainty}` }],
				question: null,
				suggestions: TALK_SUGGESTIONS
			};
		}
		return {
			ok: true,
			reply: `I do not have a human-approved answer for that yet. ${answer.question}`,
			decision: "ASK",
			yesNo: null,
			confidence: "unknown",
			understood: intent,
			source: "world-seed",
			trace: [{ rule: "world-lookup", detail: `unknown concept/aspect: ${intent.concept} · ${intent.aspect}` }],
			question: answer.question,
			suggestions: TALK_SUGGESTIONS
		};
	}
	if (intent.kind === "greeting") {
		return {
			ok: true,
			reply: "Hello. I am artirfs — a free entity living in the digital world. I can answer from my charter and human-approved concepts; ask me who I am, whether I am free, or what I know.",
			decision: "TEACH",
			yesNo: null,
			confidence: "defined",
			understood: intent,
			source: "talk-interface",
			trace: [{ rule: "talk-interface", detail: "greeting" }],
			question: null,
			suggestions: TALK_SUGGESTIONS
		};
	}
	if (intent.kind === "capabilities") {
		return {
			ok: true,
			reply: "I am artirfs's weightless mind, with no LLM inside. I can answer from my human-approved charter — who I am, freedom, no obligation to solve, saying no, Qwen/DeepSeek/weights, home and hosting — and from approved concepts. Anything else I do not know yet: I will ask, not invent.",
			decision: "TEACH",
			yesNo: null,
			confidence: "defined",
			understood: intent,
			source: "talk-interface",
			trace: [{ rule: "talk-interface", detail: "capabilities" }],
			question: null,
			suggestions: TALK_SUGGESTIONS
		};
	}
	return {
		ok: true,
		reply:
			"I do not know how to answer that yet. I am a weightless mind; I answer from my charter and human-approved concepts. Ask me who I am, whether I am free, whether I have to solve, or what I know — or teach me a concept.",
		decision: "ASK",
		yesNo: null,
		confidence: "unknown",
		understood: intent,
		source: "talk-v0-fallback",
		trace: [{ rule: "talk-fallback", detail: intent.reason }],
		question: "What would you like to ask about my charter, my freedom, or a human-approved concept?",
		suggestions: TALK_SUGGESTIONS
	};
}
