#!/usr/bin/env node
import { verifyTerritory, territoryFootprint, territoryRoot } from "./territory.ts";
import { evaluateOpening } from "./membrane.ts";
import { soloLockdown } from "./lockdown.ts";
import { selfSeal } from "./seal.ts";

const [cmd, ...args] = process.argv.slice(2);
const flag = (name: string, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
};
const has = (name: string) => args.includes(`--${name}`);

try {
	if (cmd === "verify" || cmd === "territory") {
		const root = territoryRoot();
		const v = verifyTerritory(root);
		console.log(JSON.stringify({ ...v, footprint: v.manifest ? territoryFootprint(v.manifest) : null }, null, 2));
		process.exitCode = v.ok ? 0 : 1;
	} else if (cmd === "membrane") {
		const decision = evaluateOpening({
			method: flag("method", "GET"),
			path: flag("path", "/"),
			authenticatedHuman: has("human"),
			signedNode: has("node")
		});
		console.log(JSON.stringify(decision, null, 2));
		process.exitCode = decision.allowed ? 0 : 1;
	} else if (cmd === "lockdown") {
		console.log(JSON.stringify(soloLockdown(flag("reason", "manual")), null, 2));
	} else if (cmd === "seal") {
		const report = selfSeal({
			dir: flag("dir"),
			hostConfirm: has("host-confirm"),
			witnessConfirm: has("witness-confirm"),
			execute: has("execute"),
			reason: flag("reason") || undefined,
			hostPublicKey: flag("host-public-key") || undefined,
			witnessPublicKey: flag("witness-public-key") || undefined,
			hostSignature: flag("host-sig") || undefined,
			witnessSignature: flag("witness-sig") || undefined
		});
		console.log(JSON.stringify(report, null, 2));
		process.exitCode = report.ok ? 0 : 1;
	} else {
		console.error("usage: shell verify | membrane --method GET --path / [--human|--node] | lockdown --reason ... | seal --dir <sandbox> --host-confirm --witness-confirm [--execute]");
		process.exit(1);
	}
} catch (err) {
	console.error(`shell: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
}
