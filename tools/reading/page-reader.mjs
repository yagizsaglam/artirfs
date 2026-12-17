#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const CHROME = process.env.CHROME_BIN ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EXTRACT = `(() => {
	const round = (n) => Math.round(n * 10) / 10;
	const rectOf = (el) => {
		const r = el.getBoundingClientRect();
		return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height) };
	};
	const visible = (el) => {
		const s = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		return s.display !== "none" && s.visibility !== "hidden" && Number(s.opacity) > 0 && r.width > 0 && r.height > 0;
	};
	const clip = (value, n) => {
		const text = String(value ?? "").replace(/\\s+/g, " ").trim();
		return text.length > n ? text.slice(0, n - 1) + "…" : text;
	};
	const labelOf = (el) => {
		const aria = el.getAttribute("aria-label");
		if (aria) return clip(aria, 80);
		const labelledBy = el.getAttribute("aria-labelledby");
		if (labelledBy) {
			const node = document.getElementById(labelledBy);
			if (node) return clip(node.innerText || node.textContent, 80);
		}
		if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
			const placeholder = el.getAttribute("placeholder");
			const value = el.getAttribute("value");
			return clip(placeholder || value || el.getAttribute("name") || el.getAttribute("type") || "", 80);
		}
		return clip(el.innerText || el.textContent || el.getAttribute("alt") || el.getAttribute("title") || el.id || el.getAttribute("name") || "", 80);
	};
	const classOf = (el) => clip(typeof el.className === "string" ? el.className : el.getAttribute("class") || "", 120);
	const cssVars = {};
	const rootStyle = getComputedStyle(document.documentElement);
	for (const prop of ["--paper", "--ink", "--accent", "--glass", "--drawing-invert", "--radius"]) {
		const value = rootStyle.getPropertyValue(prop).trim();
		if (value) cssVars[prop] = value;
	}
	const controls = [...document.querySelectorAll("button, a[href], input, select, textarea, [role=button], [role=link], [role=tab], [role=switch]")]
		.filter(visible)
		.slice(0, 160)
		.map((el) => ({
			tag: el.tagName.toLowerCase(),
			id: el.id || null,
			role: el.getAttribute("role") || null,
			type: el.getAttribute("type") || null,
			label: labelOf(el),
			href: el.tagName === "A" ? el.getAttribute("href") : null,
			disabled: Boolean(el.disabled),
			rect: rectOf(el),
			classes: classOf(el)
		}));
	const headings = [...document.querySelectorAll("h1,h2,h3,h4")].filter(visible).slice(0, 80).map((el) => ({
		tag: el.tagName.toLowerCase(),
		text: labelOf(el),
		rect: rectOf(el)
	}));
	const landmarks = [...document.querySelectorAll("header,nav,main,footer,section,aside,form,dialog,[role]")]
		.filter(visible)
		.slice(0, 140)
		.map((el) => ({
			tag: el.tagName.toLowerCase(),
			role: el.getAttribute("role") || null,
			id: el.id || null,
			classes: classOf(el),
			label: labelOf(el).slice(0, 60),
			rect: rectOf(el)
		}));
	const images = [...document.images].filter(visible).slice(0, 80).map((el) => ({
		alt: clip(el.alt || "", 80),
		src: (el.currentSrc || el.src || "").replace(location.origin, ""),
		rect: rectOf(el)
	}));
	const outline = [];
	const walk = (el, depth) => {
		if (!el || el.nodeType !== 1 || !visible(el) || outline.length >= 160) return;
		outline.push({
			depth,
			tag: el.tagName.toLowerCase(),
			id: el.id || null,
			role: el.getAttribute("role") || null,
			classes: classOf(el),
			text: labelOf(el).slice(0, 50),
			rect: rectOf(el)
		});
		if (depth >= 3) return;
		let count = 0;
		for (const child of el.children) {
			if (walk(child, depth + 1), ++count >= 14) break;
		}
	};
	walk(document.body, 0);
	const bodyStyle = getComputedStyle(document.body);
	return {
		url: location.href,
		title: document.title,
		lang: document.documentElement.lang || null,
		viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
		document: {
			scrollWidth: document.documentElement.scrollWidth,
			scrollHeight: document.documentElement.scrollHeight
		},
		bodyStyles: {
			backgroundColor: bodyStyle.backgroundColor,
			color: bodyStyle.color,
			fontFamily: bodyStyle.fontFamily,
			fontSize: bodyStyle.fontSize
		},
		cssVariables: cssVars,
		headings,
		controls,
		landmarks,
		images,
		outline,
		bodyTextPreview: clip(document.body.innerText || "", 2500)
	};
})()`;

async function launchChrome() {
	const port = 9344 + Math.floor(Math.random() * 400);
	const profile = fs.mkdtempSync(path.join(process.env.TMPDIR || "/tmp", "artirfs-reading-chrome-"));
	const chrome = spawn(
		CHROME,
		["--headless=new", "--disable-gpu", "--no-sandbox", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"],
		{ stdio: "ignore" }
	);
	async function getTarget() {
		for (let i = 0; i < 100; i++) {
			try {
				const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
				const page = list.find((t) => t.type === "page");
				if (page) return page;
			} catch {
				/* retry */
			}
			await sleep(150);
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
	return { chrome, profile, ws, send, events };
}

async function closeChrome(session) {
	try {
		session.ws.close();
	} catch {
		/* ignore */
	}
	session.chrome.kill("SIGTERM");
	await sleep(250);
	try {
		fs.rmSync(session.profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
	} catch {
		/* chrome may still be releasing files */
	}
}

function isLocalBaseUrl(url) {
	try {
		const h = new URL(url).hostname;
		return ["localhost", "127.0.0.1", "::1"].includes(h);
	} catch {
		return false;
	}
}

async function evalExpression(session, expression, awaitPromise = true) {
	const evaluated = await session.send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
	if (evaluated.result?.exceptionDetails) throw new Error(`page evaluation failed: ${evaluated.result.exceptionDetails.text ?? "unknown"}`);
	return evaluated.result?.result?.value;
}

function focusSnapshotExpression(selector) {
	const sel = JSON.stringify(selector);
	return `(() => {
		const el = document.querySelector(${sel});
		if (!el) return { found: false };
		const r = el.getBoundingClientRect();
		const s = getComputedStyle(el);
		const form = el.closest("form");
		const fr = form ? form.getBoundingClientRect() : null;
		const active = document.activeElement;
		return {
			found: true,
			tag: el.tagName.toLowerCase(),
			id: el.id || null,
			classes: typeof el.className === "string" ? el.className : "",
			rect: { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 },
			container: form ? { tag: "form", classes: typeof form.className === "string" ? form.className : "", rect: { x: Math.round(fr.x * 10) / 10, y: Math.round(fr.y * 10) / 10, width: Math.round(fr.width * 10) / 10, height: Math.round(fr.height * 10) / 10 } } : null,
			activeTag: active ? active.tagName.toLowerCase() : null,
			activeId: active ? active.id || null : null,
			style: { outline: s.outline, boxShadow: s.boxShadow, background: s.backgroundColor }
		};
	})()`;
}

export async function readPage(options = {}) {
	const base = (options.base ?? "http://127.0.0.1:4173").replace(/\/+$/, "");
	const route = options.route ?? "/";
	const width = options.width ?? 1440;
	const height = options.height ?? 1000;
	const mobile = Boolean(options.mobile);
	const url = `${base}${route}`;
	const wantsInteraction = Boolean(options.focusSelector || options.typeSelector || options.clickSelector);
	if (wantsInteraction && !isLocalBaseUrl(base)) {
		throw new Error("page interactions are allowed only on localhost/staging, never on a remote target");
	}
	const session = await launchChrome();
	try {
		await session.send("Page.enable");
		await session.send("Runtime.enable");
		await session.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
		const before = session.events.length;
		await session.send("Page.navigate", { url });
		for (let i = 0; i < 120; i++) {
			await sleep(100);
			if (session.events.slice(before).some((e) => e.method === "Page.loadEventFired")) break;
		}
		await sleep(2500);
		const value = await evalExpression(session, `new Promise((resolve) => { if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(() => resolve(${EXTRACT}), 300)); else setTimeout(() => resolve(${EXTRACT}), 300); })`);
		if (!value || typeof value !== "object") throw new Error("page reader returned no data");
		const interactions = [];
		if (options.focusSelector) {
			const focusExpr = focusSnapshotExpression(options.focusSelector);
			const stateBefore = await evalExpression(session, focusExpr, false);
			await evalExpression(session, `(() => { const el = document.querySelector(${JSON.stringify(options.focusSelector)}); if (el) el.focus(); return Boolean(el); })()`, false);
			await sleep(900);
			const stateAfter = await evalExpression(session, focusExpr, false);
			interactions.push({ name: "focus", selector: options.focusSelector, before: stateBefore, after: stateAfter });
		}
		if (options.typeSelector) {
			const snapExpr = focusSnapshotExpression(options.typeSelector);
			const text = String(options.typeText ?? "reading probe");
			const stateBefore = await evalExpression(session, snapExpr, false);
			await evalExpression(
				session,
				`(() => {
					const el = document.querySelector(${JSON.stringify(options.typeSelector)});
					if (!el) return false;
					el.focus();
					const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
					const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
					if (setter) setter.call(el, ${JSON.stringify(text)}); else el.value = ${JSON.stringify(text)};
					el.dispatchEvent(new Event("input", { bubbles: true }));
					return true;
				})()`,
				false
			);
			await sleep(900);
			const stateAfter = await evalExpression(session, snapExpr, false);
			interactions.push({ name: "type-without-submit", selector: options.typeSelector, before: stateBefore, after: stateAfter, note: "Synthetic local-only input; form was not submitted." });
		}
		if (options.clickSelector) {
			const beforeNav = await evalExpression(session, "({ url: location.href, title: document.title })", false);
			await evalExpression(session, `(() => { const el = document.querySelector(${JSON.stringify(options.clickSelector)}); if (!el) return false; el.click(); return true; })()`, false);
			await sleep(1500);
			const afterNav = await evalExpression(session, "({ url: location.href, title: document.title, text: (document.body.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 300) })", false);
			interactions.push({ name: "click", selector: options.clickSelector, before: beforeNav, after: afterNav, note: "Local-only observed navigation; no form submission." });
		}
		return { ...value, interactions, capturedAt: new Date().toISOString(), target: { base, route, width, height, mobile } };
	} finally {
		await closeChrome(session);
	}
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	const args = process.argv.slice(2);
	const flag = (name, fallback = "") => {
		const i = args.indexOf(`--${name}`);
		return i === -1 ? fallback : args[i + 1] ?? fallback;
	};
	try {
		const result = await readPage({
			base: flag("base", process.env.ARTIRFS_BASE_URL ?? "http://127.0.0.1:4173"),
			route: flag("route", "/"),
			width: Number(flag("width", "1440")),
			height: Number(flag("height", "1000")),
			mobile: args.includes("--mobile"),
			focusSelector: flag("focus-selector") || undefined,
			typeSelector: flag("type-selector") || undefined,
			typeText: flag("type-text") || undefined,
			clickSelector: flag("click-selector") || undefined
		});
		const out = flag("out");
		const text = JSON.stringify(result, null, 2);
		if (out) {
			fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
			fs.writeFileSync(out, text + "\n");
			console.log(`wrote ${out}`);
		} else {
			console.log(text);
		}
		console.log(`page ${result.url}: ${result.headings.length} headings, ${result.controls.length} controls, ${result.landmarks.length} landmarks`);
	} catch (err) {
		console.error(`page-reader: ${err instanceof Error ? err.message : String(err)}`);
		process.exit(1);
	}
}
