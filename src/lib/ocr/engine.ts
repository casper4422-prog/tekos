// Stat reader, part 1: the OCR engine (browser only).
//
// PaddleOCR (PP-OCRv4) running on the player's own device through ONNX Runtime
// WebAssembly — no server, no per-call cost. Picked over Tesseract on 2026-12-22:
// 54/54 stats correct on the sample set vs Tesseract's chronic "/" misreads.
//
// Built from @gutenye/ocr-common (model glue) with TekOS's own pieces instead of
// @gutenye/ocr-browser, which drags in OpenCV.js (~10 MB, needs CSP 'unsafe-eval'):
//  - findTextLines (src/lib/ocr/lineBoxes.ts) replaces OpenCV's line splitting
//  - BrowserImage below replaces ocr-browser's ImageRaw
//
// Downloads (first use only, then the browser caches them):
//  - ONNX Runtime WASM (~3.6 MB gzipped) — served by TekOS itself (Vite asset)
//  - detection + recognition models (~13.7 MB) — data files from jsDelivr's mirror
//    of the @gutenye/ocr-models npm package (keeps them off Render's bandwidth).
//    CSP: connect-src allows https://cdn.jsdelivr.net for these fetches only.

import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { findTextLines } from './lineBoxes';
import { agreeCounter, combineLooks, findPanel, findPod, lookAt, readStatText, type Area, type Counter, type ReadResult } from './statText';

const MODELS = 'https://cdn.jsdelivr.net/npm/@gutenye/ocr-models@1.4.2/assets/';
const MAX_SIDE = 2000; // phone photos are 12 MP+; this keeps memory and time sane

export type OcrLine = { text: string; score: number; box?: number[][] };
type RawImage = { data: Uint8ClampedArray; width: number; height: number };
type Engine = { detect: (img: RawImage) => Promise<{ texts: Array<{ text: string; mean: number; box?: number[][] }> }> };

function toCanvas(img: RawImage): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = img.width; c.height = img.height;
	c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
	return c;
}

let enginePromise: Promise<Engine> | null = null;

/** Load (once) and return the OCR engine. Safe to call early to warm it up. */
export function loadOcrEngine(): Promise<Engine> {
	if (!enginePromise) {
		enginePromise = (async () => {
			// the plain-WASM build pairs with ort-wasm-simd-threaded.wasm (the default build wants a different .wasm)
			const ort = await import('onnxruntime-web/wasm');
			ort.env.wasm.wasmPaths = { wasm: wasmUrl };
			ort.env.wasm.numThreads = 1; // threads need cross-origin isolation, which the site doesn't use
			const common = await import('@gutenye/ocr-common');

			class BrowserImage extends common.ImageRawBase {
				declare data: Uint8ClampedArray;
				static async open(): Promise<BrowserImage> {
					throw new Error('open() is not used — pass pixel data to detect()');
				}
				constructor(img: { data: ArrayLike<number>; width: number; height: number }) {
					super({ data: Uint8ClampedArray.from(img.data), width: img.width, height: img.height });
				}
				async resize({ width, height }: { width?: number; height?: number }): Promise<BrowserImage> {
					const w = Math.max(1, Math.round(width || (this.width / this.height) * height!));
					const h = Math.max(1, Math.round(height || (this.height / this.width) * width!));
					const out = document.createElement('canvas');
					out.width = w; out.height = h;
					const ctx = out.getContext('2d', { willReadFrequently: true })!;
					ctx.drawImage(toCanvas(this), 0, 0, w, h);
					const d = ctx.getImageData(0, 0, w, h);
					this.data = d.data; this.width = w; this.height = h;
					return this;
				}
				async write(): Promise<void> {}
				async drawBox(): Promise<this> { return this; }
			}
			class BrowserFiles extends common.FileUtilsBase {
				static async read(url: string): Promise<string> {
					const res = await fetch(url);
					if (!res.ok) throw new Error(`Couldn't download ${url.split('/').pop()} (${res.status})`);
					return res.text();
				}
			}
			common.registerBackend({
				FileUtils: BrowserFiles,
				ImageRaw: BrowserImage,
				InferenceSession: ort.InferenceSession,
				splitIntoLineImages: async (map: RawImage, photo: RawImage) =>
					findTextLines(map, photo).map(({ box, crop }) => ({ box, image: new BrowserImage(crop) }))
			} as never);
			return (await common.default.create({
				models: {
					detectionPath: MODELS + 'ch_PP-OCRv4_det_infer.onnx',
					recognitionPath: MODELS + 'ch_PP-OCRv4_rec_infer.onnx',
					dictionaryPath: MODELS + 'ppocr_keys_v1.txt'
				}
			} as never)) as unknown as Engine;
		})();
		enginePromise.catch(() => { enginePromise = null; }); // allow a retry after a network failure
	}
	return enginePromise;
}

async function readBitmap(bmp: ImageBitmap, area: Area, scale: number): Promise<OcrLine[]> {
	const engine = await loadOcrEngine();
	const w = Math.max(1, Math.round(area.w * scale)), h = Math.max(1, Math.round(area.h * scale));
	const canvas = document.createElement('canvas');
	canvas.width = w; canvas.height = h;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(bmp, area.x, area.y, area.w, area.h, 0, 0, w, h);
	const img = ctx.getImageData(0, 0, w, h);
	const res = await engine.detect({ data: img.data, width: w, height: h });
	return (res.texts ?? []).map(t => ({ text: t.text, score: t.mean, box: t.box }));
}

const RANK = { verified: 3, repaired: 2, unchecked: 1, mismatch: 0 } as const;
const count = (r: ReadResult) => Object.keys(r.stats).length;
// Up close beats far away when neither could be checked.
const better = (a: ReadResult, b: ReadResult) => (RANK[a.check] !== RANK[b.check] ? RANK[a.check] > RANK[b.check] : count(a) >= count(b));

const clip = (a: Area, bmp: ImageBitmap): Area => {
	const x = Math.max(0, a.x), y = Math.max(0, a.y);
	return { x, y, w: Math.min(bmp.width, a.x + a.w) - x, h: Math.min(bmp.height, a.y + a.h) - y };
};

/**
 * Picture → stats. Reads the whole picture once; unless that already adds up, it finds the
 * stat panel, cuts it out of the full-size original and reads it again up close. That handles
 * whole-screen photos, a second panel on screen, and panels only a few hundred pixels wide.
 */
export async function readStats(file: Blob): Promise<ReadResult> {
	const titles: string[] = [];
	const counters: Array<Counter | null | undefined> = [];
	const result = await readLooks(file, titles, counters);
	return { ...result, counter: agreeCounter(counters), titles: result.title ? [result.title, ...titles] : titles };
}

async function readLooks(file: Blob, titles: string[], counters: Array<Counter | null | undefined>): Promise<ReadResult> {
	await loadOcrEngine();
	const bmp = await createImageBitmap(file);
	try {
		const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
		const lines = await readBitmap(bmp, { x: 0, y: 0, w: bmp.width, h: bmp.height }, scale);
		const looks = [lookAt(lines)];
		let best = looks[0].result;
		if (best.title) titles.push(best.title);
		counters.push(best.counter);
		if (best.check === 'verified') return best;
		const found = findPanel(lines);
		if (!found) {
			// Close-up phone photos of a monitor show the screen's own pixel lines, which break up
			// the numbers at full size. Smaller copies blur those lines away.
			if (best.check === 'repaired') return best;
			const whole = { x: 0, y: 0, w: bmp.width, h: bmp.height }, longest = Math.max(bmp.width, bmp.height);
			const pod = best.layout === 'cryo' ? findPod(lines) : null;
			// Cryopod tooltips are small and sharp: look closer instead of further away.
			const area = pod ? clip({ x: pod.x / scale, y: pod.y / scale, w: pod.w / scale, h: pod.h / scale }, bmp) : whole;
			const sides = pod ? [1200, 900, 1500] : [1200, 850, 1600, 700].filter(s => s <= longest);
			for (const side of sides) {
				const look = lookAt(await readBitmap(bmp, area, side / Math.max(area.w, area.h)));
				looks.push(look);
				if (look.result.title) titles.push(look.result.title);
				counters.push(look.result.counter);
				if (better(look.result, best)) best = look.result;
				if (best.check === 'verified' || best.check === 'repaired') return best;
				const together = combineLooks(looks);
				if (together) return together;
			}
			return best;
		}
		const x = Math.max(0, found.x / scale), y = Math.max(0, found.y / scale);
		const area = { x, y, w: Math.min(bmp.width, (found.x + found.w) / scale) - x, h: Math.min(bmp.height, (found.y + found.h) / scale) - y };
		if (area.w < 20 || area.h < 20) return best;
		for (const width of [700, 1000]) {
			const close = readStatText(await readBitmap(bmp, area, width / (found.w / scale)));
			if (better(close, best)) best = close;
			if (best.check === 'verified') break;
		}
		if (best.check !== 'verified' && best.check !== 'repaired' && found.w / scale < 300) {
			best.notes.unshift('The stat panel is tiny in this picture. Get closer to the screen, or use the original photo instead of one saved from a chat.');
		}
		return best;
	} finally { bmp.close(); }
}
