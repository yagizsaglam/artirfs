<script lang="ts">
	import { onMount, tick } from "svelte";
	import { client } from "#lib/client";
	import type { SessionUser } from "#lib/client";
	import { WORDMARK_PATH } from "#lib/wordmark";
	import {
		boxOf,
		dims,
		frameFor,
		isTall,
		itemsFor,
		markWidth,
		photoOrder,
		randomizePhotos,
		srcOf,
		walkOrder,
		type Item,
		type PoolPhoto
	} from "#lib/collage";
	import { PHOTO_POOL } from "#lib/photo-pool";
	import { PHOTOS_CHANGED, PHOTOS_PING_KEY, listPhotos } from "#lib/local-photos";

	type RoomItem = {
		id: string;
		kind: "profile" | "chat" | "memory" | "artifact";
		title: string;
		subtitle: string;
		href?: string;
		x: number;
		y: number;
		rot: number;
		z: number;
		useCount: number;
	};
	type RoomPrefs = {
		counts: Record<string, number>;
		positions: Record<string, { x: number; y: number; rot: number; z: number }>;
	};

	let user: SessionUser | null = null;
	let ideaText = "";
	let talkMessage = "";
	let sending = false;
	let talkFocused = false;
	let pasteBlocked = false;
	let pasteWarning = "";
	let pasteTimer: ReturnType<typeof setTimeout> | undefined;
	let stage: HTMLElement;
	let roomSpaceEl: HTMLElement;
	let markEl: HTMLElement;
	let talkEl: HTMLElement;
	let talkInputEl: HTMLTextAreaElement;
	let noteEl: HTMLElement;

	let roomOpen = false;
	let cornerOpen = false;
	let roomLoading = false;
	let roomItems: RoomItem[] = [];
	let roomPrefs: RoomPrefs = { counts: {}, positions: {} };
	let roomFront = 100;
	let dragState: { id: string; startX: number; startY: number; origX: number; origY: number; moved: boolean } | null = null;

	let shakeEnergy = 0;
	let shakeRunning = false;
	let shakeFrame = 0;
	let hoveredEl: HTMLElement | null = null;
	let edgeTimer: ReturnType<typeof setTimeout> | undefined;

	let items: Item[] = [];
	let fmt = false;
	let photoSpan = 0.85;
	let localPics: { id: string; url: string; w: number; h: number }[] = [];
	const els = new Map<number, HTMLElement>();
	let front = 1_000_000;
	const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

	const PHOTO_STEP = 0.08;

	function viewport() {
		const w = stage?.clientWidth || window.innerWidth;
		const h = stage?.clientHeight || window.innerHeight;
		return { w, h };
	}

	function poolFor(items: Item[]): PoolPhoto[] {
		const slots = items.filter((it) => !it.d).length;
		if (!localPics.length) return PHOTO_POOL;
		const source: PoolPhoto[] = localPics.map((pic) => ({
			n: 0,
			w: pic.w,
			h: pic.h,
			src: pic.url
		}));
		const out: PoolPhoto[] = [];
		while (out.length < slots) out.push(...source);
		return out;
	}

	async function reloadLocalPics(): Promise<{ id: string; url: string; w: number; h: number }[]> {
		const old = localPics;
		try {
			const photos = await listPhotos();
			localPics = photos.map((photo) => ({
				id: photo.id,
				url: URL.createObjectURL(photo.blob),
				w: photo.w,
				h: photo.h
			}));
		} catch {
			localPics = [];
		}
		return old;
	}

	function onPhotosChanged() {
		void reloadLocalPics().then((old) => {
			refreshItems();
			if (old.length) setTimeout(() => old.forEach((pic) => URL.revokeObjectURL(pic.url)), 2000);
		});
	}

	function onStorage(event: StorageEvent) {
		if (event.key === PHOTOS_PING_KEY) onPhotosChanged();
	}

	function refreshItems() {
		fmt = isTall();
		const base = itemsFor(fmt);
		items = randomizePhotos(base, poolFor(base));
		render(false);
	}

	function place(i: number) {
		const it = items[i];
		const el = els.get(i);
		if (!el) return;
		const tall = isTall();
		const { w, h } = viewport();
		const d = dims(tall, w, h);
		const b = boxOf(it, d.f);
		Object.assign(el.style, {
			left: (d.ox + d.k * b.l).toFixed(2) + "px",
			top: (d.oy + d.k * b.t).toFixed(2) + "px",
			width: (d.k * b.w).toFixed(2) + "px",
			height: (d.k * b.h).toFixed(2) + "px",
			zIndex: String(Math.round(it.z) + (it.d ? 0 : 100_000))
		});
		const img = el.querySelector("img");
		if (img) {
			Object.assign(img.style, {
				left: (d.k * (b.il - b.l)).toFixed(2) + "px",
				top: (d.k * (b.it - b.t)).toFixed(2) + "px",
				width: (d.k * b.FW).toFixed(2) + "px",
				height: (d.k * b.FH).toFixed(2) + "px"
			});
		}
	}

	function stablePhotoBounds() {
		const tall = isTall();
		const { w, h } = viewport();
		const d = dims(tall, w, h);
		let minL = Infinity;
		let maxR = -Infinity;
		for (const it of items) {
			if (it.d) continue;
			const b = boxOf(it, d.f);
			const left = d.ox + d.k * b.l;
			const right = left + d.k * b.w;
			minL = Math.min(minL, left);
			maxR = Math.max(maxR, right);
		}
		if (!Number.isFinite(minL)) return Math.max(300, w - 48);
		const half = Math.min(w / 2 - minL, maxR - w / 2) - 10;
		return Math.max(300, Math.min(w - 48, half * 2));
	}

	function sizeMark() {
		const tall = isTall();
		const { w, h } = viewport();
		const d = dims(tall, w, h);
		const mw = d.k * markWidth(tall);
		const mh = (mw * 750) / 1906;
		markEl.style.width = mw.toFixed(2) + "px";
		markEl.style.left = (w / 2).toFixed(2) + "px";
		markEl.style.top = (h / 2).toFixed(2) + "px";
		talkEl.style.left = "50%";
		talkEl.style.setProperty("--talk-top", (h / 2 + mh / 2 + 36).toFixed(2) + "px");
		talkEl.style.setProperty("--talk-expanded-width", `${stablePhotoBounds().toFixed(1)}px`);
		if (noteEl) noteEl.style.top = (h / 2 + mh / 2 + 36 + 52).toFixed(2) + "px";
	}

	function render(animate: boolean) {
		hoveredEl = null;
		stage.innerHTML = "";
		els.clear();
		const byAngle = photoOrder(items);
		const seq = walkOrder(byAngle);
		const dAll = items.map((_, i) => i).filter((i) => items[i].d);
		const fw = frameFor(isTall());
		const cxm = fw.W / 2;
		const cym = fw.H / 2;
		const dSorted = [...dAll].sort(
			(a, b) =>
				Math.atan2(items[a].cy * fw.H - cym, items[a].cx * fw.W - cxm) -
				Math.atan2(items[b].cy * fw.H - cym, items[b].cx * fw.W - cxm)
		);
		const dSeq = walkOrder(dSorted);
		photoSpan = Math.max(0, byAngle.length - 1) * PHOTO_STEP + 0.85;

		items.forEach((it, i) => {
			const el = document.createElement("div");
			el.className = it.d ? "it dr" : "it";
			el.dataset.i = String(i);
			el.style.setProperty(
				"--d",
				(it.d ? dSeq.indexOf(i) * 0.07 : seq.indexOf(i) * PHOTO_STEP).toFixed(3) + "s"
			);
			const clip = document.createElement("div");
			clip.className = "clip";
			const img = new Image();
			img.alt = "";
			img.decoding = "async";
			img.draggable = false;
			img.src = srcOf(it);
			clip.appendChild(img);
			el.appendChild(clip);
			stage.appendChild(el);
			els.set(i, el);
			el.dataset.phase = String(i * 1.618 + 0.7);
			place(i);
			if (animate) {
				const rect = el.getBoundingClientRect();
				const tx = (window.innerWidth / 2 - (rect.left + rect.width / 2)).toFixed(1);
				const ty = (window.innerHeight / 2 - (rect.top + rect.height / 2)).toFixed(1);
				el.style.setProperty("--tx", `${tx}px`);
				el.style.setProperty("--ty", `${ty}px`);
				el.style.setProperty("--rot", `${(((i * 37) % 9) - 4) * 1.15}deg`);
				el.classList.add("fly");
				el.addEventListener("animationend", () => {
					el.classList.remove("fly");
					el.style.removeProperty("--tx");
					el.style.removeProperty("--ty");
					el.style.removeProperty("--rot");
				}, { once: true });
			}
			if (!it.d) {
				el.addEventListener("pointerenter", (e) => {
					if (e.pointerType !== "mouse") return;
					el.style.zIndex = String(++front);
					el.classList.add("hot");
					hoveredEl = el;
					shakeEnergy = Math.max(shakeEnergy, 0.55);
					if (!shakeRunning && !reduced && !roomOpen && !cornerOpen) {
						shakeRunning = true;
						shakeFrame = requestAnimationFrame(shakeTick);
					}
				});
				el.addEventListener("pointerleave", () => {
					el.classList.remove("hot");
					if (hoveredEl === el) hoveredEl = null;
				});
			}
		});
		sizeMark();
		if (!animate) {
			els.forEach((el) => {
				el.classList.remove("fly");
				el.style.removeProperty("animation");
				el.style.removeProperty("opacity");
				el.style.removeProperty("--tx");
				el.style.removeProperty("--ty");
				el.style.removeProperty("--rot");
			});
		}
	}

	function start() {
		render(true);
		const t0 = performance.now();
		const after = (ms: number, fn: () => void) =>
			setTimeout(fn, Math.max(0, ms - (performance.now() - t0)));
		const ready = (sel: string): Promise<unknown> =>
			Promise.all(
				[...stage.querySelectorAll(sel)].map((im) =>
					im instanceof HTMLImageElement && im.decode
						? im.decode().catch(() => {})
						: Promise.resolve()
				)
			);
		const cap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
		let phAt = 0;
		Promise.race([ready(".it:not(.dr) img"), cap(9000)]).then(() =>
			after(550, () => {
				document.body.classList.add("ready", "ph-on");
				phAt = performance.now();
				Promise.race([ready(".it.dr img"), cap(6000)]).then(() => {
					const wait = Math.max(0, photoSpan * 1000 - 250 - (performance.now() - phAt));
					setTimeout(() => document.body.classList.add("dr-on"), wait);
				});
			})
		);
	}

	let rz: ReturnType<typeof setTimeout>;
	function onResize() {
		clearTimeout(rz);
		rz = setTimeout(() => {
			const tall = isTall();
			if (tall !== fmt) {
				fmt = tall;
				const base = itemsFor(tall);
				items = randomizePhotos(base, poolFor(base));
				render(false);
				return;
			}
			items.forEach((_, i) => place(i));
			sizeMark();
		}, 120);
	}

	function onKeyDown(e: KeyboardEvent) {
		if (e.key === "Escape" && (roomOpen || cornerOpen)) closeRoom();
	}

	function onPointerMove(e: PointerEvent) {
		if (reduced || roomOpen || cornerOpen) return;
		const movement = Math.hypot(e.movementX || 0, e.movementY || 0);
		const over = hoveredEl;
		if (over) {
			shakeEnergy = Math.min(1, shakeEnergy + 0.12 + movement * 0.008);
		} else {
			shakeEnergy = Math.min(1, shakeEnergy + 0.03 + movement * 0.002);
		}
		if (!shakeRunning) {
			shakeRunning = true;
			shakeFrame = requestAnimationFrame(shakeTick);
		}
	}

	function shakeTick() {
		if (reduced || roomOpen || cornerOpen) {
			hoveredEl = null;
		}
		const hot = reduced || roomOpen || cornerOpen ? null : hoveredEl;
		if ((!hot && shakeEnergy < 0.01) || reduced || roomOpen || cornerOpen) {
			shakeEnergy = 0;
			shakeRunning = false;
			els.forEach((el) => {
				el.style.setProperty("--shx", "0px");
				el.style.setProperty("--shy", "0px");
				el.style.setProperty("--shr", "0deg");
			});
			return;
		}
		const t = performance.now();
		const hotEnergy = Math.max(shakeEnergy, 0.55);
		els.forEach((el) => {
			const phase = Number(el.dataset.phase ?? 0);
			const isHot = el === hot;
			const amp = isHot ? 1.5 * hotEnergy : 0.12 * shakeEnergy;
			const rotAmp = isHot ? 0.42 * hotEnergy : 0.02 * shakeEnergy;
			el.style.setProperty("--shx", (Math.sin(t * 0.014 + phase) * amp).toFixed(2) + "px");
			el.style.setProperty("--shy", (Math.cos(t * 0.017 + phase * 1.3) * amp).toFixed(2) + "px");
			el.style.setProperty("--shr", (Math.sin(t * 0.011 + phase * 0.7) * rotAmp).toFixed(3) + "deg");
		});
		shakeEnergy *= hot ? 0.9 : 0.86;
		if (!hot && shakeEnergy < 0.01) {
			shakeEnergy = 0;
			shakeRunning = false;
			els.forEach((el) => {
				el.style.setProperty("--shx", "0px");
				el.style.setProperty("--shy", "0px");
				el.style.setProperty("--shr", "0deg");
			});
			return;
		}
		shakeFrame = requestAnimationFrame(shakeTick);
	}

	function resizeTalkInput() {
		if (!talkInputEl) return;
		talkInputEl.style.height = "auto";
		const max = Math.min(360, Math.round(window.innerHeight * 0.42));
		const next = Math.min(Math.max(22, talkInputEl.scrollHeight), max);
		talkInputEl.style.height = `${next}px`;
	}

	function reportTalkSafety(type: "paste_blocked" | "drop_blocked", detail: string) {
		try {
			void fetch("/api/security/report", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ type, path: "/home-talk", detail })
			}).catch(() => {});
		} catch {
			/* best effort */
		}
	}

	function noteTalkPaste(kind: "paste_blocked" | "drop_blocked") {
		const first = !pasteBlocked;
		pasteBlocked = true;
		pasteWarning = kind === "paste_blocked" ? "paste is off at level 0 — type it in plain words." : "drop is off at level 0 — type it in plain words.";
		if (pasteTimer) clearTimeout(pasteTimer);
		pasteTimer = setTimeout(() => {
			pasteBlocked = false;
			pasteWarning = "";
		}, 2800);
		if (first) reportTalkSafety(kind, kind === "paste_blocked" ? "paste rejected in home talk bar" : "drop rejected in home talk bar");
	}

	function blockTalkPaste(e: ClipboardEvent) {
		e.preventDefault();
		noteTalkPaste("paste_blocked");
	}

	function blockTalkBeforeInput(e: InputEvent) {
		const type = e.inputType ?? "";
		if (type.startsWith("insertFromDrop")) {
			e.preventDefault();
			noteTalkPaste("drop_blocked");
		} else if (type.startsWith("insertFromPaste") || type === "insertFromYank") {
			e.preventDefault();
			noteTalkPaste("paste_blocked");
		}
	}

	function blockTalkDrop(e: DragEvent) {
		e.preventDefault();
		noteTalkPaste("drop_blocked");
	}

	function onTalkKeydown(e: KeyboardEvent) {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			if (!sending) (e.currentTarget as HTMLTextAreaElement).form?.requestSubmit();
		}
	}

	function roomKey(): string {
		return `artirfs.home.room.${user?.id ?? "guest"}`;
	}

	function loadRoomPrefs() {
		roomPrefs = { counts: {}, positions: {} };
		try {
			const raw = localStorage.getItem(roomKey());
			if (!raw) return;
			const parsed = JSON.parse(raw);
			if (parsed && typeof parsed === "object") {
				roomPrefs = {
					counts: parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {},
					positions: parsed.positions && typeof parsed.positions === "object" ? parsed.positions : {}
				};
			}
		} catch {
			/* storage blocked */
		}
	}

	function saveRoomPrefs() {
		try {
			localStorage.setItem(roomKey(), JSON.stringify(roomPrefs));
		} catch {
			/* storage blocked */
		}
	}

	function hashString(text: string): number {
		let h = 2166136261;
		for (let i = 0; i < text.length; i++) {
			h ^= text.charCodeAt(i);
			h = Math.imul(h, 16777619);
		}
		return Math.abs(h);
	}

	function defaultRoomPosition(id: string, index: number) {
		const h = hashString(id);
		const cols = 3;
		const col = index % cols;
		const row = Math.floor(index / cols) % 2;
		const x = 16 + col * 27 + ((h % 13) - 6) * 0.9;
		const y = (row ? 56 : 25) + ((Math.floor(h / 17) % 13) - 6) * 0.9;
		return {
			x: Math.max(8, Math.min(92, x)),
			y: Math.max(18, Math.min(86, y)),
			rot: ((h % 15) - 7) * 0.9
		};
	}

	function readLocalRoomData(): { sessions: { id: string; title: string; messages: { role: string; content: string }[] }[]; memory: { id: string; kind: string; label?: string; text: string }[] } {
		let sessions: { id: string; title: string; messages: { role: string; content: string }[] }[] = [];
		let memory: { id: string; kind: string; label?: string; text: string }[] = [];
		try {
			const raw = localStorage.getItem("artirfs.chat.sessions.v1");
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed?.sessions)) {
					sessions = parsed.sessions.filter((s: unknown): s is { id: string; title: string; messages: { role: string; content: string }[] } =>
						!!s && typeof s === "object" && typeof (s as { id?: unknown }).id === "string" && Array.isArray((s as { messages?: unknown }).messages)
					);
				}
				if (Array.isArray(parsed?.memory?.items)) memory = parsed.memory.items.filter((m: unknown): m is { id: string; kind: string; label?: string; text: string } => !!m && typeof m === "object" && typeof (m as { text?: unknown }).text === "string");
			}
		} catch {
			/* storage blocked */
		}
		return { sessions, memory };
	}

	async function buildRoomItems() {
		const base = new Map<string, Omit<RoomItem, "x" | "y" | "rot" | "z" | "useCount">>();
		const local = readLocalRoomData();
		for (const s of local.sessions.slice(0, 12)) {
			const last = s.messages[s.messages.length - 1]?.content ?? "";
			base.set(`chat:${s.id}`, {
				id: `chat:${s.id}`,
				kind: "chat",
				title: s.title || "chat",
				subtitle: `${s.messages.length} messages${last ? " · " + last.replace(/\s+/g, " ").slice(0, 90) : ""}`,
				href: "/chat"
			});
		}
		for (const m of local.memory.slice(0, 8)) {
			base.set(`memory:${m.id}`, {
				id: `memory:${m.id}`,
				kind: "memory",
				title: m.label || "memory note",
				subtitle: m.text.replace(/\s+/g, " ").slice(0, 120),
				href: "/chat"
			});
		}
		if (user) {
			let profile: { displayName?: string; username?: string | null; userCode?: string; trustPoints?: number } | null = null;
			try {
				const res = await fetch("/api/profile");
				if (res.ok) profile = await res.json();
			} catch {
				/* ignore */
			}
			base.set(`profile:${user.id}`, {
				id: `profile:${user.id}`,
				kind: "profile",
				title: profile?.displayName || profile?.username || user.name || "you",
				subtitle: `${profile?.userCode ?? (profile?.username ? "@" + profile.username : "your room")} · trust points ${profile?.trustPoints ?? 0}`,
				href: "/auth"
			});
			try {
				const res = await fetch("/api/artifacts");
				if (res.ok) {
					const artifacts = (await res.json()) as { id: string; kind: string; claimedOrigin: string; username?: string | null; displayName?: string | null }[];
					const uname = profile?.username ?? user.username ?? null;
					const dname = profile?.displayName ?? user.displayName ?? null;
					for (const a of artifacts) {
						if ((uname && a.username === uname) || (dname && a.displayName === dname)) {
							base.set(`artifact:${a.id}`, {
								id: `artifact:${a.id}`,
								kind: "artifact",
								title: `${a.kind} artifact`,
								subtitle: `claim: ${a.claimedOrigin}`,
								href: "/artifacts"
							});
						}
					}
				}
			} catch {
				/* ignore */
			}
		}
		const loaded = (() => {
			try {
				const raw = localStorage.getItem(roomKey());
				return raw ? JSON.parse(raw) : null;
			} catch {
				return null;
			}
		})();
		const counts = loaded?.counts && typeof loaded.counts === "object" ? loaded.counts : {};
		const positions = loaded?.positions && typeof loaded.positions === "object" ? loaded.positions : {};
		roomPrefs = { counts, positions };
		const items = [...base.values()].sort((a, b) => {
			const ca = roomPrefs.counts[a.id] ?? 0;
			const cb = roomPrefs.counts[b.id] ?? 0;
			return cb - ca || a.title.localeCompare(b.title);
		});
		roomItems = items.map((it, index) => {
			const saved = roomPrefs.positions[it.id];
			const def = defaultRoomPosition(it.id, index);
			const useCount = roomPrefs.counts[it.id] ?? 0;
			return {
				...it,
				x: typeof saved?.x === "number" ? saved.x : def.x,
				y: typeof saved?.y === "number" ? saved.y : def.y,
				rot: typeof saved?.rot === "number" ? saved.rot : def.rot,
				z: typeof saved?.z === "number" ? saved.z : 10 + index + useCount * 5,
				useCount
			};
		});
		roomFront = 100 + roomItems.length + Math.max(0, ...Object.values(roomPrefs.counts));
	}

	function syncRoomSpace() {
		if (roomSpaceEl) roomSpaceEl.classList.toggle("on", cornerOpen || roomOpen);
	}

	function prepareForEdgeMotion() {
		shakeEnergy = 0;
		hoveredEl = null;
		if (edgeTimer) clearTimeout(edgeTimer);
		edgeTimer = undefined;
		els.forEach((el) => {
			el.classList.remove("fly", "returning");
			el.style.removeProperty("animation");
			el.style.removeProperty("--tx");
			el.style.removeProperty("--ty");
			el.style.removeProperty("--rot");
			el.style.removeProperty("--shx");
			el.style.removeProperty("--shy");
			el.style.removeProperty("--shr");
		});
		// force the stable, visible state before transitioning out even if pressed mid-intro
		if (els.size) {
			void stage?.offsetWidth;
			els.forEach((el) => el.style.removeProperty("opacity"));
			void stage?.offsetWidth;
		}
	}

	async function openRoom() {
		if (!user) {
			toggleCorner();
			return;
		}
		if (roomOpen) return;
		roomOpen = true;
		cornerOpen = false;
		stage?.classList.remove("corner-out");
		roomLoading = true;
		loadRoomPrefs();
		await tick();
		prepareForEdgeMotion();
		computeRoomPhotoTargets();
		stage?.classList.add("room-out");
		syncRoomSpace();
		await buildRoomItems();
		roomLoading = false;
	}

	function toggleCorner() {
		if (roomOpen || !stage) return;
		cornerOpen = !cornerOpen;
		if (cornerOpen) {
			prepareForEdgeMotion();
			computeRoomPhotoTargets();
			stage.classList.add("corner-out");
		} else {
			restoreFromEdge();
		}
		syncRoomSpace();
	}

	function clearRoomPhotoTargets() {
		els.forEach((el) => {
			el.style.removeProperty("--room-tx");
			el.style.removeProperty("--room-ty");
			el.style.removeProperty("--room-tz");
			el.style.removeProperty("--room-rot");
			el.style.removeProperty("--room-rx");
			el.style.removeProperty("--room-ry");
		});
	}

	function restoreFromEdge() {
		if (!stage) return;
		if (edgeTimer) clearTimeout(edgeTimer);
		els.forEach((el) => el.classList.remove("returning"));
		void stage.offsetWidth;
		els.forEach((el) => el.classList.add("returning"));
		stage.classList.remove("room-out", "corner-out");
		clearRoomPhotoTargets();
		syncRoomSpace();
		edgeTimer = setTimeout(() => {
			els.forEach((el) => el.classList.remove("returning"));
			edgeTimer = undefined;
		}, 1150);
	}

	function closeRoom() {
		if (!roomOpen && !cornerOpen) return;
		roomOpen = false;
		cornerOpen = false;
		restoreFromEdge();
	}

	function computeRoomPhotoTargets() {
		if (!stage) return;
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const midX = vw / 2;
		const midY = vh / 2;
		let index = 0;
		els.forEach((el) => {
			const left = parseFloat(el.style.left) || 0;
			const top = parseFloat(el.style.top) || 0;
			const width = parseFloat(el.style.width) || el.offsetWidth;
			const height = parseFloat(el.style.height) || el.offsetHeight;
			const cx = left + width / 2;
			const cy = top + height / 2;
			let dx = cx - midX;
			let dy = cy - midY;
			let len = Math.hypot(dx, dy);
			if (len < 1) {
				const angle = ((index * 137.5 + 23) * Math.PI) / 180;
				dx = Math.cos(angle);
				dy = Math.sin(angle);
				len = 1;
			}
			const ux = dx / len;
			const uy = dy / len;
			const edgeX = Math.abs(ux) < 1e-4 ? Infinity : midX / Math.abs(ux);
			const edgeY = Math.abs(uy) < 1e-4 ? Infinity : midY / Math.abs(uy);
			const boundary = Math.min(edgeX, edgeY);
			// mostly stay on screen; a few touch or slip slightly past the edges
			const spread = 0.68 + ((index * 7) % 5) * 0.1;
			const radius = Math.max(boundary * spread, len * 1.08);
			const targetX = midX + ux * radius;
			const targetY = midY + uy * radius;
			// really go back in depth; no turning, no rotation
			const depth = -(220 + ((index * 11) % 6) * 65 + Math.round(Math.min(1, len / Math.max(1, boundary)) * 90));
			const factor = 1000 / (1000 - depth);
			const tx = (targetX - midX) / factor - (cx - midX);
			const ty = (targetY - midY) / factor - (cy - midY);
			el.style.setProperty("--room-tx", `${tx.toFixed(1)}px`);
			el.style.setProperty("--room-ty", `${ty.toFixed(1)}px`);
			el.style.setProperty("--room-tz", `${depth}px`);
			el.style.setProperty("--room-rot", "0deg");
			el.style.removeProperty("--room-rx");
			el.style.removeProperty("--room-ry");
			index++;
		});
	}

	function roomCardStyle(item: RoomItem): string {
		const scale = 1 + Math.min(0.16, Math.log10(item.useCount + 1) * 0.12);
		return `left:${item.x}%;top:${item.y}%;z-index:${item.z};--rot:${item.rot}deg;--scale:${scale.toFixed(3)}`;
	}

	function dragStart(e: PointerEvent, item: RoomItem) {
		e.stopPropagation();
		const el = e.currentTarget as HTMLElement;
		try {
			el.setPointerCapture(e.pointerId);
		} catch {
			/* ignore */
		}
		item.z = ++roomFront;
		roomItems = [...roomItems];
		dragState = {
			id: item.id,
			startX: e.clientX,
			startY: e.clientY,
			origX: item.x,
			origY: item.y,
			moved: false
		};
	}

	function dragMove(e: PointerEvent, item: RoomItem) {
		if (!dragState || dragState.id !== item.id) return;
		const space = (e.currentTarget as HTMLElement).closest(".room-space") as HTMLElement | null;
		if (!space) return;
		const rect = space.getBoundingClientRect();
		const dx = ((e.clientX - dragState.startX) / Math.max(1, rect.width)) * 100;
		const dy = ((e.clientY - dragState.startY) / Math.max(1, rect.height)) * 100;
		if (Math.abs(dx) + Math.abs(dy) > 0.4) dragState.moved = true;
		item.x = Math.max(4, Math.min(96, dragState.origX + dx));
		item.y = Math.max(8, Math.min(92, dragState.origY + dy));
		roomItems = [...roomItems];
	}

	function dragEnd(e: PointerEvent, item: RoomItem) {
		if (!dragState || dragState.id !== item.id) return;
		const moved = dragState.moved;
		dragState = null;
		if (moved) {
			roomPrefs.positions[item.id] = { x: item.x, y: item.y, rot: item.rot, z: item.z };
			saveRoomPrefs();
			return;
		}
		item.useCount = (roomPrefs.counts[item.id] ?? item.useCount) + 1;
		roomPrefs.counts[item.id] = item.useCount;
		roomPrefs.positions[item.id] = { x: item.x, y: item.y, rot: item.rot, z: item.z };
		saveRoomPrefs();
		roomItems = [...roomItems];
		if (item.href) window.location.href = item.href;
	}

	async function submitIdea(e: SubmitEvent) {
		e.preventDefault();
		const text = ideaText.trim();
		if (!text || sending) return;
		ideaText = "";
		pasteWarning = "";
		await tick();
		resizeTalkInput();
		if (!user) {
			talkMessage = "artirfs is at level 0 and starts talking at level 1.";
			return;
		}
		sending = true;
		try {
			const res = await fetch("/api/ideas", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ message: text })
			});
			talkMessage = res.ok
				? "artirfs is at level 0 and starts talking at level 1. Your message is saved as an idea."
				: "could not save the idea — please try again";
		} catch {
			talkMessage = "could not save the idea — please try again";
		}
		sending = false;
	}

	onMount(() => {
		let dead = false;
		(async () => {
			await reloadLocalPics();
			if (dead) return;
			fmt = isTall();
			const base = itemsFor(fmt);
			items = randomizePhotos(base, poolFor(base));
			if (reduced) {
				render(false);
				markEl.classList.add("noanim");
			} else {
				start();
			}
			await tick();
			resizeTalkInput();
		})();
		addEventListener("resize", onResize);
		addEventListener("pointermove", onPointerMove, { passive: true });
		addEventListener("keydown", onKeyDown);
		addEventListener(PHOTOS_CHANGED, onPhotosChanged);
		addEventListener("storage", onStorage);
		client
			.getSession()
			.then(({ data }) => {
				user = data?.user ?? null;
			})
			.catch(() => {
				user = null;
			});
		return () => {
			dead = true;
			removeEventListener("resize", onResize);
			removeEventListener("pointermove", onPointerMove);
			removeEventListener("keydown", onKeyDown);
			removeEventListener(PHOTOS_CHANGED, onPhotosChanged);
			removeEventListener("storage", onStorage);
			if (shakeFrame) cancelAnimationFrame(shakeFrame);
			if (edgeTimer) clearTimeout(edgeTimer);
			if (pasteTimer) clearTimeout(pasteTimer);
			localPics.forEach((pic) => URL.revokeObjectURL(pic.url));
		};
	});
</script>

<svelte:head>
	<style>
		:root {
			--paper: #000000;
			--ink: #ffffff;
			--drawing-invert: 1;
			--site-edge: clamp(16px, 3vw, 44px);
		}
		html,
		body {
			background: var(--paper);
			height: 100%;
			overflow: hidden;
		}
		#stage {
			position: fixed;
			inset: 0;
			z-index: 1;
			overflow: hidden;
			perspective: 1000px;
			perspective-origin: 50% 48%;
		}
		.it {
			position: absolute;
			pointer-events: none;
			user-select: none;
			-webkit-user-select: none;
			opacity: 1;
			transform: translate3d(var(--shx, 0px), var(--shy, 0px), 0px) rotate(var(--shr, 0deg));
			transition: opacity 0.5s ease;
			will-change: transform;
		}
		@media (hover: hover) and (pointer: fine) {
			.it {
				pointer-events: auto;
				cursor: default;
			}
		}
		.it .clip {
			transition:
				transform 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				box-shadow 0.55s cubic-bezier(0.2, 0.7, 0.2, 1);
			transform-origin: 50% 50%;
			position: absolute;
			inset: 0;
			overflow: hidden;
		}
		.it.hot .clip {
			transform: scale(1.03);
			box-shadow: 0 18px 34px -22px rgba(0, 0, 0, 0.42);
		}
		.it.dr .clip {
			background: none;
			box-shadow: none !important;
		}
		.it.dr {
			pointer-events: none !important;
		}
		.it.dr img {
			filter: invert(var(--drawing-invert, 1));
		}
		.it img {
			position: absolute;
			display: block;
			max-width: none;
			-webkit-user-drag: none;
		}
		.it.fly {
			animation: flyIn 0.95s cubic-bezier(0.2, 0.75, 0.25, 1) var(--d, 0s) backwards;
			animation-play-state: paused;
		}
		.ph-on .it.fly:not(.dr),
		.dr-on .it.dr.fly {
			animation-play-state: running;
		}
		@keyframes flyIn {
			0% {
				opacity: 0;
				filter: blur(4px);
				transform: translate3d(var(--tx, 0px), var(--ty, 0px), 0) scale(0.72) rotate(var(--rot, 0deg));
			}
			22% {
				opacity: 1;
			}
			76% {
				filter: none;
				transform: translate3d(0, 0, 0) scale(1.025) rotate(calc(var(--rot, 0deg) * -0.25));
			}
			84% {
				transform: translate3d(1.4px, -1px, 0) scale(1) rotate(0.55deg);
			}
			91% {
				transform: translate3d(-1px, 1px, 0) rotate(-0.38deg);
			}
			96% {
				transform: translate3d(0.5px, -0.5px, 0) rotate(0.18deg);
			}
			100% {
				opacity: 1;
				filter: none;
				transform: translate3d(0, 0, 0) scale(1) rotate(0deg);
			}
		}
		#mark {
			position: fixed;
			z-index: 950;
			left: 50%;
			top: 50%;
			width: 200px;
			aspect-ratio: 1906 / 750;
			transform: translate(-50%, -50%);
			pointer-events: none;
			opacity: 0;
			animation: write 0.75s cubic-bezier(0.3, 0.6, 0.2, 1) 0.1s forwards;
		}
		#mark.noanim {
			opacity: 1;
			animation: none;
		}
		@keyframes write {
			0% {
				opacity: 0;
				filter: blur(7px);
			}
			40% {
				opacity: 0.8;
			}
			100% {
				opacity: 1;
				filter: none;
			}
		}
		#mark svg {
			display: block;
			width: 100%;
			height: 100%;
			fill: var(--ink);
		}
		.talk {
			box-sizing: border-box;
			position: fixed;
			z-index: 1000;
			left: 50%;
			top: var(--talk-top, calc(50% + 64px));
			display: flex;
			align-items: center;
			width: min(380px, calc(100vw - 48px));
			padding: 10px 22px;
			border: 1px solid rgba(255, 255, 255, 0.4);
			border-color: color-mix(in srgb, var(--ink) 30%, transparent);
			border-radius: 999px;
			background: linear-gradient(145deg, rgba(20, 20, 20, 0.5), rgba(20, 20, 20, 0.22));
			background: linear-gradient(
				145deg,
				color-mix(in srgb, var(--paper) 42%, transparent),
				color-mix(in srgb, var(--paper) 18%, transparent)
			);
			backdrop-filter: blur(26px) saturate(1.35);
			-webkit-backdrop-filter: blur(26px) saturate(1.35);
			box-shadow:
				0 1px 0 rgba(255, 255, 255, 0.35) inset,
				0 -1px 0 rgba(255, 255, 255, 0.12) inset,
				0 18px 42px -22px rgba(0, 0, 0, 0.55),
				0 3px 10px -5px rgba(0, 0, 0, 0.3);
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			transform: translateX(-50%) perspective(700px) rotateX(2deg);
			transform-origin: 50% 50%;
			transition:
				top 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				transform 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				width 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				padding 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				min-height 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				border-radius 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				box-shadow 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				background 0.35s ease;
		}
		.talk.expanded {
			top: var(--talk-top, calc(50% + 64px));
			transform: translateX(-50%) perspective(700px) rotateX(0deg);
			width: var(--talk-expanded-width, min(860px, calc(100vw - 48px)));
			max-width: calc(100vw - 32px);
			min-height: 58px;
			padding: 16px 26px;
			border-radius: 26px;
			background: linear-gradient(145deg, rgba(20, 20, 20, 0.58), rgba(20, 20, 20, 0.3));
			background: linear-gradient(
				145deg,
				color-mix(in srgb, var(--paper) 55%, transparent),
				color-mix(in srgb, var(--paper) 28%, transparent)
			);
			box-shadow:
				0 1px 0 rgba(255, 255, 255, 0.4) inset,
				0 -1px 0 rgba(255, 255, 255, 0.12) inset,
				0 30px 70px -28px rgba(0, 0, 0, 0.6),
				0 8px 18px -8px rgba(0, 0, 0, 0.3);
		}
		.talk textarea {
			flex: 1;
			min-width: 0;
			border: 0;
			outline: none;
			background: transparent;
			font: inherit;
			font-size: 13px;
			line-height: 1.45;
			color: var(--ink);
			padding: 0;
			margin: 0;
			resize: none;
			overflow-x: hidden;
			overflow-y: auto;
			white-space: pre-wrap;
			overflow-wrap: anywhere;
			max-height: min(42vh, 360px);
		}
		.talk textarea::placeholder {
			color: var(--ink);
			opacity: 1;
		}
		.talk.expanded textarea {
			font-size: 16px;
		}
		.talk-note {
			box-sizing: border-box;
			position: fixed;
			z-index: 1000;
			left: 50%;
			transform: translateX(-50%);
			width: min(420px, calc(100vw - 48px));
			text-align: center;
			margin: 0;
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			font-size: 13px;
			color: var(--ink);
			opacity: 0.8;
		}
		.site-links {
			position: fixed;
			z-index: 1200;
			left: var(--site-edge);
			bottom: calc(var(--site-edge) + env(safe-area-inset-bottom, 0px));
			display: flex;
			align-items: center;
			gap: 8px;
			padding: 0;
			border: 0;
			border-radius: 0;
			background: none;
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
			box-shadow: none;
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			font-size: 12px;
			color: var(--ink);
			transform: none;
			white-space: nowrap;
		}
		.site-links a {
			color: var(--ink);
			text-decoration: none;
			font-weight: 400;
		}
		.site-links a:hover {
			text-decoration: underline;
			text-underline-offset: 3px;
		}
		.site-links .dot {
			opacity: 0.45;
		}
		@media (max-width: 520px) {
			.site-links {
				gap: 5px;
				font-size: 11px;
			}
		}
		.room-space-bg {
			position: fixed;
			inset: 0;
			z-index: 0;
			pointer-events: none;
			opacity: 0;
			overflow: hidden;
			transition: opacity 0.9s ease;
			background: radial-gradient(
				ellipse at 50% 45%,
				color-mix(in srgb, var(--ink) 10%, var(--paper)) 0%,
				color-mix(in srgb, var(--ink) 3%, var(--paper)) 50%,
				var(--paper) 100%
			);
			box-shadow: inset 0 0 190px 50px color-mix(in srgb, var(--paper) 86%, transparent);
		}
		.room-space-bg.on {
			opacity: 1;
		}
		.room-space-bg::before,
		.room-space-bg::after {
			content: "";
			position: absolute;
			left: -35%;
			right: -35%;
			background-image:
				linear-gradient(color-mix(in srgb, var(--ink) 24%, transparent) 1px, transparent 1px),
				linear-gradient(90deg, color-mix(in srgb, var(--ink) 24%, transparent) 1px, transparent 1px);
			background-size: 78px 78px;
		}
		.room-space-bg::before {
			bottom: -10%;
			height: 58%;
			transform-origin: 50% 100%;
			transform: perspective(650px) rotateX(70deg);
			opacity: 0.75;
			-webkit-mask-image: linear-gradient(to top, #000 0%, transparent 88%);
			mask-image: linear-gradient(to top, #000 0%, transparent 88%);
		}
		.room-space-bg::after {
			top: -12%;
			height: 48%;
			transform-origin: 50% 0%;
			transform: perspective(650px) rotateX(-70deg);
			opacity: 0.5;
			-webkit-mask-image: linear-gradient(to bottom, #000 0%, transparent 86%);
			mask-image: linear-gradient(to bottom, #000 0%, transparent 86%);
		}
		.room-out .it,
		.corner-out .it {
			pointer-events: none;
			transition: transform 1.65s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 0.8s ease 1s;
			transform: translate3d(var(--room-tx, 0px), var(--room-ty, 0px), var(--room-tz, 0px)) rotate(0deg);
			opacity: 0;
		}
		.it.returning {
			pointer-events: none;
			transition: transform 1.05s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 0.65s ease !important;
		}
		.corner-out .it .clip {
			box-shadow:
				0 1px 0 rgba(255, 255, 255, 0.6) inset,
				0 24px 46px -22px rgba(0, 0, 0, 0.48) !important;
		}
		.room {
			position: fixed;
			inset: 0;
			z-index: 1050;
			display: flex;
			flex-direction: column;
			overflow: hidden;
			background: radial-gradient(ellipse at 50% 42%, #fffefb 0%, #f7f5f0 42%, #d7d2ca 100%);
			box-shadow: inset 0 0 160px rgba(0, 0, 0, 0.18);
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			color: var(--ink);
			animation: roomIn 0.65s cubic-bezier(0.2, 0.7, 0.2, 1) both;
		}
		@keyframes roomIn {
			from {
				opacity: 0;
			}
			to {
				opacity: 1;
			}
		}
		.room-veil {
			position: absolute;
			inset: 0;
			z-index: 0;
			padding: 0;
			border: 0;
			background: transparent;
			cursor: default;
		}
		.room-head {
			position: relative;
			z-index: 2;
			display: flex;
			align-items: baseline;
			justify-content: space-between;
			gap: 16px;
			padding: 22px 28px 10px;
			pointer-events: none;
		}
		.room-head strong {
			font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
			font-size: 28px;
			font-weight: 400;
			margin-right: 12px;
		}
		.room-head span {
			font-size: 11px;
			color: rgba(17, 17, 17, 0.5);
		}
		.room-hint {
			white-space: nowrap;
		}
		.room-space {
			position: relative;
			z-index: 1;
			flex: 1;
			overflow: hidden;
			pointer-events: none;
		}
		.room-item {
			position: absolute;
			pointer-events: auto;
			width: min(230px, 36vw);
			padding: 14px 15px 13px;
			border: 1px solid rgba(255, 255, 255, 0.8);
			border-radius: 16px;
			background: rgba(255, 255, 255, 0.76);
			backdrop-filter: blur(18px) saturate(1.15);
			-webkit-backdrop-filter: blur(18px) saturate(1.15);
			box-shadow:
				0 1px 0 rgba(255, 255, 255, 0.9) inset,
				0 22px 46px -26px rgba(0, 0, 0, 0.5);
			transform: translate(-50%, -50%) rotate(var(--rot, 0deg)) scale(var(--scale, 1));
			cursor: grab;
			user-select: none;
			touch-action: none;
			transition: box-shadow 0.25s ease;
		}
		.room-item:hover {
			box-shadow:
				0 1px 0 rgba(255, 255, 255, 0.95) inset,
				0 28px 54px -24px rgba(0, 0, 0, 0.55);
		}
		.room-item:active {
			cursor: grabbing;
		}
		.room-item h3 {
			margin: 4px 0;
			font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
			font-size: 18px;
			font-weight: 400;
			overflow-wrap: anywhere;
		}
		.room-item p {
			margin: 0;
			font-size: 11.5px;
			line-height: 1.45;
			color: rgba(17, 17, 17, 0.62);
			overflow-wrap: anywhere;
		}
		.room-kind,
		.room-use {
			display: inline-block;
			font-size: 8.5px;
			letter-spacing: 0.12em;
			text-transform: uppercase;
			color: rgba(17, 17, 17, 0.42);
		}
		.room-use {
			margin-top: 7px;
		}
		.room-item.memory {
			background: rgba(255, 250, 236, 0.82);
		}
		.room-item.profile {
			background: rgba(244, 247, 255, 0.82);
		}
		.room-empty {
			position: absolute;
			left: 50%;
			top: 48%;
			transform: translate(-50%, -50%);
			text-align: center;
			color: rgba(17, 17, 17, 0.5);
			font-size: 14px;
			line-height: 1.6;
		}
		.room-empty p {
			margin: 0;
		}
		@media (max-width: 720px) {
			.room-head {
				padding: 68px 16px 8px;
				flex-direction: column;
				gap: 4px;
			}
			.room-head strong {
				font-size: 22px;
			}
			.room-item {
				width: min(190px, 46vw);
				padding: 11px 12px;
			}
			.room-item h3 {
				font-size: 16px;
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.it {
				opacity: 1;
				transform: none !important;
			}
			.it.fly {
				animation: none !important;
			}
			.room-out .it,
			.corner-out .it {
				transform: none !important;
				opacity: 0;
				transition: opacity 0.25s ease !important;
			}
			#mark {
				opacity: 1;
				animation: none;
			}
			.talk,
			.room {
				transition: none !important;
				animation: none !important;
			}
			* {
				transition: none !important;
			}
		}
	</style>
</svelte:head>

<main>
	<div id="stage" class:room-out={roomOpen} class:corner-out={cornerOpen} aria-hidden="true" bind:this={stage} onclick={openRoom}></div>
	<div class="room-space-bg" aria-hidden="true" bind:this={roomSpaceEl}></div>
	<div id="mark" role="img" aria-label="artirfs" data-artirfs-id="mark" bind:this={markEl}>
		<svg viewBox="0 0 1906 750" aria-hidden="true">
			<g transform="translate(0,750) scale(0.1,-0.1)"><path d={WORDMARK_PATH} /></g>
		</svg>
	</div>
	<form class="talk" class:expanded={talkFocused || ideaText.length > 0} data-artirfs-id="talk" bind:this={talkEl} onsubmit={submitIdea}>
			<textarea
			bind:this={talkInputEl}
			bind:value={ideaText}
			rows="1"
			maxlength="2000"
			placeholder="talk to artirfs"
			autocomplete="off"
			aria-label="talk to artirfs"
			oninput={resizeTalkInput}
			onbeforeinput={blockTalkBeforeInput}
			onpaste={blockTalkPaste}
			ondragover={blockTalkDrop}
			ondrop={blockTalkDrop}
			onkeydown={onTalkKeydown}
			onfocus={() => (talkFocused = true)}
			onblur={() => (talkFocused = false)}
		></textarea>
	</form>
	{#if pasteWarning || talkMessage}
		<p class="talk-note" role="status" bind:this={noteEl}>{pasteWarning || talkMessage}</p>
	{/if}
	<nav class="site-links" aria-label="site links" data-artirfs-id="legal">
		<a href="/legal">Legal</a><span class="dot" aria-hidden="true">·</span>
		<a href="/security">Security</a><span class="dot" aria-hidden="true">·</span>
		<a href="/status">Status</a><span class="dot" aria-hidden="true">·</span>
		<a href="/download">Download</a>
	</nav>

	{#if roomOpen && user}
		<section class="room" aria-label="your room">
			<button type="button" class="room-veil" aria-label="close room" onclick={closeRoom}></button>
			<header class="room-head">
				<div>
					<strong>your room</strong>
					<span>most-used come forward first — a made-up rule by Yagiz; make your own rule by telling the creator</span>
				</div>
				<span class="room-hint">click empty space or Esc to go back</span>
			</header>
			<div class="room-space">
				{#if roomLoading}
					<p class="room-empty">opening your room…</p>
				{:else if roomItems.length === 0}
					<div class="room-empty">
						<p>your room is yours.</p>
						<p>talk to the teacher and what you make will live here.</p>
					</div>
				{/if}
				{#each roomItems as item (item.id)}
					<article
						class="room-item {item.kind}"
						style={roomCardStyle(item)}
						onpointerdown={(e) => dragStart(e, item)}
						onpointermove={(e) => dragMove(e, item)}
						onpointerup={(e) => dragEnd(e, item)}
						onpointercancel={(e) => dragEnd(e, item)}
					>
						<span class="room-kind">{item.kind}</span>
						<h3>{item.title}</h3>
						<p>{item.subtitle}</p>
						{#if item.useCount > 0}<span class="room-use">used {item.useCount}×</span>{/if}
					</article>
				{/each}
			</div>
		</section>
	{/if}
</main>

