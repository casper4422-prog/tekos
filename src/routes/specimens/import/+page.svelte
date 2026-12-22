<script lang="ts">
    import PageHeader from '$lib/components/PageHeader.svelte';
    import TEKOS_SPECIES from '$lib/import/tekosSpecies.json';
    import { parseAsbLibrary, parseTable, dupKey, type ImportRow, type ParseResult, type SpeciesLookup } from '$lib/import/vaultImport';

    let { data } = $props();

    type Mode = 'asb' | 'sheet';
    let mode = $state<Mode>('asb');
    let pasted = $state('');
    let fileName = $state('');
    let loadError = $state('');
    let notes = $state<string[]>([]);
    let rows = $state<ImportRow[]>([]);
    let source = $state<Mode>('asb');
    let skipDupes = $state(true);
    let skipDead = $state(true);
    let showCount = $state(100);
    let busy = $state(false);
    let progress = $state({ done: 0, total: 0 });
    let result = $state<{ inserted: number; skipped: number; error?: string } | null>(null);

    // Species the user picked for names TekOS didn't recognise: source name → TekOS name
    let picks = $state<Record<string, string>>({});

    const existing = $derived(new Set(data.existing));

    let lookup: SpeciesLookup | null = null;
    async function getLookup(): Promise<SpeciesLookup> {
        if (lookup) return lookup;
        const res = await fetch('/asb-species.json');
        if (!res.ok) throw new Error('Could not load the species list — refresh and try again.');
        const j = await res.json();
        lookup = { names: j.names, bp: j.bp, tekos: TEKOS_SPECIES as string[] };
        return lookup;
    }

    function take(r: ParseResult, src: Mode) {
        result = null;
        loadError = r.error ?? '';
        notes = r.notes;
        rows = r.rows;
        source = src;
        picks = {};
        showCount = 100;
    }

    async function onFile(e: Event) {
        const input = e.currentTarget as HTMLInputElement;
        const f = input.files?.[0];
        input.value = '';
        if (!f) return;
        fileName = f.name;
        if (f.size > 50 * 1024 * 1024) { take({ rows: [], notes: [], error: 'That file is over 50 MB — too big to be an ASB library.' }, 'asb'); return; }
        try {
            const [text, lk] = await Promise.all([f.text(), getLookup()]);
            take(parseAsbLibrary(text, lk), 'asb');
        } catch (err) {
            take({ rows: [], notes: [], error: (err as Error).message || 'Could not read that file.' }, 'asb');
        }
    }

    async function readPaste() {
        try {
            take(parseTable(pasted, await getLookup()), 'sheet');
        } catch (err) {
            take({ rows: [], notes: [], error: (err as Error).message }, 'sheet');
        }
    }

    function clearAll() {
        rows = []; notes = []; loadError = ''; fileName = ''; pasted = ''; picks = {}; result = null;
    }

    // Rows with the user's species picks applied
    const resolved = $derived(rows.map(r => {
        const species = r.species ?? (picks[r.sourceSpecies] || null);
        const dup = !!species && existing.has(dupKey(species, r.name || 'Unnamed', r.baseStats));
        return { ...r, species, dup };
    }));
    const unknownGroups = $derived.by(() => {
        const m = new Map<string, number>();
        for (const r of rows) if (!r.species) m.set(r.sourceSpecies, (m.get(r.sourceSpecies) ?? 0) + 1);
        return [...m.entries()].sort((a, b) => b[1] - a[1]);
    });
    const counts = $derived.by(() => {
        let ready = 0, noSpecies = 0, dupes = 0, dead = 0;
        for (const r of resolved) {
            if (!r.species) { noSpecies++; continue; }
            if (r.dup) dupes++;
            if (r.dead) dead++;
            if ((skipDupes && r.dup) || (skipDead && r.dead)) continue;
            ready++;
        }
        return { ready, noSpecies, dupes, dead };
    });
    const toImport = $derived(resolved.filter(r => r.species && !(skipDupes && r.dup) && !(skipDead && r.dead)));

    function rowState(r: (typeof resolved)[number]): 'ok' | 'warn' | 'bad' | 'skip' {
        if (!r.species) return 'bad';
        if ((skipDupes && r.dup) || (skipDead && r.dead)) return 'skip';
        return r.issues.some(i => i.level === 'warn' && !i.msg.startsWith('Unknown')) ? 'warn' : 'ok';
    }

    async function runImport() {
        if (!toImport.length || busy) return;
        busy = true; result = null;
        const list = toImport.map(r => ({
            name: r.name, species: r.species, gender: r.gender, level: r.level,
            baseStats: r.baseStats, mutations: r.mutations, domestic: r.domestic,
            owner: r.owner, notes: r.notes, source,
            mutsMaternal: r.mutsMaternal, mutsPaternal: r.mutsPaternal, mutsTotal: r.mutsTotal
        }));
        progress = { done: 0, total: list.length };
        let inserted = 0, skipped = 0;
        try {
            for (let i = 0; i < list.length; i += 250) {
                const res = await fetch('/api/creatures/bulk', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ creatures: list.slice(i, i + 250) })
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body.error || `Import stopped (error ${res.status}).`);
                inserted += body.inserted ?? 0;
                skipped += body.skipped ?? 0;
                progress = { done: Math.min(i + 250, list.length), total: list.length };
            }
            result = { inserted, skipped };
            rows = [];
        } catch (err) {
            result = { inserted, skipped, error: (err as Error).message };
        } finally {
            busy = false;
        }
    }

    const statLine = (r: ImportRow) => {
        const t = (k: 'Health' | 'Melee') => (r.baseStats[k] ?? 0) + (r.mutations[k] ?? 0) + (r.domestic[k] ?? 0);
        return `HP ${t('Health')} · MEL ${t('Melee')}`;
    };
</script>

<svelte:head><title>Import Tames · TekOS</title></svelte:head>

<div class="stage">
    <PageHeader title="Import Tames" crumbs={[{ label: 'Specimens', href: '/specimens' }, { label: 'Import' }]}
        sub="Bring your vault in from ARK Smart Breeding or a spreadsheet" />

    {#if result && !result.error}
        <div class="panel done">
            <h2>✓ Imported {result.inserted.toLocaleString()} tame{result.inserted === 1 ? '' : 's'}</h2>
            {#if result.skipped}<p class="dim">{result.skipped} skipped (species not recognised).</p>{/if}
            <p class="dim">Badges and Breeder Rank update on their own.</p>
            <div class="btns">
                <a class="btn primary" href="/specimens">Open my vault</a>
                <button class="btn" onclick={clearAll}>Import more</button>
            </div>
        </div>
    {:else}
        <div class="tabs" role="tablist">
            <button role="tab" class:active={mode === 'asb'} aria-selected={mode === 'asb'} onclick={() => (mode = 'asb')}>ARK Smart Breeding file</button>
            <button role="tab" class:active={mode === 'sheet'} aria-selected={mode === 'sheet'} onclick={() => (mode = 'sheet')}>Paste a spreadsheet</button>
        </div>

        <div class="panel">
            {#if mode === 'asb'}
                <ol class="how">
                    <li>In ARK Smart Breeding, <b>File → Save</b> (or find your library — it ends in <code>.asb</code>).</li>
                    <li>Upload it here. Nothing is saved until you press Import.</li>
                </ol>
                <label class="btn primary file">
                    Choose .asb file
                    <input type="file" accept=".asb,application/json" onchange={onFile} />
                </label>
                {#if fileName}<span class="dim file-name">{fileName}</span>{/if}
                <p class="hint">Don't have ASB? It's a free breeding tool for Windows — <a href="https://github.com/cadon/ARKStatsExtractor/releases" target="_blank" rel="noopener">download here</a>. You don't need it to use TekOS.</p>
            {:else}
                <ol class="how">
                    <li>In Excel or Google Sheets, select your tames <b>including the header row</b> and copy.</li>
                    <li>Paste below. Columns TekOS reads: Species, Name, Sex, Level, and stat points like HP, Stamina, Oxygen, Food, Weight, Melee, Crafting. Add “Mut” or “Dom” for those (e.g. <code>Melee Mut</code>).</li>
                    <li>From ASB: select tames → right-click → <b>Export → for Spreadsheet</b>, then paste.</li>
                </ol>
                <textarea bind:value={pasted} rows="7" placeholder={'Species\tName\tSex\tHP\tMelee\nRex\tBig Red\tFemale\t45\t52'} spellcheck="false"></textarea>
                <button class="btn primary" onclick={readPaste} disabled={!pasted.trim()}>Read rows</button>
            {/if}
            {#if loadError}<p class="err">{loadError}</p>{/if}
            {#if result?.error}<p class="err">{result.error} {result.inserted ? `(${result.inserted} were saved before it stopped.)` : ''}</p>{/if}
        </div>

        {#if rows.length}
            <div class="panel">
                <div class="summary">
                    <div><b class="g">{counts.ready}</b><span>ready</span></div>
                    {#if counts.noSpecies}<div><b class="r">{counts.noSpecies}</b><span>need species</span></div>{/if}
                    {#if counts.dupes}<div><b class="a">{counts.dupes}</b><span>already in vault</span></div>{/if}
                    {#if counts.dead}<div><b class="a">{counts.dead}</b><span>dead</span></div>{/if}
                </div>
                {#each notes as n}<p class="note">{n}</p>{/each}

                {#if unknownGroups.length}
                    <h3>Pick species TekOS didn't recognise</h3>
                    <div class="picks">
                        {#each unknownGroups as [src, n]}
                            <label class="pick">
                                <span class="src">{src || '(blank)'} <em>×{n}</em></span>
                                <select bind:value={picks[src]}>
                                    <option value="">Skip these</option>
                                    {#each TEKOS_SPECIES as s}<option value={s}>{s}</option>{/each}
                                </select>
                            </label>
                        {/each}
                    </div>
                {/if}

                <div class="opts">
                    {#if counts.dupes}<label><input type="checkbox" bind:checked={skipDupes} /> Skip tames already in my vault</label>{/if}
                    {#if counts.dead}<label><input type="checkbox" bind:checked={skipDead} /> Skip dead tames</label>{/if}
                </div>

                <div class="go">
                    <button class="btn primary big" onclick={runImport} disabled={busy || !toImport.length}>
                        {#if busy}Importing {progress.done}/{progress.total}…{:else}Import {toImport.length.toLocaleString()} tame{toImport.length === 1 ? '' : 's'}{/if}
                    </button>
                    <button class="btn" onclick={clearAll} disabled={busy}>Start over</button>
                </div>

                <ul class="rows">
                    {#each resolved.slice(0, showCount) as r (r.key)}
                        {@const st = rowState(r)}
                        <li class="row {st}">
                            <div class="top">
                                <span class="nm">{r.name || 'Unnamed'}</span>
                                <span class="lv">Lv {r.level}</span>
                            </div>
                            <div class="mid">
                                <span>{r.species ?? r.sourceSpecies ?? '?'}</span>
                                <span>{r.gender === 'Male' ? '♂' : r.gender === 'Female' ? '♀' : '?'}</span>
                                <span class="mono">{statLine(r)}</span>
                            </div>
                            {#if st === 'skip'}
                                <div class="iss">{r.dup ? 'Already in your vault — skipped' : 'Dead — skipped'}</div>
                            {:else if !r.species}
                                <div class="iss bad">Unknown species “{r.sourceSpecies}” — pick one above</div>
                            {:else}
                                {#each r.issues.filter(i => !i.msg.startsWith('Unknown') && !i.msg.startsWith('No species') && !i.msg.startsWith('Marked dead')) as i}
                                    <div class="iss">{i.msg}</div>
                                {/each}
                            {/if}
                        </li>
                    {/each}
                </ul>
                {#if resolved.length > showCount}
                    <button class="btn more" onclick={() => (showCount += 200)}>Show more ({resolved.length - showCount} left)</button>
                {/if}


            </div>
        {/if}
    {/if}
</div>

<style>
.stage {
    --tek-blue: #00b4ff; --tek-blue-dim: rgba(0, 180, 255, 0.12); --tek-blue-border: rgba(0, 180, 255, 0.30);
    --tek-green: #10b981; --tek-amber: #f59e0b; --tek-red: #ef4444;
    --tek-text: #e2e8f0; --tek-text-dim: #64748b;
    --tek-mono: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
    position: relative; z-index: 2;
    min-height: 100vh;
    padding: 70px 24px 80px;
    max-width: 900px;
    margin: 0 auto;
    color: var(--tek-text);
}
.panel {
    background: rgba(8, 14, 28, 0.85);
    border: 1px solid var(--tek-blue-border);
    border-radius: 10px;
    padding: 20px;
    margin-top: 16px;
}
.panel.done h2 { color: var(--tek-green); font-size: 1.2rem; margin-bottom: 8px; }
.dim { color: var(--tek-text-dim); }
.btns, .go { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 16px; }
.tabs { display: flex; gap: 6px; margin-top: 20px; flex-wrap: wrap; }
.tabs button {
    flex: 1 1 200px;
    background: transparent; color: var(--tek-text-dim);
    border: 1px solid var(--tek-blue-border); border-radius: 8px;
    padding: 11px 14px; font: inherit; font-weight: 600; cursor: pointer;
}
.tabs button.active { background: var(--tek-blue-dim); color: var(--tek-blue); border-color: var(--tek-blue); }
.how { padding-left: 20px; margin-bottom: 14px; line-height: 1.6; font-size: 0.92rem; }
.how li { margin-bottom: 4px; }
code { font-family: var(--tek-mono); font-size: 0.85em; background: rgba(255,255,255,0.06); padding: 1px 5px; border-radius: 4px; }
.hint { margin-top: 14px; font-size: 0.82rem; color: var(--tek-text-dim); }
.hint a { color: var(--tek-blue); }
.btn {
    display: inline-flex; align-items: center; justify-content: center;
    font: inherit; font-weight: 700; font-size: 0.82rem; letter-spacing: 0.06em;
    padding: 10px 18px; border-radius: 7px; cursor: pointer;
    background: transparent; color: var(--tek-text); border: 1px solid var(--tek-blue-border);
    text-decoration: none;
}
.btn.primary { background: linear-gradient(135deg, #00c6ff 0%, #0086d4 100%); color: #001a2e; border: none; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; }
.btn.big { padding: 13px 24px; font-size: 0.9rem; }
.btn.more { margin-top: 10px; width: 100%; }
.go { padding-bottom: 6px; }
.file { position: relative; overflow: hidden; }
.file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.file-name { margin-left: 10px; font-size: 0.85rem; word-break: break-all; }
textarea {
    width: 100%; margin-bottom: 12px;
    background: rgba(0,0,0,0.35); color: var(--tek-text);
    border: 1px solid var(--tek-blue-border); border-radius: 7px;
    padding: 10px; font-family: var(--tek-mono); font-size: 0.8rem; resize: vertical;
}
.err { margin-top: 12px; color: var(--tek-red); font-size: 0.9rem; }
.note { margin-top: 8px; color: var(--tek-amber); font-size: 0.85rem; }
.summary { display: flex; gap: 22px; flex-wrap: wrap; }
.summary div { display: flex; flex-direction: column; }
.summary b { font-size: 1.6rem; font-family: var(--tek-mono); }
.summary span { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--tek-text-dim); }
.g { color: var(--tek-green); } .r { color: var(--tek-red); } .a { color: var(--tek-amber); }
h3 { margin: 20px 0 10px; font-size: 0.95rem; }
.picks { display: grid; gap: 8px; }
.pick { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.pick .src { flex: 1 1 160px; font-weight: 600; word-break: break-word; }
.pick em { color: var(--tek-text-dim); font-style: normal; font-weight: 400; }
.pick select, .opts input { accent-color: var(--tek-blue); }
.pick select {
    flex: 1 1 200px; min-width: 0; max-width: 100%;
    background: #0a1222; color: var(--tek-text); border: 1px solid var(--tek-blue-border);
    border-radius: 6px; padding: 8px; font: inherit;
}
.opts { display: flex; flex-direction: column; gap: 8px; margin: 18px 0 6px; font-size: 0.9rem; }
.opts label { display: flex; gap: 8px; align-items: center; cursor: pointer; }
.rows { list-style: none; margin-top: 14px; display: grid; gap: 6px; }
.row { border: 1px solid rgba(255,255,255,0.08); border-left: 3px solid var(--tek-green); border-radius: 6px; padding: 9px 12px; background: rgba(0,0,0,0.2); }
.row.warn { border-left-color: var(--tek-amber); }
.row.bad { border-left-color: var(--tek-red); }
.row.skip { opacity: 0.5; border-left-color: var(--tek-text-dim); }
.top { display: flex; justify-content: space-between; gap: 10px; }
.nm { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.lv { font-family: var(--tek-mono); color: var(--tek-blue); flex-shrink: 0; }
.mid { display: flex; gap: 12px; flex-wrap: wrap; font-size: 0.82rem; color: var(--tek-text-dim); margin-top: 3px; }
.mono { font-family: var(--tek-mono); }
.iss { font-size: 0.78rem; color: var(--tek-amber); margin-top: 4px; }
.iss.bad { color: var(--tek-red); }

@media (max-width: 600px) {
    .stage { padding: 60px 12px 70px; }
    .panel { padding: 14px; }
    .summary { gap: 16px; }
    .go .btn { flex: 1 1 100%; }
}
</style>
