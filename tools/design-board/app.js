(() => {
	const PAGES = [
		{ id: "home", title: "home", route: "/" },
		{ id: "chat", title: "chat", route: "/chat" },
		{ id: "paper", title: "paper", route: "/paper" },
		{ id: "calculator", title: "calculator", route: "/calculator" },
		{ id: "docs", title: "docs", route: "/docs" },
		{ id: "download", title: "download", route: "/download" },
		{ id: "auth", title: "auth", route: "/auth" },
		{ id: "circle", title: "circle", route: "/circle" },
		{ id: "artifacts", title: "artifacts", route: "/artifacts" },
		{ id: "vault", title: "vault", route: "/vault" }
	];
	const STORAGE_KEY = "artirfs.designboard.v1";
	const $ = (id) => document.getElementById(id);

	let state = {
		version: 1,
		currentPage: "home",
		viewport: "desktop",
		zoom: null,
		annotations: {}
	};
	let tool = "interact";
	let color = "#000000";
	let stroke = 4;
	let activeShape = null;
	let pointerDown = false;
	let undoStack = [];
	let redoStack = [];
	let editingId = null;
	let editingKey = null;
	let pendingPoint = null;
	let toastTimer = null;
	let syncTimer = null;
	let pageVersions = {};
	let currentImageVersion = null;
	let chatLoading = false;
	let chatLoaded = false;
	let chatScrolledOnce = false;
	const RESET_KEY = "artirfs.designboard.resetAt.v1";
	let lastSeenResetAt = null;

	const img = $("page-image");
	const canvas = $("draw-canvas");
	const ctx = canvas.getContext("2d");
	const imageWrap = $("image-wrap");
	const boardScroll = $("board-scroll");
	const pinsEl = $("pins");

	function annoKey(page = state.currentPage, viewport = state.viewport) {
		return `${page}:${viewport}`;
	}
	function getAnno(page = state.currentPage, viewport = state.viewport) {
		const key = annoKey(page, viewport);
		if (!state.annotations[key]) state.annotations[key] = { shapes: [], postcards: [] };
		if (!Array.isArray(state.annotations[key].shapes)) state.annotations[key].shapes = [];
		if (!Array.isArray(state.annotations[key].postcards)) state.annotations[key].postcards = [];
		return state.annotations[key];
	}
	function pageInfo(id) {
		return PAGES.find((p) => p.id === id) ?? PAGES[0];
	}
	function save() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
		} catch {
			/* file:// or blocked storage */
		}
		scheduleServerSync("user");
	}

	function scheduleServerSync(source = "user") {
		if (syncTimer) clearTimeout(syncTimer);
		syncTimer = setTimeout(() => {
			void syncStateToServer(source);
		}, 350);
	}

	async function syncStateToServer(source = "user") {
		try {
			const res = await fetch("/api/state", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					state,
					currentPage: state.currentPage,
					viewport: state.viewport,
					source,
					savedAt: new Date().toISOString()
				})
			});
			if (res.ok) setSyncStatus(`notes live-saved ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
			return res.ok;
		} catch {
			return false;
		}
	}

	function hasAnnotations(snapshot) {
		return Object.values(snapshot?.annotations || {}).some(
			(anno) => (Array.isArray(anno?.postcards) && anno.postcards.length > 0) || (Array.isArray(anno?.shapes) && anno.shapes.length > 0)
		);
	}

	async function restoreStateFromServer() {
		if (hasAnnotations(state)) return false;
		try {
			const res = await fetch("/api/state", { cache: "no-store" });
			if (!res.ok) return false;
			const payload = await res.json();
			const saved = payload?.state;
			if (!saved || !saved.annotations || !hasAnnotations(saved)) return false;
			state = {
				version: 1,
				currentPage: PAGES.some((p) => p.id === saved.currentPage) ? saved.currentPage : "home",
				viewport: saved.viewport === "mobile" ? "mobile" : "desktop",
				zoom: typeof saved.zoom === "number" ? saved.zoom : null,
				annotations: saved.annotations
			};
			try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
			return true;
		} catch {
			return false;
		}
	}

	function applyServerReset(serverResetAt, notify = true) {
		if (!serverResetAt) return false;
		let stored = null;
		try { stored = localStorage.getItem(RESET_KEY); } catch {}
		if (stored === serverResetAt) {
			lastSeenResetAt = serverResetAt;
			return false;
		}
		const hadContent = hasAnnotations(state);
		if (stored === null && !hadContent) {
			try { localStorage.setItem(RESET_KEY, serverResetAt); } catch {}
			lastSeenResetAt = serverResetAt;
			return false;
		}
		state = {
			version: 1,
			currentPage: state.currentPage || "home",
			viewport: state.viewport === "mobile" ? "mobile" : "desktop",
			zoom: null,
			annotations: {}
		};
		undoStack = [];
		redoStack = [];
		activeShape = null;
		lastSeenResetAt = serverResetAt;
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
			localStorage.setItem(RESET_KEY, serverResetAt);
		} catch {}
		hideModal();
		renderSidebar();
		updateHistoryButtons();
		refreshCurrent();
		if (notify && hadContent) toast("fresh canvas — previous drawings cleared.");
		return true;
	}

	async function syncResetFromServer() {
		try {
			const res = await fetch("/api/status", { cache: "no-store" });
			if (!res.ok) return;
			const data = await res.json();
			if (data.resetAt) applyServerReset(data.resetAt, false);
		} catch {
			/* offline */
		}
	}

	function setSyncStatus(text) {
		const el = $("sync-status");
		if (el) el.textContent = text;
	}

	async function pollStatus() {
		try {
			const res = await fetch("/api/status", { cache: "no-store" });
			if (!res.ok) return;
			const data = await res.json();
			pageVersions = data.pageVersions || {};
			if (data.resetAt) applyServerReset(data.resetAt, true);
			if (data.capturing) setSyncStatus("capturing newest live version…");
			else if (data.captureError) setSyncStatus("capture warning — check last-capture.log");
			else if (data.lastCapture) setSyncStatus(`newest version synced ${new Date(data.lastCapture).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
			const key = `${state.viewport}-${state.currentPage}`;
			const ver = pageVersions[key];
			if (ver && ver !== currentImageVersion && currentImageVersion !== null) {
				currentImageVersion = ver;
				loadPage();
				toast("newest live version loaded.");
			} else if (ver && currentImageVersion === null) {
				currentImageVersion = ver;
			}
		} catch {
			setSyncStatus("board server offline");
		}
	}
	function load() {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (!raw) return;
			const parsed = JSON.parse(raw);
			if (!parsed || typeof parsed !== "object") return;
			state = {
				version: 1,
				currentPage: PAGES.some((p) => p.id === parsed.currentPage) ? parsed.currentPage : "home",
				viewport: parsed.viewport === "mobile" ? "mobile" : "desktop",
				zoom: typeof parsed.zoom === "number" ? parsed.zoom : null,
				annotations: parsed.annotations && typeof parsed.annotations === "object" ? parsed.annotations : {}
			};
		} catch {
			/* ignore corrupted storage */
		}
	}
	function pushHistory() {
		undoStack.push(JSON.stringify(state.annotations));
		if (undoStack.length > 60) undoStack.shift();
		redoStack = [];
		updateHistoryButtons();
	}
	function updateHistoryButtons() {
		$("btn-undo").disabled = undoStack.length === 0;
		$("btn-redo").disabled = redoStack.length === 0;
	}
	function undo() {
		if (!undoStack.length) return;
		redoStack.push(JSON.stringify(state.annotations));
		state.annotations = JSON.parse(undoStack.pop());
		save();
		refreshCurrent();
	}
	function redo() {
		if (!redoStack.length) return;
		undoStack.push(JSON.stringify(state.annotations));
		state.annotations = JSON.parse(redoStack.pop());
		save();
		refreshCurrent();
	}
	function toast(message) {
		const el = $("toast");
		el.textContent = message;
		el.classList.remove("hidden");
		if (toastTimer) clearTimeout(toastTimer);
		toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
	}

	function renderSidebar() {
		const list = $("page-list");
		list.innerHTML = "";
		for (const page of PAGES) {
			const b = document.createElement("button");
			b.type = "button";
			b.textContent = page.title;
			b.classList.toggle("on", page.id === state.currentPage);
			b.onclick = () => {
				state.currentPage = page.id;
				state.zoom = null;
				save();
				renderSidebar();
				loadPage();
			};
			list.appendChild(b);
		}
		const vpButtons = document.querySelectorAll("#viewport-toggle button");
		vpButtons.forEach((b) => b.classList.toggle("on", b.dataset.viewport === state.viewport));
		renderPostcardList();
	}
	function renderPostcardList() {
		const list = $("postcard-list");
		list.innerHTML = "";
		let n = 0;
		for (const page of PAGES) {
			for (const viewport of ["desktop", "mobile"]) {
				const anno = state.annotations[annoKey(page.id, viewport)];
				if (!anno) continue;
				anno.postcards.forEach((p) => {
					n++;
					const b = document.createElement("button");
					b.type = "button";
					b.className = "postcard-item";
					b.innerHTML = `<span class="num">${n}</span><span class="txt">${escapeHtml(p.title || p.text || "postcard")}<small>${page.title} · ${viewport}</small></span>`;
					b.onclick = () => {
						state.currentPage = page.id;
						state.viewport = viewport;
						state.zoom = null;
						renderSidebar();
						loadPage();
						setTimeout(() => openModal(p.id, annoKey(page.id, viewport)), 80);
					};
					list.appendChild(b);
				});
			}
		}
		if (!n) {
			const p = document.createElement("p");
			p.className = "hint";
			p.textContent = "no note stickers yet.";
			list.appendChild(p);
		}
	}
	function escapeHtml(s) {
		return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
	}

	function loadPage() {
		const page = pageInfo(state.currentPage);
		$("page-title").textContent = page.title;
		const live = $("live-link");
		live.href = `https://artirfs.com${page.route}`;
		renderPins();
		const imgKey = `${state.viewport}-${page.id}`;
		const ver = pageVersions[imgKey];
		if (ver) currentImageVersion = ver;
		const liveFrame = $("live-frame");
		if (liveFrame) {
			const version = ver ?? Date.now();
			liveFrame.src = `https://artirfs.com${page.route}${page.route.includes("?") ? "&" : "?"}board=${encodeURIComponent(version)}`;
		}
		const src = `./pages/${imgKey}.png?t=${ver ?? Date.now()}`;
		img.onload = () => {
			if (state.zoom === null) {
				const fit = Math.floor(((boardScroll.clientWidth - 64) / img.naturalWidth) * 100);
				state.zoom = Math.max(40, Math.min(120, fit || 100));
				save();
			}
			applyZoom();
			resizeCanvas();
			layoutLiveFrame();
			renderPins();
			redraw();
		};
		img.src = src;
	}
	function layoutLiveFrame() {
		const frame = $("live-frame");
		if (!frame || !img.naturalWidth || !img.naturalHeight) return;
		const wrapW = imageWrap.getBoundingClientRect().width || img.naturalWidth;
		const scale = wrapW / img.naturalWidth;
		frame.style.width = `${img.naturalWidth}px`;
		frame.style.height = `${img.naturalHeight}px`;
		frame.style.transform = `scale(${scale})`;
		imageWrap.style.height = `${Math.round(img.naturalHeight * scale)}px`;
	}
	function applyZoom() {
		const zoom = state.zoom ?? 100;
		const w = Math.max(120, Math.round((img.naturalWidth || 1000) * (zoom / 100)));
		imageWrap.style.width = `${w}px`;
		$("zoom-label").textContent = `${zoom}%`;
		layoutLiveFrame();
	}
	function setZoom(next) {
		state.zoom = Math.max(30, Math.min(300, Math.round(next)));
		save();
		applyZoom();
	}
	function resizeCanvas() {
		canvas.width = img.naturalWidth || 1000;
		canvas.height = img.naturalHeight || 1000;
		renderPins();
		redraw();
	}
	function refreshCurrent() {
		const anno = getAnno();
		if (editingId && !anno.postcards.some((p) => p.id === editingId)) editingId = null;
		renderPins();
		redraw();
		renderPostcardList();
		updateHistoryButtons();
	}

	function drawShape(c, shape, width, height) {
		c.save();
		c.strokeStyle = shape.color;
		c.fillStyle = shape.color;
		c.lineCap = "round";
		c.lineJoin = "round";
		c.lineWidth = Math.max(1, (shape.width || 0.004) * width);
		if (shape.type === "eraser") {
			if (!shape.points?.length) { c.restore(); return; }
			c.globalCompositeOperation = "destination-out";
			c.lineWidth = Math.max(6, (shape.width || 0.004) * width * 2.2);
			c.beginPath();
			c.moveTo(shape.points[0].x * width, shape.points[0].y * height);
			for (let i = 1; i < shape.points.length; i++) c.lineTo(shape.points[i].x * width, shape.points[i].y * height);
			c.stroke();
			c.restore();
			return;
		}
		if (shape.type === "pencil") {
			if (!shape.points?.length) { c.restore(); return; }
			c.beginPath();
			c.moveTo(shape.points[0].x * width, shape.points[0].y * height);
			for (let i = 1; i < shape.points.length; i++) c.lineTo(shape.points[i].x * width, shape.points[i].y * height);
			c.stroke();
		} else if (shape.type === "rect") {
			const x1 = shape.x1 * width, y1 = shape.y1 * height, x2 = shape.x2 * width, y2 = shape.y2 * height;
			c.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
		} else if (shape.type === "line" || shape.type === "arrow") {
			const x1 = shape.x1 * width, y1 = shape.y1 * height, x2 = shape.x2 * width, y2 = shape.y2 * height;
			c.beginPath();
			c.moveTo(x1, y1);
			c.lineTo(x2, y2);
			c.stroke();
			if (shape.type === "arrow") {
				const angle = Math.atan2(y2 - y1, x2 - x1);
				const head = Math.max(10, c.lineWidth * 4);
				c.beginPath();
				c.moveTo(x2, y2);
				c.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
				c.moveTo(x2, y2);
				c.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
				c.stroke();
			}
		} else if (shape.type === "circle") {
			const x1 = shape.x1 * width, y1 = shape.y1 * height, x2 = shape.x2 * width, y2 = shape.y2 * height;
			const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
			c.beginPath();
			c.ellipse(cx, cy, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
			c.stroke();
		}
		c.restore();
	}
	function redraw() {
		if (!canvas.width || !canvas.height) return;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		const anno = getAnno();
		for (const shape of anno.shapes) drawShape(ctx, shape, canvas.width, canvas.height);
		if (activeShape) drawShape(ctx, activeShape, canvas.width, canvas.height);
	}
	function renderPins() {
		pinsEl.innerHTML = "";
		const anno = getAnno();
		anno.postcards.forEach((p, index) => {
			const b = document.createElement("button");
			b.type = "button";
			b.className = "pin";
			b.textContent = String(index + 1);
			b.style.left = `${p.x * 100}%`;
			b.style.top = `${p.y * 100}%`;
			b.title = p.title || p.text || "postcard";
			b.onclick = (e) => {
				e.stopPropagation();
				openModal(p.id, annoKey());
			};
			pinsEl.appendChild(b);
		});
	}
	function pointFromEvent(e) {
		const rect = canvas.getBoundingClientRect();
		return {
			x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
			y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
		};
	}
	function normStroke() {
		const rect = canvas.getBoundingClientRect();
		return Math.max(0.0008, stroke / Math.max(1, rect.width));
	}

	canvas.addEventListener("pointerdown", (e) => {
		if (e.button !== 0) return;
		if (tool === "interact") return;
		const p = pointFromEvent(e);
		if (tool === "postcard") {
			createPostcardAt(p);
			return;
		}
		pointerDown = true;
		try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic/older pointer */ }
		activeShape = {
			id: crypto.randomUUID?.() ?? String(Date.now()),
			type: tool,
			color,
			width: normStroke(),
			...(tool === "pencil" || tool === "eraser" ? { points: [p] } : { x1: p.x, y1: p.y, x2: p.x, y2: p.y })
		};
		redraw();
	});
	canvas.addEventListener("pointermove", (e) => {
		if (!activeShape || !pointerDown) return;
		const p = pointFromEvent(e);
		if (activeShape.type === "pencil" || activeShape.type === "eraser") activeShape.points.push(p);
		else {
			activeShape.x2 = p.x;
			activeShape.y2 = p.y;
		}
		setPaintStatus(`${TOOL_LABELS[tool] || tool} · x ${(p.x * 100).toFixed(0)}% y ${(p.y * 100).toFixed(0)}%`);
		redraw();
	});
	function finishShape(e) {
		if (!activeShape || !pointerDown) return;
		pointerDown = false;
		try { canvas.releasePointerCapture(e.pointerId); } catch {}
		const shape = activeShape;
		activeShape = null;
		const tiny = shape.type === "pencil" || shape.type === "eraser"
			? shape.points.length < 2
			: Math.hypot((shape.x2 - shape.x1), (shape.y2 - shape.y1)) < 0.004;
		if (tiny) {
			if (shape.type === "pencil" || shape.type === "eraser") {
				shape.points.push({ x: shape.points[0].x + 0.001, y: shape.points[0].y + 0.001 });
			} else {
				shape.x2 = shape.x1 + 0.02;
				shape.y2 = shape.y1;
			}
		}
		pushHistory();
		getAnno().shapes.push(shape);
		save();
		redraw();
	}
	canvas.addEventListener("pointerup", finishShape);
	canvas.addEventListener("pointercancel", finishShape);

	function createPostcardAt(point) {
		pendingPoint = point;
		editingId = null;
		editingKey = annoKey();
		$("postcard-modal-title").textContent = "new note sticker";
		$("postcard-title").value = "";
		$("postcard-text").value = "";
		$("postcard-delete").style.display = "none";
		$("postcard-modal").classList.remove("hidden");
		setTimeout(() => $("postcard-title").focus(), 40);
	}
	function openModal(id, key) {
		const anno = state.annotations[key];
		const p = anno?.postcards?.find((x) => x.id === id);
		if (!p) return;
		editingId = id;
		editingKey = key;
		pendingPoint = null;
		$("postcard-modal-title").textContent = "edit note sticker";
		$("postcard-title").value = p.title || "";
		$("postcard-text").value = p.text || "";
		$("postcard-delete").style.display = "";
		$("postcard-modal").classList.remove("hidden");
		setTimeout(() => $("postcard-title").focus(), 40);
	}
	function hideModal() {
		$("postcard-modal").classList.add("hidden");
		editingId = null;
		editingKey = null;
		pendingPoint = null;
	}
	function savePostcard() {
		const title = $("postcard-title").value.trim();
		const text = $("postcard-text").value.trim();
		if (!title && !text) {
			toast("write a title or a note first.");
			return;
		}
		pushHistory();
		const page = state.currentPage;
		const viewport = state.viewport;
		const key = editingKey || annoKey(page, viewport);
		if (!state.annotations[key]) state.annotations[key] = { shapes: [], postcards: [] };
		const anno = state.annotations[key];
		if (editingId) {
			const p = anno.postcards.find((x) => x.id === editingId);
			if (p) {
				p.title = title;
				p.text = text;
			}
		} else {
			const point = pendingPoint || { x: 0.5, y: 0.5 };
			anno.postcards.push({
				id: crypto.randomUUID?.() ?? String(Date.now()),
				x: point.x,
				y: point.y,
				title,
				text,
				createdAt: new Date().toISOString()
			});
		}
		save();
		hideModal();
		renderPins();
		renderPostcardList();
		toast("note sticker saved.");
	}
	function deletePostcard() {
		if (!editingId || !editingKey) return;
		pushHistory();
		const anno = state.annotations[editingKey];
		if (anno) anno.postcards = anno.postcards.filter((p) => p.id !== editingId);
		save();
		hideModal();
		renderPins();
		renderPostcardList();
		toast("note sticker deleted.");
	}

	// UI wiring
	const TOOL_LABELS = { interact: "test live", pencil: "pencil", eraser: "eraser", line: "line", rect: "rectangle", circle: "ellipse", arrow: "arrow", postcard: "text / note" };
	const TOOL_KEYS = { v: "interact", p: "pencil", e: "eraser", l: "line", r: "rect", o: "circle", a: "arrow", t: "postcard" };
	function setPaintStatus(text) {
		const el = $("paint-status");
		if (el) el.textContent = text;
	}
	function selectTool(next) {
		if (!Object.prototype.hasOwnProperty.call(TOOL_LABELS, next)) return;
		tool = next;
		document.querySelectorAll("#tool-buttons button").forEach((x) => x.classList.toggle("on", x.dataset.tool === next));
		const live = next === "interact";
		const wrap = $("image-wrap");
		if (wrap) wrap.classList.toggle("live-mode", live);
		const frame = $("live-frame");
		if (frame) frame.style.pointerEvents = live ? "auto" : "none";
		const c = $("draw-canvas");
		if (c) c.style.pointerEvents = live ? "none" : "auto";
		setPaintStatus(live ? "test live · press buttons, move, click the real page" : `${TOOL_LABELS[next]} · ready`);
	}
	document.querySelectorAll("#tool-buttons button").forEach((b) => {
		b.onclick = () => selectTool(b.dataset.tool);
	});
	window.addEventListener("keydown", (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const tag = (e.target && e.target.tagName) || "";
		if (tag === "INPUT" || tag === "TEXTAREA") return;
		if (e.key === "Escape") {
			hideModal();
			return;
		}
		const next = TOOL_KEYS[e.key.toLowerCase()];
		if (next) selectTool(next);
	});
	document.querySelectorAll("#palette button").forEach((b) => {
		b.onclick = () => {
			color = b.dataset.color;
			document.querySelectorAll("#palette button").forEach((x) => x.classList.toggle("on", x === b));
		};
	});
	$("stroke-size").oninput = (e) => { stroke = Number(e.target.value); };
	document.querySelectorAll("#viewport-toggle button").forEach((b) => {
		b.onclick = () => {
			state.viewport = b.dataset.viewport;
			state.zoom = null;
			save();
			renderSidebar();
			loadPage();
		};
	});
	$("zoom-in").onclick = () => setZoom((state.zoom ?? 100) + 10);
	$("zoom-out").onclick = () => setZoom((state.zoom ?? 100) - 10);
	$("zoom-fit").onclick = () => { state.zoom = null; save(); loadPage(); };
	$("btn-undo").onclick = undo;
	$("btn-redo").onclick = redo;
	$("btn-clear-page").onclick = () => {
		if (!confirm("clear all drawings and postcards on this page/view?")) return;
		pushHistory();
		state.annotations[annoKey()] = { shapes: [], postcards: [] };
		save();
		refreshCurrent();
		toast("page cleared.");
	};
	$("postcard-save").onclick = savePostcard;
	$("postcard-delete").onclick = deletePostcard;
	$("postcard-cancel").onclick = hideModal;
	$("postcard-cancel-x").onclick = hideModal;
	$("btn-json").onclick = () => {
		const payload = {
			app: "artirfs-design-board",
			version: 1,
			exportedAt: new Date().toISOString(),
			baseUrl: "https://artirfs.com",
			pages: PAGES,
			currentPage: state.currentPage,
			viewport: state.viewport,
			zoom: state.zoom,
			annotations: state.annotations,
			note: "All coordinates are normalized 0..1 relative to the page screenshot (page:viewport keys)."
		};
		downloadBlob(JSON.stringify(payload, null, 2), "application/json", `artirfs-design-${stamp()}.json`);
	};
	$("btn-md").onclick = () => {
		const lines = [`# artirfs design board notes`, "", `exported: ${new Date().toISOString()}`, ""];
		for (const page of PAGES) {
			for (const viewport of ["desktop", "mobile"]) {
				const anno = state.annotations[annoKey(page.id, viewport)];
				if (!anno || (!anno.postcards.length && !anno.shapes.length)) continue;
				lines.push(`## ${page.title} (${viewport})`, "");
				anno.postcards.forEach((p, i) => {
					lines.push(`### postcard ${i + 1}: ${p.title || "(no title)"}`, "", p.text || "", "");
				});
				lines.push(`- drawings: ${anno.shapes.length}`, "");
			}
		}
		downloadBlob(lines.join("\n"), "text/markdown", `artirfs-design-notes-${stamp()}.md`);
	};
	$("btn-import").onclick = () => $("file-import").click();
	$("file-import").onchange = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		try {
			const parsed = JSON.parse(await file.text());
			if (!parsed || typeof parsed !== "object" || !parsed.annotations) throw new Error("not an artirfs design board file");
			state = {
				version: 1,
				currentPage: PAGES.some((p) => p.id === parsed.currentPage) ? parsed.currentPage : "home",
				viewport: parsed.viewport === "mobile" ? "mobile" : "desktop",
				zoom: typeof parsed.zoom === "number" ? parsed.zoom : null,
				annotations: parsed.annotations
			};
			undoStack = [];
			redoStack = [];
			save();
			renderSidebar();
			loadPage();
			toast("project loaded.");
		} catch (err) {
			toast(err instanceof Error ? err.message : "could not load project");
		}
		e.target.value = "";
	};
	$("btn-png").onclick = exportPng;

	function downloadBlob(content, type, filename) {
		const blob = new Blob([content], { type });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1500);
	}
	function stamp() {
		const d = new Date();
		const pad = (n) => String(n).padStart(2, "0");
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
	}
	function exportPng() {
		if (!img.complete || !img.naturalWidth) return;
		const anno = getAnno();
		const noteLines = anno.postcards.map((p, i) => `${i + 1}. ${p.title || "postcard"}${p.text ? " — " + p.text : ""}`);
		const noteH = noteLines.length ? 24 + noteLines.length * 22 : 0;
		const out = document.createElement("canvas");
		out.width = img.naturalWidth;
		out.height = img.naturalHeight + noteH;
		const c = out.getContext("2d");
		c.drawImage(img, 0, 0);
		const layer = document.createElement("canvas");
		layer.width = img.naturalWidth;
		layer.height = img.naturalHeight;
		const lc = layer.getContext("2d");
		for (const shape of anno.shapes) drawShape(lc, shape, img.naturalWidth, img.naturalHeight);
		c.drawImage(layer, 0, 0);
		anno.postcards.forEach((p, i) => {
			const x = p.x * img.naturalWidth, y = p.y * img.naturalHeight;
			c.beginPath();
			c.arc(x, y, 16, 0, Math.PI * 2);
			c.fillStyle = "#e11d48";
			c.fill();
			c.lineWidth = 3;
			c.strokeStyle = "#fff";
			c.stroke();
			c.fillStyle = "#fff";
			c.font = "bold 16px ui-sans-serif, system-ui, sans-serif";
			c.textAlign = "center";
			c.textBaseline = "middle";
			c.fillText(String(i + 1), x, y + 1);
		});
		if (noteH) {
			c.fillStyle = "#ffffff";
			c.fillRect(0, img.naturalHeight, img.naturalWidth, noteH);
			c.fillStyle = "#111";
			c.font = "16px ui-sans-serif, system-ui, sans-serif";
			c.textAlign = "left";
			c.textBaseline = "top";
			noteLines.forEach((line, i) => {
				c.fillText(line.slice(0, 160), 16, img.naturalHeight + 16 + i * 22);
			});
		}
		out.toBlob((blob) => {
			if (!blob) return;
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `artirfs-design-${state.currentPage}-${state.viewport}-${stamp()}.png`;
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 1500);
		}, "image/png");
	}

	let chatTimer = null;
	let chatRefreshTimer = null;

	function escapeChatText(text) {
		const div = document.createElement("div");
		div.textContent = text;
		return div.innerHTML;
	}

	function formatChatTime(ms) {
		if (!ms) return "";
		try {
			return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
		} catch {
			return "";
		}
	}

	async function loadChat(force = false) {
		if (chatLoading) return;
		if (chatLoaded && !force) return;
		chatLoading = true;
		const box = $("chat-messages");
		try {
			const res = await fetch("/api/chat", { cache: "no-store" });
			const data = await res.json();
			if (!res.ok || !data.ok) throw new Error(data.error || "could not load chat");
			const messages = data.messages || [];
			const wasAtBottom = box ? box.scrollHeight - box.scrollTop - box.clientHeight < 160 : true;
			if (box) {
				box.innerHTML = "";
				for (const msg of messages) {
					const div = document.createElement("div");
					div.className = `chat-msg ${msg.role}`;
					const meta = document.createElement("span");
					meta.className = "msg-meta";
					meta.textContent = msg.role === "user" ? "Yagiz" : "artirfs teacher";
					const time = document.createElement("span");
					time.className = "chat-time";
					time.textContent = formatChatTime(msg.time);
					meta.appendChild(time);
					const text = document.createElement("span");
					text.className = "msg-text";
					text.textContent = msg.text;
					div.appendChild(meta);
					div.appendChild(text);
					box.appendChild(div);
				}
				if (!chatScrolledOnce || wasAtBottom) {
					box.scrollTop = box.scrollHeight;
					chatScrolledOnce = true;
				}
			}
			$("chat-meta").textContent = `auto-refresh · ${data.session?.title || "current chat"} · ${messages.length} messages`;
			chatLoaded = true;
		} catch (err) {
			if (box && !chatLoaded) box.innerHTML = `<p class="hint">${escapeChatText(err instanceof Error ? err.message : "chat unavailable")}</p>`;
		} finally {
			chatLoading = false;
		}
	}

	async function refreshChatNow() {
		chatLoaded = false;
		await loadChat(true);
		$("btn-chat-refresh").classList.remove("busy");
	}

	$("btn-refresh").onclick = async () => {
		const btn = $("btn-refresh");
		btn.classList.add("busy");
		try {
			const res = await fetch("/api/refresh", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ page: state.currentPage, viewport: state.viewport })
			});
			const data = await res.json();
			toast(data.busy ? "already syncing newest live version…" : "syncing newest live version from artirfs.com…");
			setTimeout(() => btn.classList.remove("busy"), 1800);
			void pollStatus();
		} catch {
			toast("could not ask board server to refresh — run start.command");
			btn.classList.remove("busy");
		}
	};

	$("btn-go").onclick = async () => {
		const btn = $("btn-go");
		btn.classList.add("busy");
		try {
			if (syncTimer) {
				clearTimeout(syncTimer);
				syncTimer = null;
			}
			const res = await fetch("/api/go", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					state,
					currentPage: state.currentPage,
					viewport: state.viewport,
					requestedAt: new Date().toISOString()
				})
			});
			const data = await res.json();
			if (!res.ok || !data.ok) throw new Error(data.error || "could not send go");
			toast(`GO saved ${new Date(data.requestedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} — artirfs can read newest page + notes + chat`);
			setSyncStatus(`GO ${new Date(data.requestedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} — waiting for artirfs to renew`);
		} catch (err) {
			toast(err instanceof Error ? err.message : "could not send go");
		} finally {
			btn.classList.remove("busy");
		}
	};

	$("btn-chat-toggle").onclick = () => {
		const layout = document.querySelector(".layout");
		const panel = $("chat-panel");
		if (window.innerWidth <= 1100) {
			panel.classList.toggle("open");
			if (panel.classList.contains("open")) void loadChat(true);
		} else {
			layout.classList.toggle("chat-collapsed");
		}
	};

	$("btn-chat-refresh").onclick = () => {
		$("btn-chat-refresh").classList.add("busy");
		refreshChatNow();
	};

	const liveFrame = $("live-frame");
	if (liveFrame) liveFrame.addEventListener("load", () => liveFrame.classList.remove("loading"));
	selectTool(tool);
	load();
	(async () => {
		await syncResetFromServer();
		await restoreStateFromServer();
		renderSidebar();
		updateHistoryButtons();
		loadPage();
		scheduleServerSync("init");
	})();
	void pollStatus();
	void loadChat(true);
	setInterval(() => {
		if (!document.hidden) void pollStatus();
	}, 1500);
	setInterval(() => {
		if (!document.hidden) {
			chatLoaded = false;
			void loadChat(true);
		}
	}, 5000);
	window.addEventListener("focus", () => {
		void pollStatus();
		chatLoaded = false;
		void loadChat(true);
	});
	window.addEventListener("resize", () => {
		if (state.zoom === null) {
			layoutLiveFrame();
		} else {
			layoutLiveFrame();
		}
	});
})();
