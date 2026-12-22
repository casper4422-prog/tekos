<script lang="ts">
    // Lineage mutation counter (the Ancestry screen's Matrilineal / Patrilineal numbers).
    // Not the same as mutation levels on a stat — those go in the stat grid's MUT column.
    let { maternal = $bindable(''), paternal = $bindable('') }: { maternal?: string; paternal?: string } = $props();
    const total = $derived((Number(maternal) || 0) + (Number(paternal) || 0));
</script>

<div class="mc">
    <label>
        <span>Mother's side <em>(matrilineal)</em></span>
        <input type="text" inputmode="numeric" placeholder="0" bind:value={maternal} />
    </label>
    <label>
        <span>Father's side <em>(patrilineal)</em></span>
        <input type="text" inputmode="numeric" placeholder="0" bind:value={paternal} />
    </label>
    <div class="tot">Total <b>{total.toLocaleString()}</b></div>
</div>
<p class="hint">From the tame's Ancestry screen. This counter carries down the whole bloodline and can get huge. It is <b>not</b> the mutation levels on each stat; those go in the MUT column above.</p>

<style>
.mc { display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end; }
label { flex: 1 1 150px; display: flex; flex-direction: column; gap: 5px; min-width: 0; }
span { font-size: 0.78rem; color: #94a3b8; }
em { font-style: normal; color: #64748b; }
input {
    width: 100%; padding: 10px 12px;
    background: rgba(0,0,0,0.35); color: #e2e8f0;
    border: 1px solid rgba(0,180,255,0.30); border-radius: 6px;
    font-family: 'JetBrains Mono', 'Consolas', monospace; font-size: 0.9rem;
}
input:focus { outline: none; border-color: #00b4ff; }
.tot { flex: 0 0 auto; padding: 10px 0; font-size: 0.8rem; color: #94a3b8; }
.tot b { color: #c084fc; font-family: 'JetBrains Mono', 'Consolas', monospace; font-size: 0.95rem; }
.hint { margin-top: 8px; font-size: 0.76rem; color: #64748b; line-height: 1.5; }
.hint b { color: #94a3b8; }
</style>
