<script lang="ts">
    import { loadSpeciesDb } from '$lib/speciesDb';
    import ThrallTypePicker from '$lib/components/ThrallTypePicker.svelte';
    import { withoutThrallTypes } from '$lib/thralls';
    import { onMount, tick } from 'svelte';
    import { goto } from '$app/navigation';
    import MutationCounterInput from '$lib/components/MutationCounterInput.svelte';
    import PhotoStatReader, { type PhotoApply } from '$lib/components/PhotoStatReader.svelte';
    import { counterFields } from '$lib/mutationCounter';
    import { page } from '$app/stores';
    import { computeBadges } from '$lib/badges';
    import CreatureNotesFields from '$lib/components/CreatureNotesFields.svelte';
    import PageHeader from '$lib/components/PageHeader.svelte';
    import type { PageData } from './$types';

    let { data }: { data: PageData } = $props();

    type StatKey = 'HP' | 'STA' | 'OXY' | 'FOOD' | 'WGT' | 'MEL' | 'CRA';
    const STATS: StatKey[] = ['HP', 'STA', 'OXY', 'FOOD', 'WGT', 'MEL', 'CRA'];

    type Mode = 'manual' | 'screenshot';
    let mode = $state<Mode>('manual');

    // ── Form state ──────────────────────────────────────────────────────────
    let fSpecies = $state($page.url.searchParams.get('species') ?? '');
    let fName    = $state('');
    let fLevel   = $state(1);
    let fGender  = $state<'M' | 'F' | '?'>('M');
    let fServer  = $state('');
    let fNotes   = $state('');
    let fMutsM   = $state('');
    let fMutsP   = $state('');
    let fStats   = $state<Record<StatKey, number>>({ HP:0, STA:0, OXY:0, FOOD:0, WGT:0, MEL:0, CRA:0 });
    let fMuts    = $state<Record<StatKey, number>>({ HP:0, STA:0, OXY:0, FOOD:0, WGT:0, MEL:0, CRA:0 });
    // Domestic = levels the player put in after taming. Counts toward Boss Ready /
    // Specialist / Underdog totals, never Prize Bloodline (wild stats only).
    let fDom     = $state<Record<StatKey, number>>({ HP:0, STA:0, OXY:0, FOOD:0, WGT:0, MEL:0, CRA:0 });

    let founderOn = $state(false);

    // Advanced fields — Color regions + Stat Genealogy live behind a collapsed
    // section by default. Most logs don't need them; serious breeders expand.
    let advancedOpen = $state(false);

    // Specimen availability + cosmetic fields (parity with Edit form).
    let fAvailBreed    = $state(false);
    let fAvailTrade    = $state(false);
    let fColorRegions  = $state<string[]>(['','','','','','']);

    // ── Stat genealogy: per-stat founder attribution ────────────────────────
    let founderSources = $state<Record<StatKey, number | null>>({ HP:null, STA:null, OXY:null, FOOD:null, WGT:null, MEL:null, CRA:null });

    // Stat key → the long-form key stored on a founder's baseStats JSON (matches POST shape)
    const STAT_LONG: Record<StatKey, string> = {
        HP: 'Health', STA: 'Stamina', OXY: 'Oxygen',
        FOOD: 'Food', WGT: 'Weight', MEL: 'Melee', CRA: 'Crafting'
    };

    function onFounderPick(s: StatKey, e: Event) {
        const sel = e.target as HTMLSelectElement;
        const raw = sel.value;
        const id = raw === '' || raw === 'null' ? null : Number(raw);
        founderSources[s] = id;
        if (id === null) return;
        const founder = (data?.founders ?? []).find(f => f.id === id);
        if (!founder) return;
        const long = STAT_LONG[s];
        // Try long key (Health) then short (HP) then lowercase
        const bs = founder.baseStats ?? {};
        const v = (bs as Record<string, number>)[long]
            ?? (bs as Record<string, number>)[s]
            ?? (bs as Record<string, number>)[long.toLowerCase()];
        if (typeof v === 'number') fStats[s] = v;
    }



    let speciesList = $state<string[]>([]);
    let saving = $state(false);
    let error  = $state('');


    onMount(async () => {
        // Species autocomplete (vault species only — loaded on demand)
        const db = await loadSpeciesDb().catch(() => null);
        if (db) speciesList = Object.keys(db).sort();
    });

    // ── Live preview derived ────────────────────────────────────────────────
    const badges = $derived(computeBadges(
        { Health: fStats.HP, Stamina: fStats.STA, Oxygen: fStats.OXY, Food: fStats.FOOD, Weight: fStats.WGT, Melee: fStats.MEL, Crafting: fStats.CRA },
        { Health: fMuts.HP, Stamina: fMuts.STA, Oxygen: fMuts.OXY, Food: fMuts.FOOD, Weight: fMuts.WGT, Melee: fMuts.MEL, Crafting: fMuts.CRA },
        fSpecies.trim(),
        { Health: fDom.HP, Stamina: fDom.STA, Oxygen: fDom.OXY, Food: fDom.FOOD, Weight: fDom.WGT, Melee: fDom.MEL, Crafting: fDom.CRA }
    ));

    function totalLevel(s: StatKey) {
        // Mutations store TOTAL mutation levels, not events — no ×2 multiplier.
        return (fStats[s] || 0) + (fMuts[s] || 0) + (fDom[s] || 0);
    }

    function tradeBump(): string {
        if (badges.bloodline === 'diamond') return 'PRICELESS · AUCTION-ONLY';
        if (badges.bloodline === 'gold')    return '+100% TRADE VALUE';
        if (badges.bloodline === 'silver')  return '+50% TRADE VALUE';
        if (badges.bloodline === 'bronze')  return '+25% TRADE VALUE';
        return '';
    }

    function genderGlyph(g: 'M' | 'F' | '?'): string {
        return g === 'M' ? '♂' : g === 'F' ? '♀' : '?';
    }

    // Photo reader → form. Speed isn't a form field; everything else maps 1:1.
    function applyPhoto(r: PhotoApply) {
        const MAP: Record<string, StatKey> = { Health: 'HP', Stamina: 'STA', Oxygen: 'OXY', Food: 'FOOD', Weight: 'WGT', Melee: 'MEL', Crafting: 'CRA' };
        const s = { ...fStats }, m = { ...fMuts }, d = { ...fDom };
        for (const [k, t] of Object.entries(r.stats)) {
            const key = MAP[k];
            if (!key || !t) continue;
            s[key] = t[0]; m[key] = t[1]; d[key] = t[2];
        }
        fStats = s; fMuts = m; fDom = d;
        if (r.species) fSpecies = r.species;
        if (r.name) fName = r.name;
        if (r.level) fLevel = r.level;
        // Not read and not tapped → Unknown, never the form's Male default
        fGender = r.gender === 'Male' ? 'M' : r.gender === 'Female' ? 'F' : '?';
        if (r.counter) { fMutsM = String(r.counter.maternal); fMutsP = String(r.counter.paternal); }
        mode = 'manual';
        tick().then(() => document.getElementById('manualArea')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

    async function save(saveAndAddAnother = false) {
        if (!fName.trim()) { error = 'Specimen name required.'; return; }
        if (!fSpecies.trim()) { error = 'Species required.'; return; }
        saving = true; error = '';

        const genderLong = fGender === 'M' ? 'Male' : fGender === 'F' ? 'Female' : 'Unknown';

        const body = {
            name: fName.trim(),
            species: fSpecies.trim(),
            level: fLevel,
            gender: genderLong,
            server: fServer.trim() || undefined,
            notes: fNotes.trim() || undefined,
            ...counterFields(fMutsM, fMutsP),
            baseStats: {
                Health: fStats.HP, Stamina: fStats.STA, Oxygen: fStats.OXY,
                Food: fStats.FOOD, Weight: fStats.WGT, Melee: fStats.MEL, Crafting: fStats.CRA
            },
            mutations: {
                Health: fMuts.HP, Stamina: fMuts.STA, Oxygen: fMuts.OXY,
                Food: fMuts.FOOD, Weight: fMuts.WGT, Melee: fMuts.MEL, Crafting: fMuts.CRA
            },
            domestic: {
                Health: fDom.HP, Stamina: fDom.STA, Oxygen: fDom.OXY,
                Food: fDom.FOOD, Weight: fDom.WGT, Melee: fDom.MEL, Crafting: fDom.CRA
            },
            isFounder: founderOn,
            statGenealogy: founderSources,
            availableForBreeding: fAvailBreed,
            availableForTrade: fAvailTrade,
            colorRegions: fColorRegions.some(s => s.trim()) ? fColorRegions : undefined
        };

        const res = await fetch('/api/creatures', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (res.ok) {
            if (saveAndAddAnother) {
                // Reset all but species
                fName = '';
                fLevel = 1;
                fNotes = '';
                fMutsM = ''; fMutsP = '';
                fStats = { HP:0, STA:0, OXY:0, FOOD:0, WGT:0, MEL:0, CRA:0 };
                fMuts  = { HP:0, STA:0, OXY:0, FOOD:0, WGT:0, MEL:0, CRA:0 };
                fDom   = { HP:0, STA:0, OXY:0, FOOD:0, WGT:0, MEL:0, CRA:0 };
                fAvailBreed = false;
                fAvailTrade = false;
                fColorRegions = ['','','','','',''];
                saving = false;
                error = '';
            } else {
                goto('/specimens');
            }
        } else {
            const errBody = await res.json().catch(() => ({}));
            error = errBody.error ?? 'Failed to save';
            saving = false;
        }
    }
</script>

<svelte:head>
    <title>⬡ TEKOS — Add Specimen</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&family=Orbitron:wght@500;700;900&family=Crimson+Pro:ital,wght@1,400&display=swap" rel="stylesheet" />
</svelte:head>

<div class="stage">

    <PageHeader
        title="Add Specimen"
        crumbs={[
            { label: 'Dashboard', href: '/dossier' },
            { label: 'Specimens', href: '/specimens' },
            { label: 'Add Specimen' }
        ]}
        sub="Record a new bloodline into your specimens"
    />

    <!-- Mode tabs -->
    <div class="mode-tabs">
        <button class="mode-tab" class:active={mode === 'manual'} onclick={() => mode = 'manual'} data-mode="manual">
            <svg class="mt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Manual Entry
        </button>
        <button class="mode-tab" class:active={mode === 'screenshot'} onclick={() => mode = 'screenshot'} data-mode="screenshot">
            <svg class="mt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>
            Add Photo
        </button>
    </div>

    <!-- Shell -->
    <div class="builder-shell">

        <!-- ═══════════════ FORM COLUMN ═══════════════ -->
        <div class="form-col">

            <!-- Photo / screenshot reader (PaddleOCR on-device, src/lib/ocr/). -->
            <div class="dropzone" class:visible={mode === 'screenshot'} id="dropzoneShot" style={mode === 'screenshot' ? 'min-height:auto; padding:24px' : ''}>
                <PhotoStatReader onapply={applyPhoto} />
            </div>

            <!-- Manual form -->
            <div class="manual-area" class:hidden={mode !== 'manual'} id="manualArea">

                <!-- IDENTITY -->
                <div class="form-section">
                    <div class="form-section-head">
                        <div class="form-section-title">Identity</div>
                    </div>
                    <div class="field-grid">
                        <div class="field">
                            <div class="field-label">Species <span class="req">*</span></div>
                            <input class="field-input" id="fSpecies" list="speciesList" placeholder="e.g. Yutyrannus" bind:value={fSpecies} />
                            <datalist id="speciesList">
                                {#each withoutThrallTypes(speciesList) as s}<option value={s}></option>{/each}
                            </datalist>
                        </div>
                        <div class="field">
                            <div class="field-label">Specimen name <span class="req">*</span></div>
                            <input class="field-input" id="fName" placeholder="e.g. Roar" bind:value={fName} />
                        </div>
                        <div class="field">
                            <div class="field-label">Level</div>
                            <input class="field-input" id="fLevel" type="number" min="1" max="999" bind:value={fLevel} />
                        </div>
                    </div>
                    <div class="field-grid cols-2" style="margin-top: 12px;">
                        <div class="field">
                            <div class="field-label">Gender</div>
                            <div class="gender-toggle" id="genderToggle">
                                <button class="gender-opt" class:active={fGender === 'M'} onclick={() => fGender = 'M'} data-g="M">♂ Male</button>
                                <button class="gender-opt" class:active={fGender === 'F'} onclick={() => fGender = 'F'} data-g="F">♀ Female</button>
                                <button class="gender-opt" class:active={fGender === '?'} onclick={() => fGender = '?'} data-g="?">? Unknown</button>
                            </div>
                        </div>
                        <ThrallTypePicker bind:species={fSpecies} {speciesList} />
                        <div class="field">
                            <div class="field-label">Home server</div>
                            <select class="field-select" id="fServer" bind:value={fServer}>
                                <option value="">— Not assigned —</option>
                                {#each (data?.servers ?? []) as srv}
                                    <option value={srv.name}>{srv.map ? `${srv.name} · ${srv.map}` : srv.name}</option>
                                {/each}
                            </select>
                            {#if (data?.servers ?? []).length === 0}
                                <div class="form-section-hint" style="margin-top:4px">
                                    No servers linked. Add servers in <a href="/settings#cluster" style="color:var(--tek-blue)">Settings → Cluster</a>.
                                </div>
                            {/if}
                        </div>
                    </div>
                </div>

                <!-- BASE STATS + MUTATIONS -->
                <div class="form-section">
                    <div class="form-section-head">
                        <div class="form-section-title">Stats · Base, Mutations & Domestic</div>
                    </div>
                    <div class="form-section-hint stats-hint-short">Base = wild levels · Mut = mutation levels · Dom = levels you added</div>
                    <div class="form-section-hint stats-hint-long">
                        Per stat, as your in-game panel shows it: <strong>base</strong> (wild levels at tame), <strong>mutations</strong> (total mutation levels) and <strong>domestic</strong> (levels you put in after taming). Total = all three. Prize Bloodline only looks at base.
                    </div>
                    <div class="stats-grid">
                        <div class="stats-head">Stat</div>
                        <div class="stats-head r">Base</div>
                        <div class="stats-head r"><span class="long">Mutations</span><span class="short">Mut</span></div>
                        <div class="stats-head r"><span class="long">Domestic</span><span class="short">Dom</span></div>
                        <div class="stats-head r">Total</div>

                        {#each STATS as s}
                            <div class="stats-input-row" data-stat={s}>
                                <div class="stats-stat-label">{s}</div>
                                <input class="stats-input base" type="number" min="0" bind:value={fStats[s]} />
                                <input class="stats-input mut" class:has-val={fMuts[s] > 0} type="number" min="0" bind:value={fMuts[s]} />
                                <input class="stats-input dom" class:has-val={fDom[s] > 0} type="number" min="0" bind:value={fDom[s]} />
                                <div class="stats-total"><span class="arrow">→</span><span class="t">{totalLevel(s)}</span></div>
                            </div>
                        {/each}
                    </div>
                    <div class="stats-help">
                        ⓘ As you type, the preview shows which Bloodline tier and Boss Ready badges this specimen will unlock.
                    </div>
                </div>

                <!-- MUTATION COUNTER (lineage, from the Ancestry screen) -->
                <div class="form-section optional">
                    <div class="form-section-head">
                        <div class="form-section-title">Mutation Counter</div>
                        <div class="optional-tag">Optional</div>
                    </div>
                    <MutationCounterInput bind:maternal={fMutsM} bind:paternal={fMutsP} />
                </div>

                <!-- FREEFORM NOTES -->
                <div class="form-section optional">
                    <div class="form-section-head">
                        <div class="form-section-title">Notes</div>
                        <div class="optional-tag">Optional</div>
                    </div>
                    <textarea class="notes-area" bind:value={fNotes} placeholder="Color mutations, behavioral quirks, breeding plans, anything else worth recording…"></textarea>
                </div>

                <!-- ADVANCED — Stat Genealogy + Availability + Color regions (collapsed by default) -->
                <div class="form-section optional">
                    <button
                        type="button"
                        class="advanced-toggle"
                        class:open={advancedOpen}
                        onclick={() => advancedOpen = !advancedOpen}
                        aria-expanded={advancedOpen}
                    >
                        <span class="adv-caret">{advancedOpen ? '▾' : '▸'}</span>
                        <span class="adv-label">Advanced</span>
                        <span class="adv-sub">Stat Genealogy · Availability · Color regions</span>
                    </button>

                    {#if advancedOpen}
                        <div class="advanced-body">
                            <!-- Stat Genealogy -->
                            <div class="advanced-sub-section">
                                <div class="advanced-sub-title">Stat Genealogy</div>
                                <div class="form-section-hint">
                                    For consolidation breeding — track which high stat came from which tame. This populates from the tames marked as Founders on the specimen's detail page.
                                </div>
                                <div class="genealogy-grid">
                                    {#each STATS as s}
                                        <div class="gen-stat-label">{s}</div>
                                        <select class="gen-select" value={founderSources[s] ?? ''} onchange={(e) => onFounderPick(s, e)}>
                                            <option value="">— No founder —</option>
                                            {#each (data?.founders ?? []) as f (f.id)}
                                                <option value={f.id}>{f.name || '(unnamed)'} · {f.species}</option>
                                            {/each}
                                        </select>
                                    {/each}
                                </div>
                                {#if (data?.founders ?? []).length === 0}
                                    <div class="form-section-hint" style="margin-top:8px">
                                        No founders yet. Mark a tame as a founder via the toggle below or from any specimen's detail page.
                                    </div>
                                {/if}
                                <div class="founder-toggle-row">
                                    <div class="toggle" class:on={founderOn} id="founderToggle" onclick={() => founderOn = !founderOn} role="button" tabindex="0" onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { founderOn = !founderOn; } }}></div>
                                    <div class="founder-toggle-label">
                                        <span class="t">Mark this specimen as a founder</span>
                                        <span class="d">Adds it to the Founders Index — its base stats can then be cited as origin for future descendants.</span>
                                    </div>
                                </div>
                            </div>

                            <!-- Availability + Color regions -->
                            <div class="advanced-sub-section">
                                <div class="advanced-sub-title">Availability & Colors</div>
                                <CreatureNotesFields
                                    bind:availableForBreeding={fAvailBreed}
                                    bind:availableForTrade={fAvailTrade}
                                    bind:colorRegions={fColorRegions}
                                />
                            </div>
                        </div>
                    {/if}
                </div>

                {#if error}
                    <div class="form-error">{error}</div>
                {/if}

                <!-- Action bar -->
                <div class="action-bar">
                    <a class="btn ghost" href="/specimens">Cancel</a>
                    <div class="spacer"></div>
                    <button class="btn" onclick={() => save(true)} disabled={saving}><span class="long">Save & Add Another</span><span class="short">Save + New</span></button>
                    <button class="btn solid" onclick={() => save(false)} disabled={saving}>{saving ? 'SAVING…' : 'Save Specimen'}</button>
                </div>

            </div>
        </div>

        <!-- ═══════════════ LIVE PREVIEW COLUMN ═══════════════ -->
        <div class="preview-col">
            <div class="preview-header"><span class="live-pip"></span>Live Preview</div>
            <div class="preview-card">
                <div class="pv-species" id="pvSpecies">{(fSpecies || '—').toUpperCase()}</div>
                <div class="pv-name" class:placeholder={!fName.trim()} id="pvName">{fName.trim() || 'Unnamed'}</div>
                <div class="pv-meta">
                    <div class="item"><span>LVL</span><span class="v" id="pvLevel">{fLevel || '—'}</span></div>
                    <div class="item"><span class="gender" class:m={fGender === 'M'} class:f={fGender === 'F'} id="pvGender">{genderGlyph(fGender)}</span></div>
                    {#if fServer.trim()}
                        <div class="item"><span>HOME</span><span class="v" id="pvServer">{fServer.trim()}</span></div>
                    {/if}
                </div>

                <div class="pv-stats">
                    <div class="pv-stats-head">
                        <div>Stat</div>
                        <div class="r">Base</div>
                        <div class="r">Mut</div>
                    </div>
                    <div id="pvStatsList">
                        {#each STATS as s}
                            <div class="pv-stat-row">
                                <span class="pv-stat-label">{s}</span>
                                <span class="pv-stat-base">{fStats[s]}</span>
                                <span class="pv-stat-mut" class:has-mut={fMuts[s] > 0}>{fMuts[s] > 0 ? `+${fMuts[s]}` : '·'}</span>
                            </div>
                        {/each}
                    </div>
                </div>

                <div class="pv-badges-block">
                    <div class="pv-badges-label">Auto-Computed Badges</div>
                    <div class="pv-badges" id="pvBadges">
                        {#if badges.bloodline}
                            <div class="pv-badge {badges.bloodline}">
                                {badges.bloodline === 'diamond' ? '✦' : badges.bloodline === 'gold' ? '◈' : '⬢'} {badges.bloodline.toUpperCase()} BLOODLINE
                            </div>
                        {/if}
                        {#if badges.bossReady}
                            <div class="pv-badge {badges.bossReady}">
                                {badges.bossReady === 'titan' ? '◆ TITAN SLAYER' :
                                 badges.bossReady === 'alpha' ? 'α ALPHA READY' :
                                 badges.bossReady === 'beta'  ? 'β BETA READY'  :
                                 'γ GAMMA READY'}
                            </div>
                        {/if}
                        {#each Object.entries(badges.roles) as [role, tier]}
                            <div class="pv-badge role">
                                {role === 'tank' ? '▣ TANK' :
                                 role === 'dps' ? '⚔ DPS' :
                                 role === 'bruiser' ? '⚒ BRUISER' :
                                 role === 'vanguard' ? '⤳ VANGUARD' :
                                 role === 'packmaster' ? '⚖ PACKMASTER' :
                                 role === 'endurance' ? '⟁ ENDURANCE' :
                                 role.toUpperCase()} · {tier?.toUpperCase()}
                            </div>
                        {/each}
                        {#if badges.underdog}
                            <div class="pv-badge {badges.underdog}">
                                ⬡ {badges.underdog.toUpperCase()} UNDERDOG
                            </div>
                        {/if}
                        {#if !badges.bloodline && !badges.bossReady && Object.keys(badges.roles).length === 0 && !badges.underdog}
                            <div class="pv-badges-empty">No badges yet — keep breeding.</div>
                        {/if}
                    </div>
                    {#if tradeBump()}
                        <div class="pv-value-bump" id="pvValue"><span class="x">✦</span>{tradeBump()}</div>
                    {/if}
                </div>
            </div>
        </div>

    </div>

</div>

<style>
:root {
    --tek-bg:           #050812;
    --tek-blue:         #00b4ff;
    --tek-blue-dim:     rgba(0, 180, 255, 0.12);
    --tek-blue-border:  rgba(0, 180, 255, 0.30);
    --tek-blue-glow:    rgba(0, 180, 255, 0.50);
    --tek-purple:       #8b5cf6;
    --tek-amber:        #f59e0b;
    --tek-green:        #10b981;
    --tek-red:          #ef4444;
    --tek-pink:         #f472b6;
    --tek-text:         #e2e8f0;
    --tek-text-dim:     #64748b;
    --tek-text-faint:   #334155;

    --tier-bronze:      #cd7f32;
    --tier-silver:      #c8c8d2;
    --tier-gold:        #ffd700;
    --tier-diamond:     #00b4ff;

    --tek-font:         'Inter', system-ui, sans-serif;
    --tek-display:      'Orbitron', 'Inter', system-ui, sans-serif;
    --tek-mono:         'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
    --tek-serif:        'Crimson Pro', Georgia, serif;
}

:global(*), :global(*::before), :global(*::after) { box-sizing: border-box; margin: 0; padding: 0; }
:global(html), :global(body) {
    background: var(--tek-bg);
    color: var(--tek-text);
    font-family: var(--tek-font);
    min-height: 100vh;
    overflow-x: hidden;
    -webkit-font-smoothing: antialiased;
}
:global(body::before) {
    content: '';
    position: fixed;
    inset: 0;
    background-image:
        radial-gradient(ellipse 60% 50% at 20% 10%, rgba(0,180,255,0.10) 0%, transparent 50%),
        radial-gradient(ellipse 55% 50% at 85% 90%, rgba(139,92,246,0.08) 0%, transparent 55%);
    pointer-events: none;
    z-index: 0;
}

.stage {
    position: relative; z-index: 2;
    min-height: 100vh;
    padding: 60px 24px 80px;
    max-width: 1320px;
    margin: 0 auto;
}

/* ═════════════════════════════════════════════════════════════════════════
   PAGE HEADER
   ═════════════════════════════════════════════════════════════════════════ */
/* page-header / page-title / page-sub / breadcrumb styles now live in static/tekos.css */

/* ═════════════════════════════════════════════════════════════════════════
   IMPORT MODE TABS
   ═════════════════════════════════════════════════════════════════════════ */
.mode-tabs {
    display: flex;
    gap: 4px;
    margin-bottom: 22px;
    border-bottom: 1px solid rgba(0,180,255,0.15);
}
.mode-tab {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    color: var(--tek-text-dim);
    font-family: var(--tek-mono);
    font-size: 0.74rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    padding: 12px 18px;
    cursor: pointer;
    transition: all 0.15s;
    display: flex; align-items: center; gap: 8px;
}
.mode-tab:hover { color: var(--tek-text); }
.mode-tab.active {
    color: var(--tek-blue);
    border-bottom-color: var(--tek-blue);
    text-shadow: 0 0 8px var(--tek-blue-glow);
}
.mode-tab .mt-icon {
    width: 14px; height: 14px;
    opacity: 0.7;
}
.mode-tab.active .mt-icon { opacity: 1; }

/* ═════════════════════════════════════════════════════════════════════════
   TWO-COLUMN LAYOUT — FORM + LIVE PREVIEW
   ═════════════════════════════════════════════════════════════════════════ */
.builder-shell {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    gap: 24px;
    align-items: start;
}
@media (max-width: 1000px) {
    .builder-shell { grid-template-columns: 1fr; }
}

/* Form column */
.form-col { min-width: 0; }
.form-section {
    background: linear-gradient(160deg, rgba(10,18,44,0.85) 0%, rgba(4,8,20,0.96) 100%);
    border: 1px solid rgba(0,180,255,0.18);
    clip-path: polygon(12px 0%, 100% 0%, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0% 100%, 0% 12px);
    padding: 20px 24px 22px;
    margin-bottom: 14px;
    position: relative;
    backdrop-filter: blur(8px);
}
.form-section::before {
    content: '';
    position: absolute;
    left: 0; top: 12px; bottom: 0;
    width: 2px;
    background: linear-gradient(180deg, var(--tek-blue), var(--tek-purple));
    box-shadow: 0 0 8px var(--tek-blue-glow);
}
.form-section.optional::before {
    background: linear-gradient(180deg, var(--tek-purple), rgba(139,92,246,0.3));
}
.form-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
    padding-bottom: 10px;
    border-bottom: 1px solid rgba(0,180,255,0.10);
}
.form-section-title {
    font-family: var(--tek-display);
    font-size: 0.88rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--tek-text);
    display: flex; align-items: center; gap: 8px;
}
.form-section-title::before {
    content: '▸';
    color: var(--tek-blue);
}
.form-section.optional .form-section-title::before { color: var(--tek-purple); }
.optional-tag {
    font-family: var(--tek-mono);
    font-size: 0.60rem;
    letter-spacing: 0.18em;
    color: var(--tek-purple);
    border: 1px solid rgba(139,92,246,0.40);
    padding: 2px 7px;
    text-transform: uppercase;
}

/* Advanced collapse — Stat Genealogy + Availability + Color regions */
.advanced-toggle {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    background: transparent;
    border: none;
    padding: 6px 0;
    cursor: pointer;
    text-align: left;
    font-family: var(--tek-mono);
    color: var(--tek-text);
    transition: color 0.15s;
}
.advanced-toggle:hover { color: var(--tek-blue); }
.advanced-toggle .adv-caret {
    color: var(--tek-purple);
    font-size: 0.9rem;
    width: 12px;
}
.advanced-toggle .adv-label {
    font-size: 0.82rem;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    font-weight: 700;
}
.advanced-toggle .adv-sub {
    font-size: 0.66rem;
    letter-spacing: 0.06em;
    color: var(--tek-text-faint);
    text-transform: none;
}
.advanced-body {
    margin-top: 14px;
    padding: 16px;
    background: rgba(139,92,246,0.04);
    border: 1px dashed rgba(139,92,246,0.22);
    display: flex;
    flex-direction: column;
    gap: 22px;
}
.advanced-sub-section { display: flex; flex-direction: column; gap: 10px; }
.advanced-sub-title {
    font-family: var(--tek-mono);
    font-size: 0.72rem;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--tek-purple);
    font-weight: 700;
}
.form-section-hint {
    font-family: var(--tek-mono);
    font-size: 0.70rem;
    color: var(--tek-text-dim);
    letter-spacing: 0.06em;
    margin-bottom: 12px;
    line-height: 1.5;
}

/* Form rows / fields */
.field-grid {
    display: grid;
    grid-template-columns: 1.4fr 1fr 1fr;
    gap: 12px;
}
.field-grid.cols-2 { grid-template-columns: 1fr 1fr; }
.field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
}
.field-label {
    font-family: var(--tek-mono);
    font-size: 0.62rem;
    letter-spacing: 0.18em;
    color: var(--tek-text-dim);
    text-transform: uppercase;
}
.field-label .req { color: var(--tek-amber); margin-left: 3px; }
.field-input,
.field-select {
    background: rgba(5,8,18,0.65);
    border: 1px solid rgba(100,116,139,0.25);
    color: var(--tek-text);
    font-family: var(--tek-mono);
    font-size: 0.84rem;
    padding: 9px 12px;
    clip-path: polygon(5px 0%, 100% 0%, calc(100% - 5px) 100%, 0% 100%);
    transition: all 0.15s;
    width: 100%;
    min-width: 0;
}
.field-input::placeholder { color: var(--tek-text-faint); }
.field-input:focus,
.field-select:focus {
    outline: none;
    border-color: var(--tek-blue);
    box-shadow: 0 0 0 1px var(--tek-blue), 0 0 10px rgba(0,180,255,0.20);
    background: rgba(5,8,18,0.85);
}
.field-select {
    appearance: none;
    -webkit-appearance: none;
    background-image: linear-gradient(45deg, transparent 50%, var(--tek-blue) 50%), linear-gradient(135deg, var(--tek-blue) 50%, transparent 50%);
    background-position: calc(100% - 16px) 50%, calc(100% - 11px) 50%;
    background-size: 5px 5px;
    background-repeat: no-repeat;
    padding-right: 30px;
}
.gender-toggle {
    display: flex;
    gap: 2px;
    background: rgba(5,8,18,0.65);
    border: 1px solid rgba(100,116,139,0.25);
    clip-path: polygon(5px 0%, 100% 0%, calc(100% - 5px) 100%, 0% 100%);
    padding: 2px;
}
.gender-opt {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--tek-text-dim);
    font-family: var(--tek-mono);
    font-size: 0.74rem;
    letter-spacing: 0.12em;
    padding: 7px 0;
    cursor: pointer;
    text-transform: uppercase;
    transition: all 0.15s;
}
.gender-opt.active {
    background: rgba(0,180,255,0.15);
    color: var(--tek-blue);
    text-shadow: 0 0 6px var(--tek-blue-glow);
}

/* ═════════════════════════════════════════════════════════════════════════
   STATS GRID — Base + Mutations
   ═════════════════════════════════════════════════════════════════════════ */
.stats-grid {
    display: grid;
    grid-template-columns: 62px 1fr 1fr 1fr 52px;
    gap: 8px 10px;
    align-items: center;
}
/* Small phones: let the number columns shrink instead of pushing Total off-screen */
@media (max-width: 420px) {
    .stats-grid { grid-template-columns: 48px repeat(3, minmax(0, 1fr)) 40px; gap: 6px; }
    .stats-grid input { min-width: 0; width: 100%; }
}
.ss-col {
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.ss-head {
    font-family: var(--tek-mono);
    font-size: 0.62rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    margin-bottom: 4px;
    padding-bottom: 4px;
    border-bottom: 1px solid rgba(255,255,255,0.06);
}
.ss-head.ok { color: var(--tek-green); }
.ss-head.no { color: var(--tek-red, #ef4444); }
.ss-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-family: var(--tek-mono);
    font-size: 0.78rem;
    color: var(--tek-text-dim);
    padding: 2px 0;
}
.ss-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px; height: 18px;
    font-weight: 800;
    font-size: 0.78rem;
    clip-path: polygon(3px 0%, 100% 0%, calc(100% - 3px) 100%, 0% 100%);
}
.ss-mark.ok {
    background: rgba(34, 197, 94, 0.12);
    color: var(--tek-green);
    border: 1px solid rgba(34, 197, 94, 0.45);
}
.ss-mark.no {
    background: rgba(239, 68, 68, 0.10);
    color: #ef4444;
    border: 1px solid rgba(239, 68, 68, 0.40);
}
.ghost-btn {
    background: rgba(0, 180, 255, 0.06);
    border: 1px solid rgba(0, 180, 255, 0.22);
    color: var(--tek-text-dim);
    font-family: var(--tek-mono);
    font-size: 0.66rem;
    letter-spacing: 0.10em;
    padding: 5px 10px;
    cursor: pointer;
    clip-path: polygon(4px 0%, 100% 0%, calc(100% - 4px) 100%, 0% 100%);
    transition: background 0.15s, color 0.15s, border-color 0.15s;
    text-transform: uppercase;
}
.ghost-btn:hover {
    background: rgba(0, 180, 255, 0.14);
    color: var(--tek-text);
    border-color: rgba(0, 180, 255, 0.50);
}
.cmask {
    position: absolute;
    background: rgba(2, 6, 16, 0.72);
    pointer-events: none;
}
.rule {
    position: absolute;
    background: rgba(0, 180, 255, 0.22);
    pointer-events: none;
}
.rule.v { width: 1px; top: 0; bottom: 0; }
.rule.h { height: 1px; left: 0; right: 0; }

/* Edge handles span the entire edge, sitting half outside the box so they're
   easy to grab even when the crop is right against the image edge. */
.edge {
    position: absolute;
    touch-action: none;
}
.edge-t { top: -10px;    left: 16px;  right: 16px; height: 20px; cursor: ns-resize; }
.edge-b { bottom: -10px; left: 16px;  right: 16px; height: 20px; cursor: ns-resize; }
.edge-l { left: -10px;   top: 16px;   bottom: 16px; width: 20px; cursor: ew-resize; }
.edge-r { right: -10px;  top: 16px;   bottom: 16px; width: 20px; cursor: ew-resize; }

/* Visible cyan corner handles. Big enough to be unmissable, with a chunky
   dark outline so they stand out on any image. The hit area extends slightly
   past the visible square via offset positioning. */
.corner {
    position: absolute;
    width: 24px;
    height: 24px;
    background: #00d4ff;
    border: 3px solid #02060e;
    box-sizing: border-box;
    touch-action: none;
    box-shadow:
        0 0 0 1px rgba(0, 180, 255, 0.7),
        0 0 10px rgba(0, 180, 255, 0.60);
    z-index: 2;
    transition: background 0.12s, transform 0.12s;
}
.corner-tl { top: -12px;    left: -12px;   cursor: nwse-resize; }
.corner-tr { top: -12px;    right: -12px;  cursor: nesw-resize; }
.corner-bl { bottom: -12px; left: -12px;   cursor: nesw-resize; }
.corner-br { bottom: -12px; right: -12px;  cursor: nwse-resize; }
.corner:hover {
    background: #66e8ff;
    transform: scale(1.15);
}
.ss-mark.warn {
    background: rgba(245, 158, 11, 0.12);
    color: var(--tek-amber);
    border: 1px solid rgba(245, 158, 11, 0.45);
}
.stats-head {
    font-family: var(--tek-mono);
    font-size: 0.58rem;
    letter-spacing: 0.20em;
    color: var(--tek-text-faint);
    text-transform: uppercase;
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(0,180,255,0.10);
}
.stats-head.r { text-align: center; }
.stats-stat-label {
    font-family: var(--tek-mono);
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.16em;
    color: var(--tek-text);
    text-transform: uppercase;
    padding: 4px 0;
}
.stats-input-row {
    display: contents;
}
.stats-input {
    background: rgba(5,8,18,0.65);
    border: 1px solid rgba(100,116,139,0.25);
    color: var(--tek-text);
    font-family: var(--tek-mono);
    font-size: 0.92rem;
    padding: 7px 10px;
    text-align: right;
    clip-path: polygon(4px 0%, 100% 0%, calc(100% - 4px) 100%, 0% 100%);
    width: 100%;
    transition: all 0.15s;
    min-width: 0;
}
.stats-input:focus {
    outline: none;
    border-color: var(--tek-blue);
    box-shadow: 0 0 0 1px var(--tek-blue);
    background: rgba(5,8,18,0.85);
}
.stats-input.dom.has-val {
    color: var(--tek-green);
    border-color: rgba(34,197,94,0.40);
}
.stats-input.mut.has-val {
    color: var(--tek-blue);
    text-shadow: 0 0 6px var(--tek-blue-glow);
    border-color: rgba(0,180,255,0.40);
}
.stats-total {
    font-family: var(--tek-mono);
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--tek-blue);
    text-align: right;
    padding: 4px 8px 4px 0;
    text-shadow: 0 0 6px var(--tek-blue-glow);
}
.stats-total .arrow {
    color: var(--tek-text-faint);
    font-weight: 400;
    margin-right: 4px;
}
.stats-help {
    font-family: var(--tek-mono);
    font-size: 0.66rem;
    color: var(--tek-text-dim);
    letter-spacing: 0.08em;
    margin-top: 10px;
    padding: 8px 12px;
    background: rgba(139,92,246,0.05);
    border-left: 2px solid rgba(139,92,246,0.40);
    line-height: 1.5;
}
/* ═════════════════════════════════════════════════════════════════════════
   LINEAGE — Parent pickers
   ═════════════════════════════════════════════════════════════════════════ */
.lineage-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
}
@media (max-width: 700px) {
    .lineage-grid { grid-template-columns: 1fr; }
}
.parent-picker {
    background: rgba(5,8,18,0.5);
    border: 1px solid rgba(100,116,139,0.20);
    clip-path: polygon(8px 0%, 100% 0%, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0% 100%, 0% 8px);
    padding: 12px 14px;
}
.parent-picker-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
}
.parent-icon {
    font-family: var(--tek-mono);
    font-size: 0.66rem;
    letter-spacing: 0.16em;
    color: var(--tek-text-dim);
    text-transform: uppercase;
}
.parent-icon.mother { color: var(--tek-pink); }
.parent-icon.father { color: var(--tek-blue); }
.parent-input {
    background: rgba(5,8,18,0.65);
    border: 1px solid rgba(100,116,139,0.25);
    color: var(--tek-text);
    font-family: var(--tek-mono);
    font-size: 0.84rem;
    padding: 8px 12px;
    width: 100%;
    clip-path: polygon(5px 0%, 100% 0%, calc(100% - 5px) 100%, 0% 100%);
}
.parent-input::placeholder { color: var(--tek-text-faint); }
.parent-input:focus {
    outline: none;
    border-color: var(--tek-blue);
    box-shadow: 0 0 0 1px var(--tek-blue);
}
.parent-selected {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    background: rgba(0,180,255,0.06);
    border: 1px solid var(--tek-blue-border);
    font-family: var(--tek-mono);
    font-size: 0.78rem;
    clip-path: polygon(5px 0%, 100% 0%, calc(100% - 5px) 100%, 0% 100%);
}
/* ═════════════════════════════════════════════════════════════════════════
   STAT GENEALOGY — Founder per stat
   ═════════════════════════════════════════════════════════════════════════ */
.genealogy-grid {
    display: grid;
    grid-template-columns: 70px 1fr;
    gap: 6px 14px;
    align-items: center;
}
.gen-stat-label {
    font-family: var(--tek-mono);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.16em;
    color: var(--tek-text-dim);
    text-transform: uppercase;
}
.gen-select {
    background: rgba(5,8,18,0.65);
    border: 1px solid rgba(100,116,139,0.25);
    color: var(--tek-text);
    font-family: var(--tek-mono);
    font-size: 0.78rem;
    padding: 7px 30px 7px 12px;
    width: 100%;
    clip-path: polygon(5px 0%, 100% 0%, calc(100% - 5px) 100%, 0% 100%);
    appearance: none;
    -webkit-appearance: none;
    background-image: linear-gradient(45deg, transparent 50%, var(--tek-purple) 50%), linear-gradient(135deg, var(--tek-purple) 50%, transparent 50%);
    background-position: calc(100% - 14px) 50%, calc(100% - 9px) 50%;
    background-size: 5px 5px;
    background-repeat: no-repeat;
}
.gen-select:focus { outline: none; border-color: var(--tek-purple); }
.gen-select option { background: var(--tek-bg); color: var(--tek-text); }
.founder-toggle-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 14px;
    padding: 10px 14px;
    background: rgba(139,92,246,0.05);
    border: 1px solid rgba(139,92,246,0.25);
    clip-path: polygon(6px 0%, 100% 0%, calc(100% - 6px) 100%, 0% 100%);
}
.toggle {
    position: relative;
    width: 38px; height: 20px;
    background: rgba(15,23,42,0.9);
    border: 1px solid rgba(100,116,139,0.30);
    border-radius: 10px;
    cursor: pointer;
    transition: all 0.2s;
    flex-shrink: 0;
}
.toggle::after {
    content: '';
    position: absolute;
    top: 2px; left: 2px;
    width: 14px; height: 14px;
    background: var(--tek-text-dim);
    border-radius: 50%;
    transition: all 0.2s;
}
.toggle.on {
    background: rgba(139,92,246,0.25);
    border-color: var(--tek-purple);
}
.toggle.on::after {
    transform: translateX(18px);
    background: var(--tek-purple);
    box-shadow: 0 0 5px rgba(139,92,246,0.5);
}
.founder-toggle-label {
    flex: 1;
    font-size: 0.86rem;
}
.founder-toggle-label .t {
    color: var(--tek-text);
    font-weight: 600;
    display: block;
    margin-bottom: 2px;
}
.founder-toggle-label .d {
    color: var(--tek-text-dim);
    font-size: 0.74rem;
    line-height: 1.4;
}

/* Notes textarea */
.notes-area {
    background: rgba(5,8,18,0.65);
    border: 1px solid rgba(100,116,139,0.25);
    color: var(--tek-text);
    font-family: var(--tek-font);
    font-size: 0.86rem;
    padding: 10px 14px;
    width: 100%;
    min-height: 80px;
    resize: vertical;
    clip-path: polygon(6px 0%, 100% 0%, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0% 100%, 0% 6px);
    line-height: 1.5;
}
.notes-area:focus {
    outline: none;
    border-color: var(--tek-blue);
    box-shadow: 0 0 0 1px var(--tek-blue);
}

.form-error {
    margin: 10px 0;
    padding: 10px 14px;
    background: rgba(239,68,68,0.08);
    border-left: 2px solid var(--tek-red);
    color: var(--tek-red);
    font-family: var(--tek-mono);
    font-size: 0.78rem;
}

/* ═════════════════════════════════════════════════════════════════════════
   ACTION BAR (bottom of form)
   ═════════════════════════════════════════════════════════════════════════ */
.action-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 20px;
    background: linear-gradient(160deg, rgba(10,18,44,0.85) 0%, rgba(4,8,20,0.96) 100%);
    border: 1px solid rgba(0,180,255,0.18);
    clip-path: polygon(10px 0%, 100% 0%, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0% 100%, 0% 10px);
}
.action-bar .spacer { flex: 1; }
.btn {
    background: rgba(0,180,255,0.08);
    border: 1px solid var(--tek-blue-border);
    color: var(--tek-blue);
    font-family: var(--tek-mono);
    font-size: 0.74rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    padding: 10px 16px;
    cursor: pointer;
    clip-path: polygon(6px 0%, 100% 0%, calc(100% - 6px) 100%, 0% 100%);
    transition: all 0.15s;
    text-decoration: none;
    display: inline-block;
}
.btn:hover {
    background: rgba(0,180,255,0.18);
    box-shadow: 0 0 12px rgba(0,180,255,0.30);
}
.btn.ghost {
    background: transparent;
    border-color: rgba(100,116,139,0.30);
    color: var(--tek-text-dim);
}
.btn.ghost:hover {
    border-color: var(--tek-text);
    color: var(--tek-text);
    box-shadow: none;
}
.btn.solid {
    background: linear-gradient(90deg, var(--tek-blue), var(--tek-purple));
    color: #050812;
    border: none;
    font-weight: 700;
    padding: 11px 22px;
}
.btn.solid:hover {
    box-shadow: 0 0 16px rgba(0,180,255,0.45);
}

/* ═════════════════════════════════════════════════════════════════════════
   LIVE PREVIEW CARD (right column, sticky)
   ═════════════════════════════════════════════════════════════════════════ */
.preview-col {
    position: sticky;
    top: 24px;
}
.preview-header {
    font-family: var(--tek-mono);
    font-size: 0.62rem;
    letter-spacing: 0.20em;
    color: var(--tek-text-faint);
    text-transform: uppercase;
    margin-bottom: 8px;
    padding-left: 4px;
    display: flex; align-items: center; gap: 6px;
}
.preview-header .live-pip {
    display: inline-block;
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--tek-green);
    box-shadow: 0 0 5px rgba(16,185,129,0.6);
    animation: livePulse 1.6s ease-in-out infinite;
}
@keyframes livePulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
}

.preview-card {
    position: relative;
    background: linear-gradient(160deg, rgba(10,18,44,0.95) 0%, rgba(4,8,20,0.99) 100%);
    border: 1px solid var(--tek-blue-border);
    clip-path: polygon(14px 0%, 100% 0%, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0% 100%, 0% 14px);
    padding: 18px 20px 16px;
    overflow: hidden;
    backdrop-filter: blur(8px);
    box-shadow: 0 0 32px rgba(0,180,255,0.10);
}
.preview-card::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image:
        repeating-linear-gradient(60deg, rgba(0,180,255,0.04) 0 1px, transparent 1px 20px),
        repeating-linear-gradient(-60deg, rgba(0,180,255,0.04) 0 1px, transparent 1px 20px);
    pointer-events: none;
    opacity: 0.6;
}
.preview-card > * { position: relative; z-index: 1; }

.pv-species {
    font-family: var(--tek-mono);
    font-size: 0.66rem;
    letter-spacing: 0.20em;
    color: var(--tek-blue);
    text-transform: uppercase;
    margin-bottom: 4px;
}
.pv-name {
    font-family: var(--tek-display);
    font-size: 1.4rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1.1;
    background: linear-gradient(180deg, #ffffff 0%, #a5d8ff 70%, rgba(0,180,255,0.5) 100%);
    -webkit-background-clip: text; background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 0 8px rgba(0,180,255,0.30));
    text-transform: uppercase;
    margin-bottom: 8px;
    word-break: break-word;
    min-height: 1.4rem;
}
.pv-name.placeholder {
    color: var(--tek-text-faint);
    -webkit-text-fill-color: var(--tek-text-faint);
    font-style: italic;
    filter: none;
    background: none;
}
.pv-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    font-family: var(--tek-mono);
    font-size: 0.66rem;
    letter-spacing: 0.10em;
    color: var(--tek-text-dim);
    text-transform: uppercase;
    margin-bottom: 14px;
    padding-bottom: 12px;
    border-bottom: 1px solid rgba(0,180,255,0.10);
}
.pv-meta .item { display: flex; align-items: center; gap: 4px; }
.pv-meta .item .v { color: var(--tek-text); }
.pv-meta .gender.m { color: var(--tek-blue); }
.pv-meta .gender.f { color: var(--tek-pink); }

/* Stat rows in preview */
.pv-stats {
    display: flex;
    flex-direction: column;
    margin-bottom: 14px;
}
.pv-stats-head {
    display: grid;
    grid-template-columns: 55px 1fr 1fr;
    gap: 10px;
    font-family: var(--tek-mono);
    font-size: 0.56rem;
    letter-spacing: 0.20em;
    color: var(--tek-text-faint);
    text-transform: uppercase;
    padding-bottom: 5px;
    margin-bottom: 4px;
    border-bottom: 1px solid rgba(0,180,255,0.06);
}
.pv-stats-head .r { text-align: right; }
.pv-stat-row {
    display: grid;
    grid-template-columns: 55px 1fr 1fr;
    gap: 10px;
    padding: 4px 0;
    align-items: baseline;
    border-bottom: 1px dashed rgba(100,116,139,0.10);
}
.pv-stat-row:last-child { border-bottom: none; }
.pv-stat-label {
    font-family: var(--tek-mono);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.16em;
    color: var(--tek-text-dim);
    text-transform: uppercase;
}
.pv-stat-base {
    font-family: var(--tek-mono);
    font-size: 0.9rem;
    color: var(--tek-text);
    text-align: right;
}
.pv-stat-mut {
    font-family: var(--tek-mono);
    font-size: 0.86rem;
    text-align: right;
    color: var(--tek-text-faint);
}
.pv-stat-mut.has-mut {
    color: var(--tek-blue);
    text-shadow: 0 0 6px var(--tek-blue-glow);
    font-weight: 700;
}

/* Computed-badges block under stats */
.pv-badges-block {
    padding-top: 12px;
    border-top: 1px solid rgba(0,180,255,0.10);
}
.pv-badges-label {
    font-family: var(--tek-mono);
    font-size: 0.58rem;
    letter-spacing: 0.20em;
    color: var(--tek-text-faint);
    text-transform: uppercase;
    margin-bottom: 8px;
}
.pv-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
.pv-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: var(--tek-mono);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    padding: 4px 8px;
    clip-path: polygon(4px 0%, 100% 0%, calc(100% - 4px) 100%, 0% 100%);
}
.pv-badge.bronze  { background: rgba(205,127,50,0.10);  color: var(--tier-bronze); border: 1px solid rgba(205,127,50,0.40); }
.pv-badge.silver  { background: rgba(200,200,210,0.10); color: var(--tier-silver); border: 1px solid rgba(200,200,210,0.40); }
.pv-badge.gold    { background: rgba(255,215,0,0.10);   color: var(--tier-gold);   border: 1px solid rgba(255,215,0,0.40); }
.pv-badge.diamond { background: rgba(0,180,255,0.12);   color: var(--tier-diamond);border: 1px solid var(--tek-blue);   box-shadow: 0 0 8px rgba(0,180,255,0.30); }
.pv-badge.gamma   { background: rgba(16,185,129,0.10);  color: var(--tek-green);   border: 1px solid rgba(16,185,129,0.40); }
.pv-badge.beta    { background: rgba(0,180,255,0.10);   color: var(--tek-blue);    border: 1px solid var(--tek-blue-border); }
.pv-badge.alpha   { background: rgba(244,114,182,0.10); color: var(--tek-pink);    border: 1px solid rgba(244,114,182,0.40); }
.pv-badge.titan   { background: rgba(0,180,255,0.15);   color: var(--tier-diamond);border: 1px solid var(--tek-blue);    box-shadow: 0 0 6px var(--tek-blue-glow); }
.pv-badge.role    { background: rgba(139,92,246,0.10);  color: var(--tek-purple);  border: 1px solid rgba(139,92,246,0.40); }
.pv-badges-empty {
    font-family: var(--tek-mono);
    font-size: 0.7rem;
    color: var(--tek-text-faint);
    font-style: italic;
    letter-spacing: 0.05em;
}

/* Trade-value bump */
.pv-value-bump {
    margin-top: 10px;
    font-family: var(--tek-mono);
    font-size: 0.7rem;
    letter-spacing: 0.10em;
    color: var(--tek-amber);
    text-transform: uppercase;
}
.pv-value-bump .x { color: var(--tek-text-faint); margin-right: 4px; }

/* Reset card while empty */
.pv-empty-message {
    padding: 20px 0 4px;
    font-family: var(--tek-serif);
    font-style: italic;
    color: var(--tek-text-faint);
    font-size: 0.9rem;
    text-align: center;
    line-height: 1.5;
}

/* Drop zone (import mode) */
.dropzone {
    background: linear-gradient(160deg, rgba(10,18,44,0.6) 0%, rgba(4,8,20,0.88) 100%);
    border: 2px dashed rgba(0,180,255,0.35);
    clip-path: polygon(14px 0%, 100% 0%, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0% 100%, 0% 14px);
    padding: 42px 30px;
    text-align: center;
    transition: all 0.2s;
    cursor: pointer;
    display: none;
}
.dropzone.visible { display: block; }
.dropzone:hover {
    border-color: var(--tek-blue);
    background: linear-gradient(160deg, rgba(10,18,44,0.7) 0%, rgba(4,8,20,0.95) 100%);
}
.dropzone-icon {
    width: 56px; height: 56px;
    margin: 0 auto 14px;
    border: 2px solid var(--tek-blue-border);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    color: var(--tek-blue);
    font-size: 1.6rem;
}
.dropzone-title {
    font-family: var(--tek-display);
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: 0.10em;
    color: var(--tek-text);
    text-transform: uppercase;
    margin-bottom: 8px;
}
.dropzone-desc {
    font-family: var(--tek-mono);
    font-size: 0.78rem;
    color: var(--tek-text-dim);
    line-height: 1.5;
    max-width: 460px;
    margin: 0 auto 16px;
}
.dropzone-coming-soon {
    margin-top: 14px;
    font-family: var(--tek-mono);
    font-size: 0.66rem;
    letter-spacing: 0.16em;
    color: var(--tek-amber);
    text-transform: uppercase;
    padding: 5px 10px;
    border: 1px solid rgba(245,158,11,0.40);
    background: rgba(245,158,11,0.08);
    display: inline-block;
}

/* Hide manual form when in import modes */
.manual-area { display: block; }
.manual-area.hidden { display: none; }

.stats-head .short { display: none; }
/* Phone: stat boxes are ~45px wide — drop side padding + spinner arrows so digits fit */
@media (max-width: 420px) {
    .stats-head .long { display: none; }
    .stats-head .short { display: inline; }
    .stats-input { padding: 7px 2px; text-align: center; -moz-appearance: textfield; appearance: textfield; }
    .stats-input::-webkit-outer-spin-button,
    .stats-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
}

.stats-hint-short { display: none; }
/* Phone: identity fields stack (were squeezed into 3 columns), gender buttons get room */
@media (max-width: 600px) {
    .field-grid { grid-template-columns: minmax(0, 1fr) 96px; align-items: end; }
    .field-grid > .field:first-child { grid-column: 1 / -1; }
    .field-grid.cols-2 { grid-template-columns: 1fr; }
    .field-grid.cols-2 > .field:first-child { grid-column: auto; }
    .gender-opt { padding-left: 2px; padding-right: 2px; letter-spacing: 0.04em; white-space: nowrap; }
    .stats-hint-long { display: none; }
    .stats-hint-short { display: block; }
}

.action-bar .btn .short { display: none; }
/* Phone: save bar stacks — main save full width on top, others share the row below */
@media (max-width: 600px) {
    .action-bar { flex-wrap: wrap; padding: 12px; gap: 8px; }
    .action-bar .spacer { display: none; }
    .action-bar .btn { flex: 1 1 0; justify-content: center; text-align: center; white-space: nowrap; padding-left: 8px; padding-right: 8px; letter-spacing: 0.06em; font-size: 0.72rem; }
    .action-bar .btn.solid { order: -1; flex: 1 1 100%; }
    .action-bar .btn .long { display: none; }
    .action-bar .btn .short { display: inline; }
}
</style>
