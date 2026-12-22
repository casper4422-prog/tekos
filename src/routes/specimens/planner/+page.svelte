<script lang="ts">
    import PageHeader from '$lib/components/PageHeader.svelte';
    import { PLAN_STATS, rankPairs, eggsFor, type PlanStat } from '$lib/breedPlanner';

    let { data } = $props();

    const SHORT: Record<PlanStat, string> = { Health: 'HP', Stamina: 'STA', Oxygen: 'OXY', Food: 'FOOD', Weight: 'WGT', Melee: 'MEL', Crafting: 'CRA' };

    // Species you can actually breed (at least one male and one female)
    const speciesList = $derived.by(() => {
        const m = new Map<string, { male: number; female: number }>();
        for (const t of data.tames) {
            const e = m.get(t.species) ?? { male: 0, female: 0 };
            if (/^m/i.test(t.gender)) e.male++; else e.female++;
            m.set(t.species, e);
        }
        return [...m.entries()].filter(([, c]) => c.male && c.female).sort((a, b) => a[0].localeCompare(b[0]));
    });

    let species = $state('');
    let stats = $state<PlanStat[]>(['Health', 'Melee']);
    $effect(() => { if (!species && speciesList.length) species = speciesList[0][0]; });

    const pool = $derived(data.tames.filter(t => t.species === species));
    const plans = $derived(stats.length ? rankPairs(pool, stats, 10) : []);

    function toggle(s: PlanStat) {
        stats = stats.includes(s) ? stats.filter(x => x !== s) : [...stats, s];
    }
    const pct = (c: number) => (c >= 0.995 ? '100%' : `${(c * 100).toFixed(c < 0.1 ? 1 : 0)}%`);
</script>

<svelte:head><title>Breeding Planner · TekOS</title></svelte:head>

<div class="stage">
    <PageHeader title="Breeding Planner" crumbs={[{ label: 'Specimens', href: '/specimens' }, { label: 'Planner' }]}
        sub="Which pair gets your best stats into one baby" />

    {#if !speciesList.length}
        <div class="panel"><p class="dim">You need at least one male and one female of the same species in your vault. <a href="/specimens/add">Log a specimen</a> or <a href="/specimens/import">import your tames</a>.</p></div>
    {:else}
        <div class="panel">
            <label class="field">
                <span>Species</span>
                <select bind:value={species}>
                    {#each speciesList as [s, c]}<option value={s}>{s} ({c.male}♂ · {c.female}♀)</option>{/each}
                </select>
            </label>
            <div class="field">
                <span>Stats you want in the baby</span>
                <div class="chips">
                    {#each PLAN_STATS as s}
                        <button class="chip" class:on={stats.includes(s)} onclick={() => toggle(s)}>{SHORT[s]}</button>
                    {/each}
                </div>
            </div>
            <p class="hint">Each stat (wild + mutation levels together) comes from one parent: 55% the better one, 45% the other. A stat both parents share is guaranteed. Traits like Robust aren't counted.</p>
        </div>

        {#if !stats.length}
            <p class="dim center">Pick at least one stat.</p>
        {:else}
            {#each plans as p, i (p.father.id + '-' + p.mother.id)}
                <div class="plan" class:top={i === 0}>
                    <div class="pair">
                        <a href="/specimens/{p.father.id}" class="who m">♂ {p.father.name}</a>
                        <span class="x">×</span>
                        <a href="/specimens/{p.mother.id}" class="who f">♀ {p.mother.name}</a>
                    </div>
                    <div class="odds">
                        <b>{pct(p.chance)}</b> chance of the best baby
                        {#if p.chance < 1}<span class="dim">· about 1 in {eggsFor(p.chance)} eggs</span>{/if}
                    </div>
                    <div class="grid">
                        {#each p.picks as k}
                            <div class="cell">
                                <span class="st">{SHORT[k.stat]}</span>
                                <span class="val">{k.wild}{#if k.mut}<em> +{k.mut}</em>{/if}</span>
                                <span class="src">{k.from === 'both' ? 'both' : k.from === 'father' ? '♂' : '♀'} · {pct(k.chance)}</span>
                            </div>
                        {/each}
                    </div>
                    <div class="foot dim">Best baby: {p.points} points in these stats · {p.mutLevels} mutation levels · base level {p.level}</div>
                </div>
            {/each}
        {/if}
    {/if}
</div>

<style>
.stage {
    position: relative; z-index: 2; min-height: 100vh;
    padding: 70px 24px 80px; max-width: 900px; margin: 0 auto; color: #e2e8f0;
}
.panel, .plan {
    background: rgba(8, 14, 28, 0.85); border: 1px solid rgba(0, 180, 255, 0.30);
    border-radius: 10px; padding: 18px; margin-top: 16px;
}
.plan.top { border-color: #10b981; box-shadow: 0 0 18px rgba(16,185,129,0.15); }
.dim { color: #64748b; }
.dim a { color: #00b4ff; }
.center { text-align: center; margin-top: 24px; }
.field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
.field > span { font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: #64748b; }
select {
    background: #0a1222; color: #e2e8f0; border: 1px solid rgba(0,180,255,0.30);
    border-radius: 6px; padding: 10px; font: inherit; max-width: 100%;
}
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip {
    font: inherit; font-weight: 700; font-size: 0.8rem; letter-spacing: 0.08em;
    padding: 8px 14px; border-radius: 6px; cursor: pointer;
    background: transparent; color: #64748b; border: 1px solid rgba(0,180,255,0.25);
}
.chip.on { background: rgba(0,180,255,0.14); color: #00b4ff; border-color: #00b4ff; }
.hint { font-size: 0.8rem; color: #64748b; line-height: 1.5; }
.pair { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-weight: 700; }
.who { text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.who.m { color: #60a5fa; } .who.f { color: #f472b6; }
.x { color: #64748b; }
.odds { margin-top: 6px; font-size: 0.9rem; }
.odds b { color: #10b981; font-family: 'JetBrains Mono', monospace; font-size: 1.1rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; margin-top: 12px; }
.cell { background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.06); border-radius: 6px; padding: 7px 9px; display: flex; flex-direction: column; gap: 2px; }
.st { font-size: 0.68rem; letter-spacing: 0.12em; color: #64748b; }
.val { font-family: 'JetBrains Mono', monospace; font-weight: 700; }
.val em { font-style: normal; color: #c084fc; }
.src { font-size: 0.72rem; color: #94a3b8; }
.foot { margin-top: 10px; font-size: 0.78rem; }

@media (max-width: 600px) {
    .stage { padding: 60px 12px 70px; }
    .panel, .plan { padding: 14px; }
}
</style>
