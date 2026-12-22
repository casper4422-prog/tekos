# Stat reader rebuild (2026-12-22)

**Why:** Casper: the old Tesseract reader gave wrong numbers, couldn't find panels, and
couldn't read "/". Eggs and binoculars are the most-used screens; phones are the main
input, full screenshots must also work.

## What replaced it
- **Engine:** PaddleOCR PP-OCRv4 (det + rec ONNX models) on-device via onnxruntime-web
  (`onnxruntime-web/wasm` build + `ort-wasm-simd-threaded.wasm`, single thread).
  `src/lib/ocr/engine.ts`. No per-call cost.
- **No OpenCV:** `@gutenye/ocr-common` is used directly; its OpenCV line-splitting step
  (needs CSP 'unsafe-eval', ~10 MB) is replaced by `src/lib/ocr/lineBoxes.ts` (connected
  regions → moment-oriented box → PaddleOCR unclip padding → bilinear straightened crop).
  Do NOT install @gutenye/ocr-browser (it imports OpenCV).
- **Downloads:** WASM ~3.6 MB gzipped from TekOS (Vite asset); models ~13.7 MB from
  jsDelivr's mirror of @gutenye/ocr-models@1.4.2 (data only; CSP connect-src allows
  https://cdn.jsdelivr.net). First use only, then browser-cached.
- **Parser:** `src/lib/ocr/statText.ts` — pure. Layouts: egg tooltip "52(4)", two-column
  binocular "51/0/0", older vertical "(52|0|0)". Separator repair ("/"→7/1, "|"→1/0,
  dropped) is chosen by the level checksum (level = 1 + all points shown) with a
  preference for even mutation levels. Digits are never changed.
- **UI:** `src/lib/components/PhotoStatReader.svelte` on Add Specimen → "Add Photo".
  Shows what it read, a ✓/⚠ check against the level, flags suspect stats, then
  "Use these stats" fills the form.

## Tests
`node --experimental-strip-types scripts/ocr-text-test.mjs` scores the parser against
`scripts/ocr-fixtures/paddle-lines.json` (Node engine) and `browser-lines.json` (the real
in-browser engine, captured from Chrome). 2026-12-22: **108/108 stats correct**
(giga, mororex, lightning-wyvern, 4wolf, alap, burrowbuck, unicorn, 2 eggs).
To add a sample: put it in static/ocr-samples/, add its truth to the test + ocr-ground-truth.md,
capture lines from the browser (see how browser-lines.json was made: console-log the
lines in PhotoStatReader on the mock site, drive it with Playwright).

## Still to do
- Never run on a real phone yet — Casper to test eggs + binoculars live.
- More samples (different species, glare, angles, other resolutions, console screenshots).
- Delete the old Tesseract pipeline + its CSS from specimens/add/+page.svelte (dead code
  now; warnings in `npm run check` come from its unused CSS) and static/tesseract once
  the new reader is confirmed live.
- Side-by-side screenshots of two creatures (iris-andromeda) are flagged, not split.
