// Text-line finder for the PaddleOCR pipeline — a plain-JS replacement for the
// OpenCV step in @gutenye/ocr-common (splitIntoLineImages).
//
// Why: OpenCV's web build (~10 MB) compiles functions from strings at runtime, which
// needs the 'unsafe-eval' content-security-policy permission. TekOS doesn't allow that,
// and this step only needs: connected regions → rotated box → padding → straightened crop.
//
// Input:  the detector's black/white text map (RGBA, white = text) and the resized photo
//         it was made from (same size). Output: one straightened RGBA crop per text region.

export type Rgba = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
export type Pt = [number, number];
export type LineCrop = { box: Pt[]; crop: Rgba };

const UNCLIP_RATIO = 1.5; // same padding rule PaddleOCR uses
const MIN_SIDE = 3;

/** Regions of white pixels (8-connected). Returns pixel coordinate lists. */
function regions(map: Rgba): Int32Array[] {
	const { width: w, height: h, data } = map;
	const lab = new Int32Array(w * h);
	const stack = new Int32Array(w * h);
	const out: Int32Array[] = [];
	for (let p0 = 0; p0 < w * h; p0++) {
		if (lab[p0] || data[p0 * 4] < 128) continue;
		let sp = 0, n = 0;
		const id = out.length + 1;
		stack[sp++] = p0; lab[p0] = id;
		const pix: number[] = [];
		while (sp) {
			const p = stack[--sp];
			pix.push(p); n++;
			const x = p % w, y = (p / w) | 0;
			for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
				if (!dx && !dy) continue;
				const nx = x + dx, ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
				const q = ny * w + nx;
				if (!lab[q] && data[q * 4] >= 128) { lab[q] = id; stack[sp++] = q; }
			}
		}
		out.push(Int32Array.from(pix));
	}
	return out;
}

/** Smallest box around a region along its main direction (image moments). */
function orientedBox(pix: Int32Array, w: number): { c: Pt; ax: Pt; ay: Pt; hw: number; hh: number } {
	let sx = 0, sy = 0;
	for (const p of pix) { sx += p % w; sy += (p / w) | 0; }
	const n = pix.length, cx = sx / n, cy = sy / n;
	let mu20 = 0, mu02 = 0, mu11 = 0;
	for (const p of pix) { const dx = (p % w) - cx, dy = ((p / w) | 0) - cy; mu20 += dx * dx; mu02 += dy * dy; mu11 += dx * dy; }
	const th = 0.5 * Math.atan2(2 * mu11, mu20 - mu02);
	const ax: Pt = [Math.cos(th), Math.sin(th)], ay: Pt = [-Math.sin(th), Math.cos(th)];
	let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
	for (const p of pix) {
		const x = (p % w) - cx, y = ((p / w) | 0) - cy;
		const u = x * ax[0] + y * ax[1], v = x * ay[0] + y * ay[1];
		if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
	}
	// +1: pixel extents are inclusive
	const hw = (u1 - u0 + 1) / 2, hh = (v1 - v0 + 1) / 2;
	const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
	const c: Pt = [cx + uc * ax[0] + vc * ay[0], cy + uc * ax[1] + vc * ay[1]];
	return { c, ax, ay, hw, hh };
}

function corners(b: { c: Pt; ax: Pt; ay: Pt; hw: number; hh: number }): Pt[] {
	const { c, ax, ay, hw, hh } = b;
	const at = (su: number, sv: number): Pt => [c[0] + su * hw * ax[0] + sv * hh * ay[0], c[1] + su * hw * ax[1] + sv * hh * ay[1]];
	return [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]; // TL, TR, BR, BL along the box's own axes
}

/** Straightened crop of the box from the photo (bilinear sampling). */
function cropBox(src: Rgba, b: { c: Pt; ax: Pt; ay: Pt; hw: number; hh: number }): Rgba {
	let cw = Math.max(1, Math.round(b.hw * 2)), ch = Math.max(1, Math.round(b.hh * 2));
	let { ax, ay } = b;
	let o: Pt = [b.c[0] - b.hw * ax[0] - b.hh * ay[0], b.c[1] - b.hw * ax[1] - b.hh * ay[1]];
	// Tall boxes are vertical text — rotate so the line reads left to right
	if (ch / cw >= 1.5) {
		const tl = corners(b)[3];
		o = tl; [ax, ay] = [[-b.ay[0], -b.ay[1]], b.ax];
		[cw, ch] = [ch, cw];
	}
	const out = new Uint8ClampedArray(cw * ch * 4);
	const { data, width: W, height: H } = src;
	for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
		const fx = o[0] + (x + 0.5) * ax[0] + (y + 0.5) * ay[0] - 0.5;
		const fy = o[1] + (x + 0.5) * ax[1] + (y + 0.5) * ay[1] - 0.5;
		const x0 = Math.max(0, Math.min(W - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(H - 1, Math.floor(fy)));
		const x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
		const tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0));
		const i = (y * cw + x) * 4;
		for (let k = 0; k < 4; k++) {
			const a = data[(y0 * W + x0) * 4 + k], bb = data[(y0 * W + x1) * 4 + k];
			const c = data[(y1 * W + x0) * 4 + k], d = data[(y1 * W + x1) * 4 + k];
			out[i + k] = (a * (1 - tx) + bb * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
		}
	}
	return { data: out, width: cw, height: ch };
}

export function findTextLines(map: Rgba, photo: Rgba): LineCrop[] {
	const rx = photo.width / map.width, ry = photo.height / map.height;
	const out: LineCrop[] = [];
	for (const pix of regions(map)) {
		if (pix.length < 4) continue;
		const b = orientedBox(pix, map.width);
		if (Math.min(b.hw, b.hh) * 2 < MIN_SIDE) continue;
		// pad like PaddleOCR's unclip: distance = area * ratio / perimeter
		const area = 4 * b.hw * b.hh, perim = 4 * (b.hw + b.hh);
		const d = (area * UNCLIP_RATIO) / perim;
		const pb = { ...b, hw: b.hw + d, hh: b.hh + d };
		if (Math.min(pb.hw, pb.hh) * 2 < MIN_SIDE + 2) continue;
		// scale to the photo
		const sb = { c: [pb.c[0] * rx, pb.c[1] * ry] as Pt, ax: pb.ax, ay: pb.ay, hw: pb.hw * rx, hh: pb.hh * ry };
		if (sb.hw * 2 <= 3 || sb.hh * 2 <= 3) continue;
		out.push({ box: corners(sb).map(([x, y]) => [Math.round(x), Math.round(y)] as Pt), crop: cropBox(photo, sb) });
	}
	return out;
}
