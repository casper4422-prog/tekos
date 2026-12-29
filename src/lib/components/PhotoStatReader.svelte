<script lang="ts">
    // Photo / screenshot → stats. Engine: src/lib/ocr/engine.ts (PaddleOCR on-device).
    // Parser + level check: src/lib/ocr/statText.ts.
    import { readStats, loadOcrEngine } from '$lib/ocr/engine';
    import type { Counter, ReadResult, StatName } from '$lib/ocr/statText';
    import { matchPodTitle, matchTitle } from '$lib/ocr/speciesName';
    import SPECIES from '$lib/import/tekosSpecies.json';

    export type PhotoApply = {
        species: string | null;
        name: string | null;
        level: number | null;
        gender: 'Male' | 'Female' | null;
        counter: Counter | null;
        stats: ReadResult['stats'];
    };

    let { onapply }: { onapply: (r: PhotoApply) => void } = $props();

    const ROWS: Array<[StatName, string]> = [
        ['Health', 'HP'], ['Stamina', 'STA'], ['Oxygen', 'OXY'], ['Food', 'FOOD'],
        ['Weight', 'WGT'], ['Melee', 'MEL'], ['Crafting', 'CRA'], ['Speed', 'SPD']
    ];
    const LAYOUT_LABEL: Record<string, string> = { egg: 'Egg', twoCol: 'Binocular panel', vertical: 'Stat panel', cryo: 'Cryopod' };
    const speciesByLower = new Map((SPECIES as string[]).map(s => [s.toLowerCase(), s]));

    let phase = $state<'idle' | 'loading' | 'reading' | 'done' | 'error'>('idle');
    let error = $state('');
    let imgUrl = $state<string | null>(null);
    let result = $state<ReadResult | null>(null);
    let picked = $state<'Male' | 'Female' | null>(null); // tapped, when the picture doesn't say
    let started = 0;
    let elapsed = $state(0);
    let timer: ReturnType<typeof setInterval> | null = null;

    // Species/name suggestion: the closest species wins if it's clear; otherwise the title is a custom name
    const suggestion = $derived.by(() => {
        if (!result) return { species: null as string | null, name: null as string | null };
        const hint = result.speciesHint ? speciesByLower.get(result.speciesHint.toLowerCase()) ?? null : null;
        if (result.layout === 'egg') return { species: hint, name: null };
        const m = (result.layout === 'cryo' ? matchPodTitle : matchTitle)(result.titles ?? [result.title ?? ''], SPECIES as string[]);
        return { species: hint ?? m.species, name: m.name };
    });
    const total = $derived(result ? 1 + Object.values(result.stats).reduce((a, t) => a + (t ? t[0] + t[1] + t[2] : 0), 0) : 0);

    async function pick(e: Event) {
        const input = e.currentTarget as HTMLInputElement;
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;
        if (imgUrl) URL.revokeObjectURL(imgUrl);
        imgUrl = URL.createObjectURL(file);
        result = null; picked = null; error = '';
        phase = 'loading';
        started = Date.now(); elapsed = 0;
        timer = setInterval(() => (elapsed = Math.round((Date.now() - started) / 1000)), 500);
        try {
            await loadOcrEngine();
            phase = 'reading';
            result = await readStats(file);
            phase = result.layout && Object.keys(result.stats).length ? 'done' : 'error';
            if (phase === 'error') error = result.notes[0] ?? "Couldn't read any stats from that picture.";
        } catch (err) {
            phase = 'error';
            error = navigator.onLine === false
                ? "You're offline — the reader needs to download once (about 17 MB) before it works."
                : 'The reader failed to start. Refresh and try again. (' + ((err as Error)?.message ?? 'unknown error') + ')';
        } finally {
            if (timer) clearInterval(timer);
        }
    }

    function apply() {
        if (!result) return;
        onapply({ species: suggestion.species, name: suggestion.name, level: result.level ?? total, gender: result.gender ?? picked, counter: result.counter ?? null, stats: result.stats });
    }
</script>

<div class="psr">
    {#if phase === 'idle'}
        <div class="psr-head">Read stats from a picture</div>
        <ul class="psr-list">
            <li><b>Egg tooltip</b>: hover an egg in an inventory. Gets the baby's stats and mutation levels before it hatches.</li>
            <li><b>Cryopod tooltip</b>: hover a filled cryopod.</li>
            <li><b>Tek / u+ Binoculars</b> stat panel.</li>
        </ul>
        <p class="psr-tip">Phone photo or full screenshot both work. For photos: straight on, panel filling most of the picture, no glare across the numbers. Runs on your device; nothing is uploaded.</p>
    {/if}

    <label class="psr-btn" class:secondary={phase !== 'idle'}>
        {phase === 'idle' ? '📷 Choose photo or screenshot' : '↻ Try another picture'}
        <input type="file" accept="image/*" onchange={pick} />
    </label>

    {#if phase === 'loading' || phase === 'reading'}
        <div class="psr-status">
            <span class="spin"></span>
            {#if phase === 'loading'}Getting the reader ready… <span class="dim">first time downloads about 17 MB, then it's saved{elapsed ? ` · ${elapsed}s` : ''}</span>
            {:else}Reading the picture…{elapsed ? ` ${elapsed}s` : ''}{/if}
        </div>
    {/if}

    {#if imgUrl && phase !== 'idle'}
        <img class="psr-img" src={imgUrl} alt="Your upload" />
    {/if}

    {#if phase === 'error'}
        <p class="psr-err">{error}</p>
        <p class="psr-tip">Tips: get closer so the stat numbers are big, hold the phone straight, avoid lamp or window glare on the screen. Or use Manual Entry.</p>
    {/if}

    {#if phase === 'done' && result}
        <div class="psr-result">
            <div class="psr-meta">
                <span class="pill">{LAYOUT_LABEL[result.layout ?? ''] ?? 'Panel'}</span>
                {#if suggestion.species}<span class="pill">{suggestion.species}</span>{/if}
                {#if suggestion.name}<span class="pill">“{suggestion.name}”</span>{/if}
                {#if result.gender}<span class="pill">{result.gender === 'Male' ? '♂' : '♀'} {result.gender}</span>{/if}
                {#if result.counter}<span class="pill">🧬 Mutations: {result.counter.maternal.toLocaleString()} mother · {result.counter.paternal.toLocaleString()} father</span>{/if}
            </div>
            {#if !result.gender}
                <div class="psr-sex">
                    <span>Male or female?</span>
                    {#each ['Male', 'Female'] as const as g}
                        <button type="button" class:on={picked === g} aria-pressed={picked === g} onclick={() => (picked = g)}>{g === 'Male' ? '♂' : '♀'} {g}</button>
                    {/each}
                </div>
            {/if}

            {#if result.check === 'verified' || result.check === 'repaired'}
                <div class="psr-check ok">✓ Checked: the stats add up to level {result.level}.</div>
            {:else if result.check === 'mismatch'}
                <div class="psr-check bad">⚠ These add up to level {total}, but the picture says {result.level}. Check the highlighted stats.</div>
            {:else}
                <div class="psr-check warn">No level found in the picture, so the stats couldn't be double-checked. Give them a quick look.</div>
            {/if}

            <table class="psr-table">
                <thead><tr><th>Stat</th><th>Wild</th><th>Mut</th>{#if result.layout !== 'egg'}<th>Dom</th>{/if}</tr></thead>
                <tbody>
                    {#each ROWS as [k, short]}
                        {@const t = result.stats[k]}
                        {#if t}
                            <tr class:flag={result.flagged.includes(k)}>
                                <td>{short}</td><td>{t[0]}</td><td class:mut={t[1] > 0}>{t[1]}</td>{#if result.layout !== 'egg'}<td>{t[2]}</td>{/if}
                            </tr>
                        {/if}
                    {/each}
                </tbody>
            </table>
            {#if result.layout === 'egg'}<p class="psr-tip">Egg stats are the baby's own. Mutation levels come from the numbers in brackets.</p>{/if}
            {#each result.notes.filter(n => !n.startsWith('Stats add up') && !n.startsWith("Couldn't read the level")) as n}<p class="psr-tip">{n}</p>{/each}

            <button class="psr-btn apply" onclick={apply}>Use these stats →</button>
            <p class="psr-tip">You can fix anything in the form afterwards.</p>
        </div>
    {/if}
</div>

<style>
.psr { display: flex; flex-direction: column; gap: 12px; text-align: left; color: #e2e8f0; }
.psr-head { font-weight: 800; font-size: 1.05rem; letter-spacing: 0.04em; }
.psr-list { padding-left: 18px; font-size: 0.88rem; line-height: 1.6; color: #cbd5e1; }
.psr-tip { font-size: 0.8rem; color: #64748b; line-height: 1.5; margin: 0; }
.psr-btn {
    position: relative; overflow: hidden; align-self: flex-start;
    display: inline-flex; align-items: center; justify-content: center;
    font: inherit; font-weight: 800; font-size: 0.85rem; letter-spacing: 0.08em; text-transform: uppercase;
    padding: 12px 20px; border-radius: 6px; cursor: pointer; border: none;
    background: linear-gradient(135deg, #00c6ff 0%, #0086d4 100%); color: #001a2e;
}
.psr-btn.secondary { background: transparent; color: #00b4ff; border: 1px solid rgba(0,180,255,0.35); font-size: 0.75rem; padding: 9px 14px; }
.psr-btn.apply { background: linear-gradient(135deg, #34d399 0%, #059669 100%); color: #022c22; }
.psr-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.psr-status { display: flex; align-items: center; gap: 10px; font-size: 0.88rem; flex-wrap: wrap; }
.dim { color: #64748b; }
.spin { width: 16px; height: 16px; border: 2px solid rgba(0,180,255,0.25); border-top-color: #00b4ff; border-radius: 50%; animation: s 0.8s linear infinite; flex-shrink: 0; }
@keyframes s { to { transform: rotate(360deg); } }
.psr-img { max-width: 100%; max-height: 320px; object-fit: contain; align-self: flex-start; border: 1px solid rgba(0,180,255,0.25); border-radius: 6px; }
.psr-err { color: #f87171; font-size: 0.9rem; margin: 0; }
.psr-result { display: flex; flex-direction: column; gap: 10px; }
.psr-meta { display: flex; flex-wrap: wrap; gap: 6px; }
.pill { font-size: 0.75rem; font-weight: 700; padding: 4px 9px; border-radius: 4px; background: rgba(0,180,255,0.12); color: #7dd3fc; }
.psr-sex { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 0.86rem; color: #cbd5e1; }
.psr-sex button { font: inherit; font-weight: 700; padding: 9px 14px; border-radius: 6px; cursor: pointer; background: transparent; color: #7dd3fc; border: 1px solid rgba(0,180,255,0.35); }
.psr-sex button.on { background: rgba(0,180,255,0.25); border-color: #00b4ff; color: #fff; }
.psr-check { font-size: 0.86rem; padding: 9px 12px; border-left: 3px solid; line-height: 1.45; }
.psr-check.ok { border-color: #10b981; background: rgba(16,185,129,0.08); color: #6ee7b7; }
.psr-check.bad { border-color: #ef4444; background: rgba(239,68,68,0.08); color: #fca5a5; }
.psr-check.warn { border-color: #f59e0b; background: rgba(245,158,11,0.08); color: #fcd34d; }
.psr-table { border-collapse: collapse; font-family: 'JetBrains Mono', monospace; font-size: 0.9rem; width: 100%; max-width: 360px; }
.psr-table th { font-size: 0.65rem; letter-spacing: 0.12em; color: #64748b; text-align: left; padding: 4px 8px; font-weight: 600; }
.psr-table td { padding: 6px 8px; border-top: 1px solid rgba(255,255,255,0.06); }
.psr-table td:first-child { color: #94a3b8; font-size: 0.78rem; letter-spacing: 0.06em; }
.psr-table td.mut { color: #c084fc; }
.psr-table tr.flag td { background: rgba(239,68,68,0.12); color: #fca5a5; }
</style>
