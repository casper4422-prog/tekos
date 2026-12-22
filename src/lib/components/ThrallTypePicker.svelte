<script lang="ts">
	// "Type" menu on Add/Edit, only shown when the species is a Thrall. "Not sure" saves the general Thrall entry.
	import { isThrall, thrallTypes } from '$lib/thralls';

	let { species = $bindable(), speciesList }: { species: string; speciesList: string[] } = $props();

	const types = $derived(thrallTypes(speciesList));
	const current = $derived(types.find((t) => species.trim().toLowerCase() === `thrall ${t.toLowerCase()}`) ?? '');
</script>

{#if isThrall(species)}
	<div class="field">
		<label class="field-label" for="thrallType">Thrall type</label>
		<select
			class="tek-select-v2"
			id="thrallType"
			value={current}
			onchange={(e) => (species = e.currentTarget.value ? `Thrall ${e.currentTarget.value}` : 'Thrall')}
		>
			<option value="">Not sure</option>
			{#each types as t (t)}<option value={t}>{t}</option>{/each}
		</select>
	</div>
{/if}

<style>
	.field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
	.field-label { font-family: var(--tek-mono); font-size: 0.62rem; letter-spacing: 0.18em; color: var(--tek-text-dim); text-transform: uppercase; }
	select { width: 100%; }
</style>
