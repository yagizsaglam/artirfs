#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const CHROME = process.env.CHROME_BIN ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const args = process.argv.slice(2);
const flag = (name, fallback = "") => {
	const hit = args.find((a) => a.startsWith(`--${name}=`));
	if (hit) return hit.slice(name.length + 3);
	const idx = args.indexOf(`--${name}`);
	return idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : fallback;
};
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !["--page", "--viewport", "--base"].includes(args[i - 1])));
const BASE = flag("base", process.env.ARTIRFS_BASE_URL ?? "https://artirfs.com");
const OUT = path.resolve(positional[0] ?? flag("out", "pages"));
const ONLY_PAGE = flag("page");
const ONLY_VIEWPORT = flag("viewport");
const ALL_PAGES = [
	["home", "/"],
	["chat", "/chat"],
	["paper", "/paper"],
	["calculator", "/calculator"],
	["docs", "/docs"],
	["download", "/download"],
	["auth", "/auth"],
	["circle", "/circle"],
	["artifacts", "/artifacts"],
	["vault", "/vault"]
];
const ALL_VIEWPORTS = [
	{ name: "desktop", width: 1440, height: 1000, mobile: false, scale: 1 },
	{ name: "mobile", width: 390, height: 844, mobile: true, scale: 2 }
];
const PAGES = ONLY_PAGE ? ALL_PAGES.filter(([name]) => name === ONLY_PAGE) : ALL_PAGES;
const VIEWPORTS = ONLY_VIEWPORT ? ALL_VIEWPORTS.filter((v) => v.name === ONLY_VIEWPORT) : ALL_VIEWPORTS;
if (!PAGES.length || !VIEWPORTS.length) {
	console.error(`capture: unknown page/viewport (${ONLY_PAGE}/${ONLY_VIEWPORT})`);
	process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9344 + Math.floor(Math.random() * 400);
const profile = fs.mkdtempSync("/tmp/artirfs-board-chrome-");
const chrome = spawn(CHROME, [
	"--headless=new",
	"--disable-gpu",
	"--no-sandbox",
	`--remote-debugging-port=${port}`,
	`--user-data-dir=${profile}`,
	"about:blank"
], { stdio: "ignore" });

async function getTarget() {
	for (let i = 0; i < 80; i++) {
		try {
			const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
			const page = list.find((t) => t.type === "page");
			if (page) return page;
		} catch {}
		await sleep(200);
	}
	throw new Error("chrome did not start");
}

const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
	ws.onopen = resolve;
	ws.onerror = reject;
});
let id = 0;
const pending = new Map();
const events = [];
ws.onmessage = (ev) => {
	const msg = JSON.parse(ev.data);
	if (msg.id && pending.has(msg.id)) {
		pending.get(msg.id)(msg);
		pending.delete(msg.id);
	} else if (msg.method) events.push(msg);
};
const send = (method, params = {}) =>
	new Promise((resolve) => {
		const n = ++id;
		pending.set(n, resolve);
		ws.send(JSON.stringify({ id: n, method, params }));
	});

await send("Page.enable");
await send("Runtime.enable");
fs.mkdirSync(OUT, { recursive: true });

try {
	for (const vp of VIEWPORTS) {
		await send("Emulation.setDeviceMetricsOverride", {
			width: vp.width,
			height: vp.height,
			deviceScaleFactor: vp.scale,
			mobile: vp.mobile
		});
		for (const [name, route] of PAGES) {
			const before = events.length;
			await send("Page.navigate", { url: `${BASE}${route}` });
			for (let i = 0; i < 80; i++) {
				await sleep(100);
				if (events.slice(before).some((e) => e.method === "Page.loadEventFired")) break;
			}
			await sleep(name === "home" ? 3000 : 1500);
			const metricsRes = await send("Page.getLayoutMetrics", {});
			const content = metricsRes.result?.cssContentSize ?? metricsRes.result?.contentSize ?? { width: vp.width, height: vp.height };
			const height = Math.max(vp.height, Math.min(Math.ceil(content.height), 9000));
			const shot = await send("Page.captureScreenshot", {
				format: "png",
				captureBeyondViewport: true,
				clip: { x: 0, y: 0, width: vp.width, height, scale: 1 }
			});
			const base64 = shot.result?.data;
			if (!base64) {
				console.error(`capture failed: ${vp.name}/${name}`);
				continue;
			}
			const file = path.join(OUT, `${vp.name}-${name}.png`);
			fs.writeFileSync(file, Buffer.from(base64, "base64"));
			console.log(`${vp.name}/${name} -> ${path.relative(process.cwd(), file)} (${vp.width}x${height})`);
		}
	}
} finally {
	ws.close();
	chrome.kill("SIGTERM");
	await sleep(250);
	try {
		fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
	} catch {
		/* chrome may still be releasing files; screenshots are already written */
	}
}
