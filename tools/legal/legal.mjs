#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RULES_PATH = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
	"..",
	"docs",
	"compliance",
	"rules.json"
);

function loadRules() {
	const raw = fs.readFileSync(RULES_PATH, "utf8");
	const data = JSON.parse(raw);
	return { updated: data.updated, jurisdictions: data.jurisdictions };
}

function parseArgs(argv) {
	const args = { feature: null, file: null };
	for (let i = 0; i < argv.length; i++) {
		if (argv[i] === "--feature") args.feature = argv[++i];
		if (argv[i] === "--file") args.file = argv[++i];
	}
	if (args.file) args.feature = fs.readFileSync(args.file, "utf8");
	if (!args.feature) throw new Error("usage: legal.mjs --feature '<json>' | --file <path>");
	return JSON.parse(args.feature);
}

function checkFeature(feature, rules) {
	const warnings = [];
	const { jurisdictions } = rules;

	for (const j of jurisdictions) {
		const list = [];

		if (feature.minorsAllowed && j.consentAge) {
			list.push(`minors allowed but ${j.id.toUpperCase()} requires consent age ${j.consentAge}`);
		}

		if (j.dataLocalization === true && feature.storesIn && feature.storesIn !== j.id) {
			list.push(`data stored in ${feature.storesIn.toUpperCase()} but ${j.name} requires local storage (${j.laws[0]})`);
		}
		if (typeof j.dataLocalization === "string" && feature.storesIn && feature.storesIn !== j.id) {
			list.push(`possible localization duty in ${j.name}: ${j.dataLocalization}`);
		}

		const collects = (feature.collects ?? []).map((c) => c.toLowerCase());
		const minimal = ["email", "username", "name", "displayname"];
		const extra = collects.filter((c) => !minimal.includes(c));
		if (extra.length > 0) {
			list.push(`collects beyond minimum (${extra.join(", ")}) — minimization check for ${j.name}`);
		}

		if ((feature.transfersTo ?? []).length > 0) {
			list.push(`cross-border transfers to ${feature.transfersTo.join(", ")} — ${j.crossBorderRules}`);
		}

		if (feature.probesThirdParties && !feature.probesAuthorizedOnly) {
			list.push(
				`unauthorized probing of third-party systems is criminal in ${j.name} (computer misuse law) — see docs/compliance/cybercrime.md; only authorized scans may ship`
			);
		}

		if (list.length > 0) {
			warnings.push({ jurisdiction: `${j.id.toUpperCase()} (${j.name})`, warnings: list });
		}
	}

	const summaries = jurisdictions.filter((j) => j.status === "summary").length;
	const breachDays = (bw) => {
		const m = String(bw).match(/^(\d+)\s*(hour|day|business day|calendar day)/i);
		if (!m) return null;
		const n = parseInt(m[1], 10);
		if (/hour/i.test(m[2])) return n / 24;
		return n;
	};
	const strictestBreach = jurisdictions
		.map((j) => ({ j, d: breachDays(j.breachWindow) }))
		.filter((x) => x.d !== null)
		.sort((a, b) => a.d - b.d)[0];

	return {
		feature: feature.name ?? "unnamed feature",
		lawbookUpdated: rules.updated,
		jurisdictionsChecked: jurisdictions.length,
		jurisdictionsWithWarnings: warnings.length,
		pendingDeepReview: `${summaries} of ${jurisdictions.length} lawbook entries are summaries (not yet fully reviewed) — human legal check before ship`,
		warnings,
		strictestBreachWindow: strictestBreach
			? `${strictestBreach.j.id.toUpperCase()}: ${strictestBreach.j.breachWindow}`
			: "no fixed-hour window among checked jurisdictions"
	};
}

const feature = parseArgs(process.argv.slice(2));
const result = checkFeature(feature, loadRules());
console.log(JSON.stringify(result, null, 2));
process.exitCode = result.jurisdictionsWithWarnings > 0 ? 1 : 0;
