<script lang="ts">
    import type { BadgeProgress } from '$lib/badges';
    let { items }: { items: BadgeProgress[] } = $props();
</script>

<div class="bp">
    {#each items as p (p.track)}
        <div class="bp-row {p.track}" class:maxed={!p.next}>
            <div class="bp-top">
                <span class="bp-label">{p.label}</span>
                <span class="bp-now">{p.current ?? 'None yet'}</span>
                {#if p.next}<span class="bp-arrow">→</span><span class="bp-next">{p.next}</span>{:else}<span class="bp-max">MAX</span>{/if}
            </div>
            <div class="bp-bar" role="progressbar" aria-label={`${p.label} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.pct}>
                <div class="bp-fill" style="width:{p.pct}%"></div>
            </div>
            {#if p.needs.length}
                <div class="bp-needs">
                    {#each p.needs as n (n.stat)}
                        <span class="bp-need"><b>{n.stat}</b> {n.have} / {n.need} <em>(+{n.need - n.have})</em></span>
                    {/each}
                </div>
            {/if}
            {#if p.note}<div class="bp-note">{p.note}</div>{/if}
        </div>
    {/each}
</div>

<style>
    .bp { display: flex; flex-direction: column; gap: 14px; }
    .bp-row { padding: 12px 14px; border: 1px solid rgba(103,232,249,0.16); border-radius: 8px; background: rgba(6,182,212,0.04); }
    .bp-top { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; font-size: 0.85rem; }
    .bp-label { font-family: var(--tek-mono); font-size: 0.68rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--tek-text-faint); min-width: 92px; }
    .bp-now { color: var(--tek-text-dim); }
    .bp-arrow { color: var(--tek-text-faint); }
    .bp-next { color: #67e8f9; font-weight: 600; }
    .bp-max { font-family: var(--tek-mono); font-size: 0.68rem; color: #fde047; letter-spacing: 0.12em; }
    .bp-bar { height: 6px; margin: 8px 0 6px; border-radius: 3px; background: rgba(255,255,255,0.06); overflow: hidden; }
    .bp-fill { height: 100%; border-radius: 3px; background: linear-gradient(90deg, #06b6d4, #67e8f9); transition: width 0.4s ease; }
    .bloodline .bp-fill { background: linear-gradient(90deg, #a16207, #fde047); }
    .underdog .bp-fill { background: linear-gradient(90deg, #7c3aed, #c4b5fd); }
    .maxed .bp-fill { background: linear-gradient(90deg, #ca8a04, #fde047); }
    .bp-needs { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 0.78rem; color: var(--tek-text-dim); }
    .bp-need b { color: var(--tek-text); font-weight: 600; }
    .bp-need em { font-style: normal; color: #67e8f9; }
    .bp-note { margin-top: 4px; font-size: 0.7rem; color: var(--tek-text-faint); }
</style>
