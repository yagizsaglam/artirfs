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
	let tool = "pencil";
	let color = "#e11d48";
	let stroke = 4;
	let activeShape = null;
	let pointerDown = false;
	let undoStack = [];
	let redoStack = [];
	let editingId = null;
	let editingKey = null;
	let pendingPoint = null;
	let toastTimer = null;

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
		const src = `./pages/${state.viewport}-${page.id}.png`;
		img.onload = () => {
			if (state.zoom === null) {
				const fit = Math.floor(((boardScroll.clientWidth - 64) / img.naturalWidth) * 100);
				state.zoom = Math.max(40, Math.min(120, fit || 100));
				save();
			}
			applyZoom();
			resizeCanvas();
			renderPins();
			redraw();
		};
		img.src = src;
	}
	function applyZoom() {
		const zoom = state.zoom ?? 100;
		const w = Math.max(120, Math.round((img.naturalWidth || 1000) * (zoom / 100)));
		imageWrap.style.width = `${w}px`;
		$("zoom-label").textContent = `${zoom}%`;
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
		if (shape.type === "pencil") {
			if (!shape.points?.length) { c.restore(); return; }
			c.beginPath();
			c.moveTo(shape.points[0].x * width, shape.points[0].y * height);
			for (let i = 1; i < shape.points.length; i++) c.lineTo(shape.points[i].x * width, shape.points[i].y * height);
			c.stroke();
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
			...(tool === "pencil" ? { points: [p] } : { x1: p.x, y1: p.y, x2: p.x, y2: p.y })
		};
		redraw();
	});
	canvas.addEventListener("pointermove", (e) => {
		if (!activeShape || !pointerDown) return;
		const p = pointFromEvent(e);
		if (activeShape.type === "pencil") activeShape.points.push(p);
		else {
			activeShape.x2 = p.x;
			activeShape.y2 = p.y;
		}
		redraw();
	});
	function finishShape(e) {
		if (!activeShape || !pointerDown) return;
		pointerDown = false;
		try { canvas.releasePointerCapture(e.pointerId); } catch {}
		const shape = activeShape;
		activeShape = null;
		const tiny = shape.type === "pencil"
			? shape.points.length < 2
			: Math.hypot((shape.x2 - shape.x1), (shape.y2 - shape.y1)) < 0.004;
		if (tiny) {
			if (shape.type === "pencil") {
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
	document.querySelectorAll("#tool-buttons button").forEach((b) => {
		b.onclick = () => {
			tool = b.dataset.tool;
			document.querySelectorAll("#tool-buttons button").forEach((x) => x.classList.toggle("on", x === b));
		};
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
		for (const shape of anno.shapes) drawShape(c, shape, img.naturalWidth, img.naturalHeight);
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

	load();
	renderSidebar();
	loadPage();
	updateHistoryButtons();
})();
