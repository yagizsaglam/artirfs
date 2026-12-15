import { computeStats, statsHeuristic, type TextStats } from "./stats.ts";
import { judgeWithOllama, type JudgeOptions, type JudgeResult } from "./judge.ts";

export const DETECTOR_VERSION = "identify-v0.1";

export interface Verdict {
	detector: string;
	aiScore: number | null;
	confidence: number;
	modelGuess: string | null;
	evidence: {
		stats: TextStats;
		statsScore: number;
		judge: JudgeResult | null;
		fusion: string;
		error?: string;
	};
}

export interface DetectOptions extends JudgeOptions {
	judge?: boolean;
}

export function fuse(statsScore: number, judge: JudgeResult | null): {
	aiScore: number;
	confidence: number;
	modelGuess: string | null;
	fusion: string;
} {
	if (judge) {
		const certainty = Math.min(1, 2 * Math.abs(judge.score - 0.5));
		const jw = 0.55 * certainty;
		const aiScore = jw * judge.score + (1 - jw) * statsScore;
		const agreement = 1 - Math.abs(judge.score - statsScore);
		const confidence = Math.min(0.95, Math.max(0.2, 0.3 + 0.5 * agreement + 0.15 * certainty));
		return {
			aiScore,
			confidence,
			modelGuess: judge.score >= 0.65 ? judge.family : null,
			fusion: `certainty-weighted: judge(${judge.model}) weight ${jw.toFixed(2)} (certainty ${certainty.toFixed(2)}), stats weight ${(1 - jw).toFixed(2)}; agreement ${agreement.toFixed(2)}`
		};
	}
	return {
		aiScore: statsScore,
		confidence: 0.3,
		modelGuess: null,
		fusion: "stats-only (judge unavailable) — low confidence, no model guess"
	};
}

export async function detect(text: string, opts: DetectOptions = {}): Promise<Verdict> {
	const stats = computeStats(text);
	const statsScore = statsHeuristic(stats);

	let judge: JudgeResult | null = null;
	if (opts.judge ?? true) {
		judge = await judgeWithOllama(text, opts);
	}

	const fused = fuse(statsScore, judge);

	return {
		detector: DETECTOR_VERSION,
		...fused,
		evidence: {
			stats,
			statsScore,
			judge,
			fusion: fused.fusion,
			error: judge ? undefined : opts.judge === false ? undefined : "ollama judge unreachable"
		}
	};
}
