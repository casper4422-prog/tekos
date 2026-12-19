<script lang="ts">
	import {
		User, Dna, BookOpen,
		Users, Shield, Rss, MessageSquare,
		Repeat2, Sword, Bell, Hexagon,
		Power, Award, Settings, Flag
	} from 'lucide-svelte';
	import { onMount } from 'svelte';
	import type { LayoutData } from './$types';
	import { page } from '$app/stores';
	import SNTO from '$lib/components/SNTO.svelte';
	import FeedbackModal from '$lib/components/FeedbackModal.svelte';

	let { data, children }: { data: LayoutData; children: import('svelte').Snippet } = $props();

	let feedbackOpen = $state(false);

	const NAV = [
		{ section:'Personal', color:'beta', items:[
			{ page:'dossier',   Icon:User,     label:'Dossier'   },
			{ page:'specimens', Icon:Dna,      label:'Specimens' },
			{ page:'dex',       Icon:BookOpen, label:'Dex'       },
		]},
		{ section:'Social', color:'gamma', items:[
			{ page:'feed',     Icon:Rss,            label:'Feed'     },
			{ page:'network',  Icon:Users,          label:'Network'  },
			{ page:'messages', Icon:MessageSquare,  label:'Messages' },
			{ page:'tribe',    Icon:Shield,         label:'Tribe'    },
		]},
		{ section:'Operations', color:'alpha', items:[
			{ page:'marketplace',   Icon:Repeat2, label:'Marketplace'   },
			{ page:'overseer',      Icon:Sword,   label:'Overseer'      },
			{ page:'notifications', Icon:Bell,    label:'Notifications' },
		]},
	];

	let sidebarOpen = $state(false);
	let isGuest     = $state(false);

	function isActive(p: string) { return $page.url.pathname.startsWith(`/${p}`); }

	onMount(async () => {
		isGuest = localStorage.getItem('tekos_guest') === '1';
		if (!data.user) return;
		const res = await fetch('/api/settings');
		if (!res.ok) return;
		const settings = await res.json() as Record<string, unknown>;
		const theme = settings.theme as { primary?: string; accent?: string; bg?: string } | undefined;
		// Light mode is retired — if a user has a stale themeMode:'light' saved,
		// ignore the saved theme.bg (which would be a slate value) and let the
		// palette's dark bg flow from the CSS default until they re-pick.
		const wasLight = settings.themeMode === 'light';
		if (!theme) return;
		const root = document.documentElement;
		const hexToRgb = (h: string) => {
			const r=parseInt(h.slice(1,3),16), g=parseInt(h.slice(3,5),16), b=parseInt(h.slice(5,7),16);
			return `${r},${g},${b}`;
		};
		if (theme.primary) {
			root.style.setProperty('--tek-blue', theme.primary);
			root.style.setProperty('--tek-blue-dim',    `rgba(${hexToRgb(theme.primary)},0.12)`);
			root.style.setProperty('--tek-blue-border', `rgba(${hexToRgb(theme.primary)},0.22)`);
			root.style.setProperty('--tek-blue-glow',   `rgba(${hexToRgb(theme.primary)},0.35)`);
		}
		if (theme.accent) root.style.setProperty('--tek-purple', theme.accent);
		if (theme.bg && !wasLight) root.style.setProperty('--tek-bg', theme.bg);
	});

	const SOCIAL_OPS = ['feed','network','tribe','settings','marketplace','overseer','notifications','badges'];
	function isLocked(p: string) { return !data.user && SOCIAL_OPS.includes(p); }
	function exitGuest() { localStorage.removeItem('tekos_guest'); window.location.href = '/login'; }
</script>

{#if !data.user && !isGuest}
	{@render children()}
{:else}
	<button class="tek-mobile-menu" onclick={() => sidebarOpen = !sidebarOpen} aria-label="Menu">
		<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
			<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
		</svg>
	</button>

	<nav id="tekSidebar" class:open={sidebarOpen}>
		<a class="tek-logo" href="/dossier">
			<div class="tek-logo-mark"><Hexagon size={26} strokeWidth={1.5} /></div>
			<div>
				<div class="tek-logo-name">TekOS</div>
				<span class="tek-logo-ver">{isGuest ? '⚠ Guest Mode' : 'v3.0 · Online'}</span>
			</div>
		</a>

		{#if isGuest}
			<div class="guest-banner">Guest access — <a href="/login" onclick={() => localStorage.removeItem('tekos_guest')}>Sign in</a> for full features</div>
		{/if}

		<div class="tek-nav">
			<!-- Feedback trigger — opens in-app modal that fires a Discord webhook -->
			{#if data.user}
				<button class="feedback-btn" type="button" onclick={() => feedbackOpen = true}>
					<Flag size={13} strokeWidth={1.75} />
					Report Issue
				</button>
			{/if}

			{#each NAV as group}
				<div class="tek-nav-label {group.color}">{group.section}</div>
				<div class="tek-nav-group-items {group.color}">
					{#each group.items as item}
						{@const locked = isLocked(item.page)}
						<a class="tek-nav-item" class:active={isActive(item.page)} class:nav-locked={locked}
							href={locked ? '/login' : `/${item.page}`} onclick={() => sidebarOpen=false}
							title={locked ? 'Sign in to access' : undefined}>
							<span class="nav-icon-wrap" style={locked ? 'opacity:0.3' : ''}><item.Icon size={15} strokeWidth={1.75} /></span>
							<span class="tek-nav-label-text" style={locked ? 'opacity:0.35' : ''}>{item.label}</span>
							{#if locked}
								<span style="font-size:0.65rem;margin-left:auto;opacity:0.4">🔒</span>
							{:else if item.page === 'notifications' && data.unreadCount > 0}
								<span class="notif-nav-badge">{data.unreadCount > 99 ? '99+' : data.unreadCount}</span>
							{/if}
						</a>
					{/each}
				</div>
				<div class="tek-nav-divider"></div>
			{/each}

			<!-- Account section — username, badges, settings, disconnect -->
			<div class="tek-nav-label settings">Account</div>
			<div class="tek-nav-group-items settings">
				{#if data.user}
					<!-- Username → Settings (account section) -->
					<a class="tek-nav-item profile-item" class:active={isActive('settings')} href="/settings" onclick={() => sidebarOpen=false} title="Settings">
						<span class="nav-icon-wrap"><User size={15} strokeWidth={1.75} /></span>
						<span class="tek-nav-label-text profile-name">{data.user.nickname ?? data.user.email}</span>
					</a>
					<a class="tek-nav-item" class:active={isActive('badges')} href="/badges" onclick={() => sidebarOpen=false}>
						<span class="nav-icon-wrap"><Award size={15} strokeWidth={1.75} /></span>
						<span class="tek-nav-label-text">Badges</span>
					</a>
					<a class="tek-nav-item" class:active={isActive('settings')} href="/settings" onclick={() => sidebarOpen=false}>
						<span class="nav-icon-wrap"><Settings size={15} strokeWidth={1.75} /></span>
						<span class="tek-nav-label-text">Settings</span>
					</a>
					<form method="POST" action="/api/auth/logout" style="margin:0">
						<button type="submit" class="tek-nav-item disconnect-item" style="width:100%;text-align:left;font-family:inherit;background:none;border:none;cursor:pointer">
							<span class="nav-icon-wrap"><Power size={15} strokeWidth={1.75} /></span>
							<span class="tek-nav-label-text">Disconnect</span>
						</button>
					</form>
				{:else}
					<button class="tek-nav-item disconnect-item" onclick={exitGuest} style="width:100%;text-align:left;font-family:inherit">
						<span class="nav-icon-wrap"><Power size={15} strokeWidth={1.75} /></span>
						<span class="tek-nav-label-text">Exit Guest Mode</span>
					</button>
				{/if}
			</div>
		</div>
	</nav>

	<main id="appMainContent">
		{@render children()}
	</main>

	<!-- SNTO guide drone — visible on every authed page (and to guests browsing
	     the app). Hidden on the pre-auth landing/login flow per the outer
	     {#if !data.user && !isGuest} branch above. -->
	<SNTO />

	<!-- Feedback modal — opened from the "Report Issue" button in the sidebar.
	     Guests are gated out at the trigger (sidebar button only renders for
	     data.user) AND at the API level. -->
	{#if data.user}
		<FeedbackModal bind:open={feedbackOpen} user={data.user} />
	{/if}
{/if}

<style>
.guest-banner { margin:6px 10px 2px; padding:8px 12px; background:rgba(245,158,11,0.07); border-left:2px solid #f59e0b; font-size:0.71rem; color:#fbbf24; clip-path:polygon(4px 0%,100% 0%,calc(100% - 4px) 100%,0% 100%); }
.guest-banner a { color:#fcd34d; }

:global(.tek-nav-label.beta)     { color:#60a5fa; border-left:2px solid #3b82f6; background:rgba(59,130,246,0.08); padding-left:8px; border-radius:3px; }
:global(.tek-nav-label.gamma)    { color:#4ade80; border-left:2px solid #22c55e; background:rgba(34,197,94,0.08);  padding-left:8px; border-radius:3px; }
:global(.tek-nav-label.alpha)    { color:#f87171; border-left:2px solid #ef4444; background:rgba(239,68,68,0.08);  padding-left:8px; border-radius:3px; }
:global(.tek-nav-label.settings) { color:#c084fc; border-left:2px solid #8b5cf6; background:rgba(139,92,246,0.08); padding-left:8px; border-radius:3px; }

:global(.tek-nav-group-items)          { position:relative; padding-left:10px; }
:global(.tek-nav-group-items::before)  { content:''; position:absolute; left:13px; top:4px; bottom:4px; width:1px; }
:global(.tek-nav-group-items.beta::before)     { background:rgba(59,130,246,0.35); }
:global(.tek-nav-group-items.gamma::before)    { background:rgba(34,197,94,0.35); }
:global(.tek-nav-group-items.alpha::before)    { background:rgba(239,68,68,0.35); }
:global(.tek-nav-group-items.settings::before) { background:rgba(139,92,246,0.35); }

:global(.tek-nav-group-items.beta     .tek-nav-item) { background:rgba(59,130,246,0.04);  padding-left:22px; }
:global(.tek-nav-group-items.gamma    .tek-nav-item) { background:rgba(34,197,94,0.04);   padding-left:22px; }
:global(.tek-nav-group-items.alpha    .tek-nav-item) { background:rgba(239,68,68,0.04);   padding-left:22px; }
:global(.tek-nav-group-items.settings .tek-nav-item) { background:rgba(139,92,246,0.04);  padding-left:22px; }

:global(.tek-nav-group-items.beta     .tek-nav-item:hover), :global(.tek-nav-group-items.beta     .tek-nav-item.active) { background:rgba(59,130,246,0.13) !important; color:#93c5fd; }
:global(.tek-nav-group-items.gamma    .tek-nav-item:hover), :global(.tek-nav-group-items.gamma    .tek-nav-item.active) { background:rgba(34,197,94,0.13) !important;  color:#86efac; }
:global(.tek-nav-group-items.alpha    .tek-nav-item:hover), :global(.tek-nav-group-items.alpha    .tek-nav-item.active) { background:rgba(239,68,68,0.13) !important;  color:#fca5a5; }
:global(.tek-nav-group-items.settings .tek-nav-item:hover), :global(.tek-nav-group-items.settings .tek-nav-item.active) { background:rgba(139,92,246,0.13) !important; color:#d8b4fe; }

/* Active-rail uses section color (was hardcoded to --tek-blue) */
:global(.tek-nav-group-items.beta     .tek-nav-item.active::before) { background:#3b82f6 !important; box-shadow:0 0 8px rgba(59,130,246,0.6) !important; }
:global(.tek-nav-group-items.gamma    .tek-nav-item.active::before) { background:#22c55e !important; box-shadow:0 0 8px rgba(34,197,94,0.6)  !important; }
:global(.tek-nav-group-items.alpha    .tek-nav-item.active::before) { background:#ef4444 !important; box-shadow:0 0 8px rgba(239,68,68,0.6)  !important; }
:global(.tek-nav-group-items.settings .tek-nav-item.active::before) { background:#8b5cf6 !important; box-shadow:0 0 8px rgba(139,92,246,0.6) !important; }

/* Active icon color matches section */
:global(.tek-nav-group-items.beta     .tek-nav-item.active .nav-icon-wrap) { color:#93c5fd; filter:drop-shadow(0 0 4px rgba(59,130,246,0.5)); }
:global(.tek-nav-group-items.gamma    .tek-nav-item.active .nav-icon-wrap) { color:#86efac; filter:drop-shadow(0 0 4px rgba(34,197,94,0.5)); }
:global(.tek-nav-group-items.alpha    .tek-nav-item.active .nav-icon-wrap) { color:#fca5a5; filter:drop-shadow(0 0 4px rgba(239,68,68,0.5)); }
:global(.tek-nav-group-items.settings .tek-nav-item.active .nav-icon-wrap) { color:#d8b4fe; filter:drop-shadow(0 0 4px rgba(139,92,246,0.5)); }

:global(.feedback-btn) { display:flex; align-items:center; gap:7px; margin:8px 10px 10px; padding:7px 12px; background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.25); color:#fbbf24; font-family:var(--tek-mono); font-size:0.66rem; font-weight:700; letter-spacing:0.14em; text-transform:uppercase; text-decoration:none; clip-path:polygon(6px 0%,100% 0%,calc(100% - 6px) 100%,0% 100%); transition:background 0.2s; }
:global(.feedback-btn:hover) { background:rgba(245,158,11,0.15); }
/* Username keeps the body font so long nicknames stay readable */
:global(.profile-name)     { font-family:var(--tek-font) !important; letter-spacing:0.02em !important; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
:global(.disconnect-item)  { color:#f87171 !important; }
:global(.disconnect-item:hover) { background:rgba(239,68,68,0.12) !important; }
:global(.notif-nav-badge)  { background:#ef4444; color:#fff; font-family:var(--tek-mono); border-radius:99px; padding:1px 6px; font-size:0.6rem; font-weight:800; letter-spacing:0.04em; margin-left:auto; flex-shrink:0; }

/* Guard: pages must never lock vertical scroll on body — the layout always allows it. */
:global(html), :global(body) { overflow-y: auto !important; }
</style>
