export interface LocalPhoto {
	id: string;
	blob: Blob;
	w: number;
	h: number;
	addedAt: number;
}

export const MAX_PHOTOS = 40;
export const PHOTOS_CHANGED = "artirfs:photos-changed";
export const PHOTOS_PING_KEY = "artirfs.photos.ping.v1";

const DB_NAME = "artirfs.photos.v1";
const STORE = "photos";
const MAX_FILE = 30 * 1024 * 1024;
const MAX_SIDE = 1800;

const makeId = (): string =>
	typeof crypto !== "undefined" && "randomUUID" in crypto
		? crypto.randomUUID()
		: `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function announce(): void {
	if (typeof window === "undefined") return;
	window.dispatchEvent(new Event(PHOTOS_CHANGED));
	try {
		localStorage.setItem(PHOTOS_PING_KEY, String(Date.now()));
	} catch {}
}

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		if (typeof indexedDB === "undefined") {
			reject(new Error("this browser cannot keep photos locally"));
			return;
		}
		const request = indexedDB.open(DB_NAME, 1);
		request.onupgradeneeded = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(STORE)) {
				db.createObjectStore(STORE, { keyPath: "id" });
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () =>
			reject(request.error ?? new Error("could not open local photo storage"));
	});
}

function asPromise<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () =>
			reject(request.error ?? new Error("local photo storage failed"));
	});
}

function isImage(file: File): boolean {
	if (file.type === "image/svg+xml") return false;
	return (
		file.type.startsWith("image/") ||
		/\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(file.name)
	);
}

async function prepare(file: File, order: number): Promise<LocalPhoto | null> {
	if (typeof createImageBitmap !== "function") return null;
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	} catch {
		return null;
	}
	try {
		const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
		const w = Math.max(1, Math.round(bitmap.width * scale));
		const h = Math.max(1, Math.round(bitmap.height * scale));
		const canvas = document.createElement("canvas");
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext("2d");
		if (!ctx) return null;
		ctx.fillStyle = "#f1f1ef";
		ctx.fillRect(0, 0, w, h);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(bitmap, 0, 0, w, h);
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/jpeg", 0.85)
		);
		if (!blob) return null;
		return { id: makeId(), blob, w, h, addedAt: Date.now() + order };
	} finally {
		bitmap.close();
	}
}

function putPhoto(db: IDBDatabase, photo: LocalPhoto): Promise<void> {
	return new Promise((resolve, reject) => {
		const tx = db.transaction(STORE, "readwrite");
		tx.objectStore(STORE).put(photo);
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error ?? new Error("could not save photo"));
		tx.onabort = () => reject(tx.error ?? new Error("could not save photo"));
	});
}

export async function listPhotos(): Promise<LocalPhoto[]> {
	const db = await openDb();
	try {
		const store = db.transaction(STORE, "readonly").objectStore(STORE);
		const all = await asPromise(store.getAll() as IDBRequest<LocalPhoto[]>);
		return all.sort((a, b) => a.addedAt - b.addedAt);
	} finally {
		db.close();
	}
}

export async function addPhotos(
	files: File[]
): Promise<{ added: number; skipped: number }> {
	if (!files.length) return { added: 0, skipped: 0 };
	const existing = await listPhotos();
	let room = Math.max(0, MAX_PHOTOS - existing.length);
	let added = 0;
	let skipped = 0;
	const db = await openDb();
	try {
		for (const file of files) {
			if (room <= 0 || !isImage(file) || file.size > MAX_FILE) {
				skipped++;
				continue;
			}
			const photo = await prepare(file, added);
			if (!photo) {
				skipped++;
				continue;
			}
			try {
				await putPhoto(db, photo);
				added++;
				room--;
			} catch {
				skipped++;
			}
		}
	} finally {
		db.close();
	}
	if (added) announce();
	return { added, skipped };
}

export async function removePhoto(id: string): Promise<void> {
	const db = await openDb();
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE, "readwrite");
			tx.objectStore(STORE).delete(id);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error ?? new Error("could not remove photo"));
			tx.onabort = () => reject(tx.error ?? new Error("could not remove photo"));
		});
	} finally {
		db.close();
	}
	announce();
}

export async function clearPhotos(): Promise<void> {
	const db = await openDb();
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE, "readwrite");
			tx.objectStore(STORE).clear();
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error ?? new Error("could not clear photos"));
			tx.onabort = () => reject(tx.error ?? new Error("could not clear photos"));
		});
	} finally {
		db.close();
	}
	announce();
}
