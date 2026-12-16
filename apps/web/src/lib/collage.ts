import { REF, MARK, WIDE, TALL, POOL, DRAW } from "./collage-data";

export interface Item {
	n: number;
	src?: string;
	d?: number;
	w?: number;
	h?: number;
	cx: number;
	cy: number;
	s: number;
	cl: number;
	ct: number;
	cr: number;
	cb: number;
	z: number;
}

export interface PoolPhoto {
	n: number;
	w: number;
	h: number;
	src?: string;
}

export interface Frame {
	W: number;
	H: number;
	M: number;
}

export interface Box {
	l: number;
	t: number;
	w: number;
	h: number;
	FW: number;
	FH: number;
	il: number;
	it: number;
}

const PM = new Map(POOL.map((p) => [p.n, p]));
const DM = new Map(DRAW.map((p) => [p.n, p]));

export const pad = (n: number): string => String(n).padStart(4, "0");
export const srcOf = (it: Item): string =>
	it.src ?? (it.d ? "d/" : "p/") + pad(it.n) + ".webp";
export const arOf = (it: Item): number => {
	if (it.w && it.h) return it.w / it.h;
	const p = it.d ? DM.get(it.n) : PM.get(it.n);
	return p ? p.w / p.h : 1;
};
export const isTall = (): boolean => window.innerWidth < window.innerHeight;
export const frameFor = (tall: boolean): Frame =>
	tall ? { W: REF.W, H: (REF.W * 844) / 390, M: REF.W } : { W: REF.W, H: REF.H, M: Math.min(REF.W, REF.H) };
export const itemsFor = (tall: boolean): Item[] => (tall && TALL.length > 0 ? [...TALL] : [...WIDE]);

export function randomizePhotos(items: Item[], pool: PoolPhoto[]): Item[] {
	const picks = [...pool];
	for (let i = picks.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[picks[i], picks[j]] = [picks[j], picks[i]];
	}
	let k = 0;
	return items.map((it) => {
		if (it.d) return { ...it };
		const p = picks[k++];
		return p ? { ...it, n: p.n, w: p.w, h: p.h, src: p.src } : { ...it };
	});
}

export function dims(tall: boolean, vw: number, vh: number): { f: Frame; k: number; ox: number; oy: number } {
	const f = frameFor(tall);
	const k = Math.min(vw / f.W, vh / f.H);
	return { f, k, ox: (vw - f.W * k) / 2, oy: (vh - f.H * k) / 2 };
}

export function boxOf(it: Item, f: Frame): Box {
	const FW = it.s * arOf(it) * f.M;
	const FH = it.s * f.M;
	const w = FW * (1 - it.cl - it.cr);
	const h = FH * (1 - it.ct - it.cb);
	const l = it.cx * f.W - w / 2;
	const t = it.cy * f.H - h / 2;
	return { l, t, w, h, FW, FH, il: l - it.cl * FW, it: t - it.ct * FH };
}

export function markWidth(tall: boolean): number {
	const w = tall ? 0.72 * REF.W : Math.max(150, Math.min(0.14 * REF.W, 300));
	return w * ((MARK as Record<string, number>)[tall ? "tall" : "wide"] ?? 1);
}

export function photoOrder(items: Item[]): number[] {
	const f = frameFor(isTall());
	const cxm = f.W / 2;
	const cym = f.H / 2;
	const idx = items.map((_, i) => i).filter((i) => !items[i].d);
	idx.sort(
		(a, b) =>
			Math.atan2(items[a].cy * f.H - cym, items[a].cx * f.W - cxm) -
			Math.atan2(items[b].cy * f.H - cym, items[b].cx * f.W - cxm)
	);
	return idx;
}

export function walkOrder(sorted: number[]): number[] {
	const n = sorted.length;
	if (n === 0) return [];
	const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
	let st = Math.max(1, Math.round(n * 0.42));
	while (n > 1 && gcd(st, n) !== 1) st++;
	const out: number[] = [];
	for (let k = 0; k < n; k++) out.push(sorted[(k * st) % n]);
	return out;
}
