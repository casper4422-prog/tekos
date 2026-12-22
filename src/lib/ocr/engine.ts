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

/** Read every text line in a picture, top to bottom. */
export async function readPicture(file: Blob): Promise<OcrLine[]> {
	const engine = await loadOcrEngine();
	const bmp = await createImageBitmap(file);
	const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
	const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
	const canvas = document.createElement('canvas');
	canvas.width = w; canvas.height = h;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.drawImage(bmp, 0, 0, w, h);
	bmp.close();
	const img = ctx.getImageData(0, 0, w, h);
	const res = await engine.detect({ data: img.data, width: w, height: h });
	return (res.texts ?? []).map(t => ({ text: t.text, score: t.mean, box: t.box }));
}
