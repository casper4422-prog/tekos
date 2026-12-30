# TekOS

SvelteKit web app for the ARK: Survival Ascended community. Rebranded from "Dino Nuggie" on 2026-05-11 — that name is fully retired, don't reference it. Visual inspiration is Tek-tier ARK UI, modernized.

**Community context:** User runs a Discord of ~10k ARK ASA players — they are the primary audience.

**Repo:** `casper4422-prog/tekos` on GitHub. Live at `tekos.onrender.com` (Render Free tier while in private testing; upgrade before the community launch — Free sleeps after ~15 min idle).

---

## Tech Stack

- **Framework:** SvelteKit 2.21 + Svelte 5 (runes mode — `$state`, `$derived`, `$effect`)
- **ORM:** Prisma 6 → PostgreSQL
- **Auth:** JWT cookie sessions (email/password + Discord OAuth)
- **Adapter:** adapter-node
- **Hosting:** Render (master auto-deploys)
- **OCR:** PaddleOCR via onnxruntime-web (client-side) — see [`.claude/plans/ocr-rebuild.md`](.claude/plans/ocr-rebuild.md).

## Build & Verify

```
npm run check    # TypeScript + Svelte check (run before every commit)
npm run dev      # Local dev server (user doesn't run this)
npm run build    # Production build
```

User doesn't run a dev server. After code changes, verify with `npm run check` **before every commit** (not just before push), then push.

---

## Git Conventions

- **Push directly to master, no feature branches.** TekOS workflow: write code, push, fix forward. (Real incident on 2026-05-14: drifted onto a stale `security-fixes` branch and lost work. Don't repeat.)
- Commit format: `fix(scope): description` (lowercase, conventional). Use `git log --oneline -10` to see recent style.
- Never amend or force-push. New commits only.

If the user opens a branch elsewhere (e.g. a security audit PR), ASK whether the next commit belongs there or on master.

---

## Hard product rule: NO per-call costs

TekOS features cannot rely on per-call API costs. This includes:
- Server-paid LLM calls
- Bring-your-own-API-key (BYO) — gates the feature behind setup 95% of ARK players won't do
- Paid OCR services

**Why:** Community-facing tooling for thousands of ARK ASA players. Per-call cost compounds catastrophically. ARK players have hundreds-to-thousands of tames each (user has 800+ cryofridges alone). Rejected multiple times — re-offering it as "BYO key" is the same rejection in different clothing.

**Apply to:** OCR, image analysis, content generation, search — anything user-triggered. Stay browser-side: WASM, template matching, anything offline-capable.

See [`.claude/memory/no-per-call-costs.md`](.claude/memory/no-per-call-costs.md).

---

## Domain knowledge files

When working on these areas, read the relevant detail file:

- **Project overview & current state:** [`.claude/memory/project.md`](.claude/memory/project.md)
- **Locked build decisions** (Feed Server tab A2S + RCON, etc.): [`.claude/memory/build-decisions.md`](.claude/memory/build-decisions.md)
- **Species database conventions** (`static/species-database.js`): [`.claude/memory/species-conventions.md`](.claude/memory/species-conventions.md)
- **ARK ASA general knowledge** (stats, breeding, mutations, traits, maps, roadmap): [`.claude/memory/ark-knowledge.md`](.claude/memory/ark-knowledge.md)
- **Achievement & badge systems** (Boss Ready, Underdog, Prize Bloodline + tiers, formulas): [`.claude/memory/achievements.md`](.claude/memory/achievements.md)
- **Feed starter sources** (Wildcard official, r/ARKSurvivalAscended, Loaded Crysis): [`.claude/memory/starter-sources.md`](.claude/memory/starter-sources.md)
- **Page-by-page polish spec** (current planning notes, Global Rule "everything links"): [`.claude/memory/planning-notes.md`](.claude/memory/planning-notes.md)
- **ARK boss arena caps** (NEVER guess; always look up): [`.claude/memory/boss-caps.md`](.claude/memory/boss-caps.md)

---

## Active work

- **OCR — REBUILT 2026-12-22, hardened 2026-12-23 and 2026-12-28 (first real phone photos):** PaddleOCR on-device (`src/lib/ocr/engine.ts`, no OpenCV — `lineBoxes.ts`), parser in `src/lib/ocr/statText.ts`, UI `PhotoStatReader.svelte` on Add → Add Photo. Stats are matched to their grid slot by POSITION (`gridByPosition`), never by line order, so tilt or a missed line can't shift them. `scripts/ocr-text-test.mjs`: 108/108 clean, 474/486 on rough copies (blur, dark, glare, tilt, noise), and a wrong stat must always be flagged. Read [`.claude/plans/ocr-rebuild.md`](.claude/plans/ocr-rebuild.md) first. `readStats()` in engine.ts takes a second, zoomed-in look at the panel (`findPanel`) unless the first read adds up; that is what makes whole-screen photos and Super Spyglass Plus + binoculars on screen together work (Casper's S-Desmodus and Hauler pictures, 2026-12-23). Phone photos of a monitor (one-column panel, Casper's Baby Ankylosaurus, 2026-12-28): lost decimals, '|0' read as '10', '3' as 'B'. Rows are found by `verticalCell`, placed by `columnByPosition`, and if the first look doesn't add up `readStats` rereads at 1200/850/1600/700 px and merges with `combineLooks`; one look alone only counts as checked if every likeliest reading adds up. The ♂/♀ sign isn't read on this panel. Name line → species: `matchTitle` in `src/lib/ocr/speciesName.ts` picks the closest species across all looks (Casper's phone read 'BabyAnhylopauruo', 2026-12-29) and fills the name as 'Baby Ankylosaurus'; unclear titles stay a custom name. Cryopod tooltip = layout `cryo` (2026-12-29, Casper's S-Acro): `podCells` bracket groups placed by `gridByPosition` in egg order, `findPod` for the close-up, `matchPodTitle` takes the species from the brackets in the title; 255 is the one odd mutation level allowed. Its lineage counter is read by `podCounter` (right side = father, label cut off; both sides or nothing) and voted on by `agreeCounter`. ♂/♀ isn't read on it: the reader asks with two buttons whenever a picture doesn't say, and an unanswered one goes in as Unknown, never Male. The old Tesseract reader and its files were deleted 2026-12-23.
- **Polish batch 1 — DONE (2026-12-18):** Notifications Accept/Decline, Messages top-level nav, Specimens toolbar + sorts, Dex cleanup, Dossier reorder + pinned view toggle.
- **Polish batch 2 — DONE (2026-12-18):** domestic levels count toward Boss Ready/roles/underdog (`creature.data.domestic`); cumulative Bloodline/Underdog tiers + Breeder Rank; S-/Tek/R-/X- variants count for map boss badges; every boss tribute re-entered from ark.wiki.gg; Overseer rooms get an optional start time + countdown (`ArenaSession.scheduledAt`). Also locked 7 GET endpoints that answered without login.
- **Security sweep — DONE (2026-12-18, `b81a271`):** tribe webhooks/blacklists + member emails no longer exposed, arena rooms member-only, trade offers scoped, auth/profile/tribe input validated. Follow-up (2026-12-19): logout is POST-only and revokes the session (`src/lib/sessions.ts`, `revoked_sessions` table, jti in every JWT, 60s cache); password change sets `User.sessionsValidAfter` (other devices signed out); deleted accounts' cookies die; email tribe invites answer neutrally. Render `ADDRESS_HEADER` is set. Vault privacy (2026-12-22): `/specimens/[id]` and `/api/users/[id]/creatures` now enforce `canViewVault` (tames in a Tribe Vault stay visible to that tribe); server defaults now match the Settings UI (vault `tribe_friends`, profile `survivors`) — before, unset meant public. Smoke-tested live 2026-12-19: logout, profile save, callsign validation, war room + start time + creature commit, boss log → Badges all OK.
- **Discord role-sync — LIVE, confirmed in the real Discord (2026-12-19):** `src/lib/discordRoles.ts`. Roles: current Breeder Rank + highest Boss Ready tier (one per ladder), plus `TekOS Verified Survivor` (everyone linked) and `TekOS Tribe Leader` (owns a tribe) — added + confirmed in Discord 2026-12-22, prefixed so they can't hijack hand-made server roles. Matched by exact name, auto-created on first sync. `syncRolesSoon()` (no throttle) fires on Discord login, tribe create/delete/transfer. Needs Render env `DISCORD_BOT_TOKEN` + `DISCORD_GUILD_ID`; bot needs Manage Roles. Syncs from Settings button, Dossier/Badges loads (10-min throttle); unlink/account delete strip roles.
- **Add Server + live status — LIVE, confirmed on phone (2026-12-19):** Settings → Cluster searches ASA servers by name/IP (`/api/cluster/search`). Live status/players from Wildcard's official + Nitrado server lists via `src/lib/arkServers.ts` (2-min shared cache, matched by name) in Settings + Feed. Feed no longer fakes "Online". BattleMetrics API is subscription-only now (rejected); ASA has no Steam A2S — see build-decisions.md. Server add/remove auto-saves; cluster saves merge (RCON save no longer wipes servers).
- **Species database — DONE (2026-12-18):** 554 entries (Dragontopia, Astraeos Heaven & Abyss, Tides of Fortune, Fantastic Tames S1, 7 new S-Dinos). New war-room bosses: Abyssalus, Shallocis, Colossus, Kroaratos, Moeder, Corrupted Master Controller, Drathorak. Open: fill `null` / 'Not yet documented' fields as ark.wiki.gg publishes them; S-Titanoscorpius needs a Titanoscorpius base first; Moeder + Master Controller requirements are ASE figures pending in-game check. See `.claude/memory/species-conventions.md`.

- **Before asking Casper or calling something unknown:** search `scripts/bible/rulings.json`, `.claude/plans/species-audit.md`, `.claude/plans/missing-creatures.md` and `.claude/memory/ark-knowledge.md` first; he has been asked the same thing twice and is tired of it. For stats, read the wiki's plain tables as well as its stat templates, then wikily.gg (game-file numbers, incl. attack damage). Genesis Part 2 (Exo-mek, R- creatures) isn't in ASA until Q2 2027. Skip Moro taming food.
- **Creature bible + dossiers — LIVE 2026-12-23 (Casper: "post the new dossiers"):** all 661 Helena dossiers show on `/dex/[species]` (Diet, Temperament, Taming, then Wild + Domesticated) and as the Dex card excerpt. Edit the text in `scripts/bible/drafts/*.txt` (first 10 in `scripts/bible/batch01.py`), run `python3 -I scripts/bible/compile_drafts.py <repo> [wiki pages.json]` → `data/dossiers/batch-NN.json`, then `node scripts/build-species-files.mjs`, which attaches `dossier {diet, temperament, taming, wild, domesticated}` and drops the old `dossierText` (it warns if a creature has none). Every claim needs a source line. Bible Excel = Casper's check on made-up facts: `python3 -I scripts/bible/build_bible.py <repo> "<out>.xlsx"` + xlsx recalc; rules, rulings and approvals in `scripts/bible/*.json`. Creature card shows Drag Weight (hidden when unknown) instead of Size Class; the rarity tag is gone; habitat comes from the real spawn tables (all 2026-12-23).

## Discord relay — LIVE (2026-12-22)

Worker `tekos-discord` at https://tekos-discord.casper4422.workers.dev (Casper's Cloudflare account, free plan); Render env `DISCORD_PROXY_URL` + `DISCORD_PROXY_SECRET` set; Settings → Integrations "Send test post" confirmed delivering. Note: a webhook posts to the channel it was created for — if a test says Sent but nothing appears, check the webhook's Channel in Discord.

Discord (Cloudflare 1015) blocks Render's shared free-plan egress IPs at times — confirmed 2026-12-22 (webhook test → 429 IP block). All Discord HTTP calls go through `discordFetch()` (`src/lib/discordFetch.ts`): when Render env `DISCORD_PROXY_URL` + `DISCORD_PROXY_SECRET` are set, discord.com `/api/*` requests are sent via the Cloudflare Worker in `cloudflare/discord-relay.js` (header `X-TekOS-Key`; worker secret `TEKOS_KEY`; forwards only `/api/*` to discord.com). Without the env vars it's a plain fetch. Use `discordFetch` for ANY new Discord call (bot, slash commands, webhooks, OAuth).

## Roadmap decisions (Casper, 2026-12-19)

Full scope doc: https://claude.ai/artifact/6Lxg6vNr6UsgLrw2xLCtFy (built / half-built / planned / decisions).

- **Launch:** everything built so far ships; small test group first, then the whole Discord (~10k). No donations for now. Stay on Render Free until busy.
- **Finish, don't cut:** RCON server events, boss timer reminders (both built 2026-12-23, below). Personal Discord webhook — DONE 2026-12-19: Settings → Integrations has the webhook field + per-event switches; posts on badge tier-ups (`announceBadgeGains` on creature create/PUT/PATCH), marketplace listings, war room opened, boss fight logged. Only real Discord webhook URLs accepted (save + send); `allowed_mentions` off. **No links in channel posts (Casper, 2026-12-29):** badge + marketplace posts carry the creature's stat card (`creatureCard` in discordWebhook.ts, same as the Share button); bot cards/embeds have no URLs either, and `src/lib/noLinks.ts` strips links players type (announcements, notes, names) from every channel post, because his Discord blocks links. Only private bot DMs and /link keep buttons to the site.
- **Boss reminders + server events — BUILT 2026-12-23:** `src/lib/background.ts` runs once a minute from `hooks.server.ts` `init` (sleeps with Render Free). *Reminders* (`src/lib/reminders.ts`): 24h / 1h / 15m for Overseer rooms with a start time (room members) and tribe war rooms, in-app + tribe Discord channel + creator's own webhook; once each via `sent_reminders`; quiet hours now use the survivor's own time zone (`notifications.tz`, saved with the settings). *RCON* (`src/lib/rcon/`): Settings → Cluster → RCON; sends only `GetGameLog` (needs `-servergamelog`); private addresses refused; `server_events` kept 7 days. Boss + announcement lines are shared with followers only when the RCON address matches Wildcard's list for that server name; everything else is the admin's alone. One server per account. Boss-line wording is unconfirmed (never seen a real ASA log). Tests: `scripts/rcon-test.mjs`.
- **Discord bot — BUILT 2026-12-22, `/tame` confirmed in the real Discord by Casper 2026-12-29 (reliable only on Render Starter):** HTTP interactions, no gateway process. Endpoint `POST /api/discord/interactions` (Ed25519-verified; public key of the 'TekOS Auth' app is in `discordBot/api.ts`, env `DISCORD_PUBLIC_KEY` overrides; commands show to server admins only until env `DISCORD_COMMANDS_PUBLIC=1`, 5-min replay window). Code in `src/lib/discordBot/` (`verify.ts`, `api.ts` bot REST via discordFetch, `commands.ts`, `trades.ts`, `embeds.ts`). Commands (guild-scoped, bulk-registered on server start from `hooks.server.ts` `init`, needs `applications.commands` scope), **final list agreed with Casper 2026-12-29 — don't add or re-propose others** (he rejected /raise + /imprint because Loaded Crysis's breeding rates aren't in any public source, /compare, /pair, all crafting/raid/fuel/knockout tools, population history, and ArkBuddy's alerts/rates/live/feedback/colors ideas): `/tame species` (species info from `speciesCards.json`, generated by `build-species-files.mjs`; only maps out in ASA), `/vault name [owner]` (saved tame + next badge, `canViewVault`), `/share name` (own tames only; the ONLY public reply), `/best species [stat]` (wild + mutation points), `/market [search] [type]`, `/boss` (`src/lib/bosses.ts`, shared with the Overseer page), `/server` + `/population` (the person's own saved servers in Settings → Cluster, current players only), `/remind what in` (`discord_reminders` table, DM on time via `wakeAt` timer with the once-a-minute job as backstop, confirmed live by Casper 2026-12-29, cancel button `rc:<id>`), `/roulette`, `/badges [survivor]` (`canViewProfile`), `/link`, `/help`. Every reply except /share is private. Commands slower than 1.8 s answer "thinking…" and fill in the reply after. Tame suggestions send `id:<creatureId>`. Trade cards: new listing → post to env `DISCORD_TRADE_CHANNEL_ID` with "Make an offer" (modal → offer); card id stored in `trade.metadata.discordCard`, card greys out on accept/delete. Offer DMs: seller gets Accept/Decline buttons, buyer gets the answer; per-user off switch `settings.integrations.discordEvents.offerDm` (Settings → Integrations, shown when Discord linked). Offer rules shared by web + bot in `src/lib/offers.ts` (createOffer/respondToOffer; non-pending offers can't be re-answered). Custom ids: `tm:<tradeId>` make offer, `to:<tradeId>` modal, `oa:/od:<offerId>` accept/decline.
- **Vault import — DONE 2026-12-22, not yet tried with a real ASB file:** `/specimens/import` (Import button on Specimens). Upload an ARK Smart Breeding library (`.asb`, JSON: `Game`, `creatures[]` with `speciesBlueprint`, `sex` 1♂/2♀, `status` 1=dead, `levelsWild/Mutated/Dom[12]`, -1 = unknown; stat index 0 HP·1 St·3 Ox·4 Fo·7 We·8 Melee·9 Sp·11 Cr) or paste a sheet (ASB "Export → for Spreadsheet" headers `HP_w/_m/_d`, or plain Species/Name/HP/Melee Mut…). Parsing is client-side in `src/lib/import/vaultImport.ts`; preview flags unknown species (picker per name), duplicates (species+name+wild HP/MEL) and dead tames; saves via `/api/creatures/bulk` (250/request, rebuilds every field, species must be a TekOS name, vault cap 20k). Species map: `static/asb-species.json` + `src/lib/import/tekosSpecies.json` (all 554 species-database KEYS — keys are canonical, e.g. 'Compy' not its display name; fixed 2026-12-22, it had only 417), regenerate with `node scripts/gen-asb-species.mjs <ASB json/values folder>` (aliases like Sarco→Sarcosuchus live in that script). ASE libraries are refused. Checked 2026-12-23 against ASB's own source (`scripts/asb-import-test.mjs`); unknown-parent placeholders are skipped. Next: have an ASB user in the test group try a real library.
- **Mutations — 2026-12-22:** lineage counter stored as `mutationsMaternal`/`mutationsPaternal` (or `mutationsTotal` when only the sum is known), edited on Add/Edit (`MutationCounterInput.svelte`, `src/lib/mutationCounter.ts`), shown on the tame page. "Mutation Watch" on `/specimens/[id]` (`src/lib/mutationInsights.ts`): new mutations vs the parent each stat came from (matched by wild level, since wild+mut travel as a pair) and warnings at 235+/255 mutated levels. Mutation levels are always even. Do NOT build anything on a 20-mutation limit (Casper doubts it exists in ASA). Ideas list for more mutation features is in ark-knowledge.md. Breeding Projects (Dossier) count mutation LEVELS: +/− step 2, target max 255, no pin limit (was 6; 100 hidden safety cap in api/pinned-projects) (Casper: levels are easier than mutation counts). Breeding Planner `/specimens/planner` (`src/lib/breedPlanner.ts`): pick species + stats, ranks every ♂×♀ pair by best-baby points and odds (55% per differing stat; traits not modelled). Specimens has a Mutations filter (Any / Clean = 0 levels / Mutated / 🧬 New) and a 🧬 NEW tag on tames that gained mutation levels over the parent each stat came from (both parents must be linked). Not building: Discord posts for mutations (too common), Breeding Project history. Egg tooltip grid = the baby's own pre-hatch stats incl. mutation levels, so the egg photo reader can log babies. Already existed before these ideas: Breeding Projects, Ancestry + Stat Genealogy + Offspring on the tame page; leaderboards were retired on purpose.
- **Species data — source of truth is `data/species.json` (2026-12-22).** Never hand-edit `static/species-database.js` / `static/wild-creatures.js`: edit data/species.json, then `node scripts/build-species-files.mjs` (also regenerates `src/lib/import/tekosSpecies.json` + `src/lib/speciesCategory.json`), then `node scripts/gen-species-groups.mjs`. Each entry has `tameable` (true/false/null), `obtain` (`tame` | `other` = egg/claimed/built/reward | `basket` = Fish Basket critters, vault per Casper | `wild` | `ask` | `hidden` = kept in the data, shown nowhere) and `obtainNote` (evidence). `wild` → `static/wild-creatures.js` (Dex "Wild & Bosses" tab only); everything else is the vault list (Add/Edit/Import/Marketplace). Pages load the data on demand via `src/lib/speciesDb.ts` (`loadSpeciesDb`, `loadWildDb`) — it's no longer a `<script>` in app.html (that made every page download 2.3 MB). `static/badge-system.js` was deleted 2026-12-23 (nothing used it). Map-by-map check + 129 adds DONE 2026-12-22 (vault 409 · wild 252 · hidden 20; rulings in `.claude/plans/missing-creatures.md`; re-check a map with `scripts/audit/map_check.py`). NEVER include Aquatica creatures. Thrall types are separate entries picked through the Type menu on Add/Edit (`src/lib/thralls.ts`). Full audit in progress: `.claude/plans/species-audit.md`, evidence in `.claude/audit/`. **Facts fill DONE 2026-12-22** (`scripts/audit/fill_facts_2026_12_22.py`): `saddle {items, levels, level}`, `rideable`, `movement` (land/flyer/water/amphibious), `roles`, `attackTypes` + `specialAbilities` (wiki names), `carriedBy`/`canCarry` (Dododex ASA tables in `.claude/audit/dododex-carry.json`), `dododexTags`, `tamingNotes`, `saddle.tekgram`, `saddleUnknown` (rideable but saddle not known), `variantNotes` (S- creatures, from Nekatus's CurseForge pages via `scripts/audit/s_dino_mod_page.py`, which must run AFTER the fill script, then `s_dino_sheet_2026_12_23.py`, then `casper_answers_2026_12_23.py`, then `mod_docs_2026_12_23.py`, then `discord_notes_2026_12_23.py`, then `wikily_2026_12_23.py` (boss/alpha/group stats + moves), then `casper_ok_2026_12_23.py`, then `habitat_drag_2026_12_23.py <repo>` (habitat from the spawn tables in `.claude/audit/spawns/`, hand-set ones with a source in `HAND`; `dragWeight` from the wiki's game data), then `find_later_2026_12_23.py <repo>` (drag weight table, roles, boss moves, YouTube guides; also rewrites the lists in find-out-later.md); Nekatus = mod author, x.com/Nekatus); 1–10 `ratings` removed. All shown on `/dex/[species]` except the tags. **Unknowns are never just left blank: every gap goes in [`.claude/plans/find-out-later.md`](.claude/plans/find-out-later.md)** (Casper) — remove a creature from it when its answer is filled in.
- **Gap audit — DONE 2026-12-30 (Casper: the first audit "hasn't been done correctly"):** the 2026-12-22 audit skipped every variant (no page of its own) and only checked values we already had, so missing facts (baby Magmasaurs eat Sulfur) never showed. `scripts/audit/gaps_2026_12_30.py <repo>` compares the finished wiki pages (evidence in `.claude/audit/wiki-*-2026-12-30.json`) with the data both ways; run it AFTER the other audit scripts. New fields: `raising {breedable, method, foods, note, eggTempC}`, `tamingFoods`, `gathers`, `colorRegionsUsed`; shown on `/dex/[species]` and in `/tame` (`src/lib/raising.ts`). Hatch/grow times are left out on purpose (server rates). Only Aberrant ones share the normal creature's colors; S-, X-, R- and Tek have their own. When auditing, always start from the source and look for what we're MISSING.
- **Unreleased maps are hidden, not deleted (Casper, 2026-12-30):** `data/maps.json` is the on/off switch (Genesis Part 2, Crystal Isles, Lost Island, Fjordur are off). When one comes out in ASA: set it to `true`, run `node scripts/build-species-files.mjs`, push. `data/species.json` keeps every map; the build strips the hidden ones from spawn maps + habitat for the Dex, its map filter and the bot. Creatures stay listed with "No ASA map listed yet". The Overseer's locked "soon" bosses for those maps stay as they are.
- **Species groups — 2026-12-22:** every page (Specimens, tame page, Dossier, Tribe, Tribe Vault, Marketplace, Pin dialog) uses `speciesGroup()` from `src/lib/speciesCategory.ts` (data `speciesCategory.json`, regenerate with `node scripts/gen-species-category.mjs`). Never hand-write a species→category list again. Specimens tier pill uses Boss Ready names (Titan/Alpha/Beta Ready); Total Lvl = 1 + all points incl. Speed.
- **Badge progress + listing badges — DONE 2026-12-22:** `badgeProgress()` in `src/lib/badges.ts` (same rules as `computeBadges`) → "Next Badges" panel on `/specimens/[id]` (`BadgeProgress.svelte`); Marketplace listing cards show Bloodline + Boss Ready + Underdog pills (now computed with species + domestic).
- **Deleted 2026-12-19:** old `static/*-preview.html` pages (~1 MB) and the six unused tables (BossTimer, BossPlanner, BossInvite, ArenaCollection, Reaction, AllianceChat).
- **Guest mode — REMOVED 2026-12-22 (Casper):** no "Browse as guest"; only `/`, `/login`, `/api/auth` work signed-out. Home keeps the boot animation + decorative status lines on purpose.
- **Not doing:** phone app (mobile site is enough — and NO install-as-app prompt: `static/manifest.json` + apple web-app tags removed 2026-12-22, never re-add), Discord activity channels, monthly Champion role, chat mirroring.
- **Always-on features:** RCON, reminders and slash commands need an always-awake server (Discord needs a reply in 3s; Free cold start is 30–60s). Casper's call: build them now, test after upgrading Render to Starter when everything's done.

## Parked verification items (check in-game when possible)

- Umbra + Lumina Health per wild level: wiki +160 vs ARK Smart Breeding +120 (site shows 160).
- The Center combined tribute: single source (arkcommands.com).
- Hydraskos: 3 sources say Gamma = artifacts only; blendsgaming says apex drops on Gamma too (site shows the majority).
- Master Controller mission counts 58/116/168 are ASE figures.
- Stats for Xeranox, Khoron, Zuffin, Vitryon, Silvanor, Nanuqo, Pyraxus, Qilin, Tidepup are wiki-only until ARK Smart Breeding updates.
- **Mobile header bug — FIXED 2026-12-22:** shared `.page-header` (static/tekos.css) squeezed the title beside the action button and clipped it ("OVEI", "SPECIMEN" on Casper's 412px phone). ≤640px now stacks actions under the title. Checked every PageHeader page at 412 + 360.
- Never seen live: Notifications Accept/Decline, Domestic column, new badge sections, OCR level read from a real photo.

## Real-database test (sandbox)

Postgres 16 is installed: initdb a throwaway cluster, build a schema copy with `engineType = "client"` + `@prisma/adapter-pg@6.19.3` (works without Prisma's blocked engine downloads), create tables from `prisma migrate diff --from-empty --to-schema-datamodel ... --script`, and swap `src/lib/db.ts` in a /tmp copy. Fake game server / Discord with `DISCORD_PROXY_URL` pointing at a local port.

## Mobile layout check (sandbox)

Phones are a primary target. To check layouts without a DB: copy the repo to /tmp, replace `src/lib/db.ts` with a Proxy mock (findMany → [], user lookups → a fake user), run `vite dev` with `JWT_SECRET` set in the shell env (not .env), mint a JWT with `jose`, and drive `/usr/bin/google-chrome` via Playwright (`/opt/npm-tools/node_modules/playwright`) at 390px and 360px. Flag elements whose right edge passes the viewport — html/body are `overflow-x: hidden`, so overflow is silently CUT OFF rather than scrollable. Also look at screenshots: in scoped Svelte styles, phone `@media` rules must come AFTER the desktop rules they override. **If `node_modules` is a symlink, add `server: { fs: { allow: ['/tmp/<copy>', '<repo>/node_modules'] } }` to the copy's vite.config** — otherwise the client JS fails to load, pages render only their first view, and clicks (tabs, modals) silently do nothing. Verify by checking which section is actually shown after a click.

**Whole-site sweep (2026-12-22):** `node scripts/mobile-sweep.mjs` (with the mock server on :5199) checks every page + tab at 412/360 for off-screen, clipped and overlapping elements. Fixed in the first sweep: Add/Edit identity + save bar + Edit stat boxes, Settings linked-account rows, survivor profile header, Dex grid width + species card (fixed height hid the last stat row; lowercase stat keys showed as HEAL/MELE), Network tabs, long search placeholders.

## Type-checking in a sandbox without Prisma engine downloads

If `binaries.prisma.sh` is blocked, generate types only:
`PRISMA_SCHEMA_ENGINE_BINARY=/tmp/x PRISMA_QUERY_ENGINE_LIBRARY=/tmp/y PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1 npx prisma generate --no-engine`
(after `touch /tmp/x /tmp/y`). Then `npm run check` gives real results. Re-run plain `npx prisma generate` before anything that needs a live DB.

---

## Important retired context

- "Dino Nuggie" name retired since 2026-05-11. Don't reference it. The product is TekOS.
- Super Spyglass OCR was dropped with the old reader and brought back 2026-12-23 (Casper asked): the reader uses the "35/0/63" panel on the left.
- Old canonical stat order assumption (`HP, STA, OXY, FOOD, WGT, MEL, CRA`) was wrong for the u+/Tek panel. Real panel row order is `HP, STA, Torpor, FOOD, WGT, OXY, Speed, MEL, CRA`. The OCR mapping has to handle the difference.
