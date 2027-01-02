# Changelog

## 1.9.0 — 2027-01-02

- **Codebase Cleanup (No Gameplay or Visual Changes):**
  - Split `src/components/game/GameApp.tsx` (5,431 lines) into a thin shell (~725 lines) with dedicated files under `tabs/`, `modals/`, `events/`, `CompanionBadge.tsx`, and shared `components/ui/` helpers.
  - Split `src/game/sim.ts` (5,405 lines) into 17 domain modules under `src/game/sim/` behind a `sim.ts` barrel re-export.
  - Split `src/game/store.ts` (1,101 lines) into 7 modules under `src/game/store/` behind a `store.ts` barrel re-export, and split `src/game/story.ts` data into `src/game/storyData.ts`.
  - Removed unused/stale files (`src/game/p2p.ts`, `src/game/index.ts`, `REDESIGN-NOTES.md`, `UPDATE-NOTES.md`, `.idea/`, and duplicate `.github/workflows/ipa.yml`) and added `.idea/` to `.gitignore`.
  - Consolidated the 16 per-version test files into 12 system-organized test files (`save`, `migration`, `economy`, `progression`, `corruption`, `expedition`, `arena`, `events`, `story`, `handforge`, `incidents`, `regressions`) while keeping all 137 tests.
  - Added a Project layout section to `README.md`.

## 1.8.0 — 2027-01-01

- **The Tavren Chronicle (Chapters 0–11):** Added all 12 progress-unlocked story chapters spanning three acts (warm and hopeful opening with Foreman Hesta Vann and Pip-3, darkening mid-story around Director Cassia Veyl and the Hollow, and an earned finale in Chapter 11 that unlocks the `Chronicle` theme). Added Index → Chronicle sub-tab, 6 Chronicle fragments, and 3 optional side scenes.
- **Apprentice Identity:** Players choose a custom name and one of 6 original preset portraits at the start of Chapter 0. Dialogue interpolates the chosen name, and both name and portrait remain editable in Settings.
- **Hand-Forging (at Build Start):** Starting a build from Storage offers Auto or Hand-Forge (1 charge every 30 minutes including offline, up to 3; expandable up to 5 via Charge Cell for 25 shards). Quality (Fine +5% income / 0.10% Shiny, Masterwork +10% income / 0.20% Shiny, plus boosted Corruption-week odds) locks in at build start and applies on completion. Queued and offline builds are always Auto.
- **Floor Incidents (All 7 Types):** Foreground-only incidents spawn every 15–20 minutes of active play (never offline): Belt Jam, Bot Malfunction, Power Surge, Rogue Unit, Station Fire, Coolant Leak, and Void Echo (from Chapter 6). Ignoring an incident applies only a short, mild slowdown. Added accessibility toggles in Settings (on/off, fewer incidents, longer timers, relaxed timing).
- **Onboarding, Help & UI Fixes:** Replaced the 13-step text tour with the slim Story Tutorial Bar above the bottom nav and moved full guide content into Help (now directly accessible from Settings). Added 14 first-time tips with automatic veteran migration. Replaced launch screen text with player-facing copy (hiding the update line on web). Moved the notice stack out of fixed overlay into a capped 3-item strip below the header so the Rebirth toast never covers Build/Fuse tabs or the Event Track button. Added a centered 1100px desktop layout (≥1024px) with two-column Work view.
- **Tests:** Added `tests/v180.test.ts` covering new, mid-game, post-tutorial, and legacy DT1/v1.6.0 saves, skip & replay, player identity, incident timing & offline safety, Hand-Forging charges & quality, and all 12 chapter unlocks.

## 1.7.4 — 2027-01-01

- **Shard Shop:** `buyCritLevel` and `buyCritMultLevel` now refuse purchases the player cannot afford, so shards can no longer go negative.
- **Legacy Web Saves:** Fixed the recursive `idbLoadLegacy()` and made `idbLoad()` fall back to the old `droid-tycoon` IndexedDB, so web/PWA saves stored only there migrate on boot.
- **Save Loading:** `hydrateSave` clamps negative credits, shards, chips, Prisms, rebirth, and archive to 0.
- **Auto-tap:** Auto-tap now keeps Prisms (including the all-3 daily quest bonus), total Prisms earned, lifetime credits, period income, and achievements in sync.
- **Rebirth:** A station slot bought with shards is kept on Rebirths 1–2. Rebirth and Core Reforging keep `gachaPity`. Core Reforging mixes the previous rng and archive count so each one rolls new rebirth requirements and shop offers.
- **Offline Progress:** Offline credits count toward lifetime credits, period income, and achievements. The 2x build event and Tap Overdrive only speed up builds for their remaining time and tick down while away. Queued builds start and use the offline time left.
- **Expeditions:** Bots away on an expedition cannot be recalled, awakened from an Inactive Prism, or given the Mutation upgrade.
- **Desktop App:** The close handler saves and destroys the window only once, and the save-pull interval is cleared on reload and close.
- **Polish:** Storage row names and timers are readable at 360px wide, the Rebirth shop toast starts below the weekly event banner instead of covering its Track button, and all lint warnings are resolved.
- **Tests:** Added regression tests for each fix, including the player's legacy DT1 save.

## 1.7.3 — 2027-01-01

- **Bots Tab:** The Vanguard section still filtered for the pre-rebrand role, hiding migrated Vanguard bots. It now uses the Vanguard role. Existing saves retain all bots and require no reimport.
- **Missions:** Restored the role-specific jobs for Vanguard and Navigator bots and stopped rendering the Builder mission background during Vanguard missions.
- **Migration:** Also migrate legacy Iconic shop offers.
- **Tests:** Added regression coverage for the player's legacy save and a save exported by v1.6.0 across all three roles.

## 1.7.1 — 2026-12-31

- **Save Import:** Prefixed save codes now ignore quotes, whitespace, invisible characters, and other non-base64 characters introduced by copying and pasting. Lowercase prefixes, URL-safe base64, and missing padding are accepted in Settings and Save Recovery.
- **Tests:** Added a regression test for a real legacy player save, plus tests covering pasted-code variations and invalid or truncated codes.

## 1.7.0 — 2026-12-31

- **Tavren Forge Rebrand:** Renamed the app to **Tavren Forge** (`tavren-forge`, `com.tavrenforge.app`) across UI, HTML, Capacitor, Electron, Android, iOS, workflows, and documentation.
- **Original Catalog & Terminology:** Standardized unit terminology on bots across Vanguard, Navigator, and Builder roles, renamed the upper reset to Core Reforging, renamed the first expedition route to `drift_belt`, and renamed 107 catalog, fusion, and Iconic units per the rename map.
- **Save & Storage Migration:** Added isolated `src/game/legacyMigration.ts` wired into `hydrateSave`, `decodeSaveInput` (exporting `TF1:` while continuing to accept legacy codes), localStorage, Capacitor Preferences, IndexedDB, filesystem backups, Electron userData, audio settings, and updater preferences.
- **Artwork & Packaging:** Replaced legacy portrait and banner artwork with original Tavren Forge assets under `public/bots/` and added `build/icon.ico`.
- **Tests:** Updated test suite and added `tests/v170.test.ts` covering legacy 1.0.77, 1.5.1, and 1.6.0 save migration fixtures.

## 1.6.0 — 2026-12-31

- **2nd Companion Slot — 250 shards, one-time:** `companionSlot2` unlocks `companion2`. Both companions' bonuses apply; same-type bonuses multiply. Iconic overdrive works from either slot. Companions can't be sent on expeditions. Set from the bot card. Kept across Rebirth and Core Reforging.
- **Fusion Insurance — 40 shards per charge:** `fusionInsurance` charges. `fuseBots(state, ids, insure)` with a charge held keeps the inputs and still queues the result, consuming 1 charge. Requirements unchanged.
- **Rebirth Bot Skip — 60 shards:** `rebirthSkip` + `rebirthSkipIndex`. Waives one bot requirement for the next rebirth (auto: first missing). 1 per rebirth, consumed on rebirth, never credits.
- **Mutation Upgrade — 150 shards:** sets `mutated` (Shiny, ×2 base income) on a chosen owned bot. Blocked for already-Shiny, Iconic, and Inactive Prism bots.
- **Persistence:** New fields sanitized in `hydrateSave`; old saves default to not purchased.
- **Tests:** added `tests/v160.test.ts`.

## 1.5.5 — 2026-12-31

- **Core Reforging unlock:** Minimum rebirth changed from 5 to 9 (`SUPER_REBIRTH_MIN_REBIRTH`). Applied to the sim, the Index button and preview, the Index tab notification dot, and Next Goals. Updated Help and walkthrough text.
- **Core Reforging shards:** `min(60, 30 + 3 × (rebirth − 9))` replaces `min(30, 9 + 3 × (rebirth − 5))`. The Core Reforging count still does not multiply the payout; +15 Prisms unchanged.
- **Compatibility & Tests:** Old saves load through `hydrateSave`; saves at rebirth 5–8 are otherwise unchanged. Updated `tests/v154.test.ts` and older Core Reforging tests.

## 1.5.4 — 2026-12-31

- **Inactive Prism price:** Belt offers now cost `max(obsidian + 1, floor(offerPriceFor(def, 7) × 1.25))` instead of `max(5,000, floor(default price × 1.5))`, so an Inactive Prism always costs more than the same bot at Obsidian. Capsule pulls have no separate Inactive Prism price.
- **Nova/Radiant multipliers:** `VARIANT_INCOME` Nova 1850 → 1125, Radiant 4500 → 1690 (Solar 750, Corrupted 6500 unchanged). `VARIANT_MULTIPLIER` Nova 42 → 39, Radiant 68 → 58. Shop prices follow income. Arena stat multipliers are unchanged.
- **Core Reforging shards:** `9 + 3 × (rebirth − 5)`, capped at 30 (was `(20 + 4 × rebirth) × (1 + 0.2 × max(0, rebirth − 4)) × (1 + 0.45 × archive)`). The archive multiplier no longer applies. +15 Prisms unchanged. Preview text updated.
- **Swipes:** Removed edge-to-edge swipes that changed main tabs. A swipe switches sub-tabs only on Work (Build/Fuse), Shop (Shop/Pull) and Index (Index/Corruption/Goals): start x within 30–70% of width, end x within 10% of an edge, |dx| > 1.5 × |dy|, ignored while a dialog is open, clamped at the ends. Logic lives in `src/game/swipe.ts`.
- **Compatibility & Tests:** Old saves load through `hydrateSave`; added `tests/v154.test.ts`.

## 1.5.3 — 2026-12-29

- **Sunday–Tuesday weekly events:** Corruption, Expedition, and Arena now run only Sunday 00:00:00 → Tuesday 23:59:59 in the device's local time. Wednesday–Saturday is normal play: neutral modifiers, no Corrupted drops or Corruption Pull, no new expeditions, no Arena fights, and no event points.
- **Rotation:** Still Corruption → Expedition → Arena, one event per week, indexed from the local Sunday 00:00. Anchored on local Sunday Jan 4, 2026 so Sun Dec 27 – Tue Dec 29, 2026 stays a Corruption window.
- **Next event banner:** Off-window, the active event banner is replaced by "Next event: <name> starts Sunday · countdown". The dismissible Variant Boost surge popup is unchanged.
- **Track & claims:** Expedition/Arena points tracks cover only the window. At Wednesday 00:00 local, earned-unclaimed tiers go to the last-chance `pendingClaim` and the track resets. Arena attempts and ladder reset when the Arena window ends. Corruption Index tiers are unaffected and claimable anytime.
- **Offline:** `splitOfflineByWeek` splits at local Sunday 00:00 and Wednesday 00:00; off-window segments use neutral modifiers.
- **Migration:** Pre-1.5.3 Monday-00:00-UTC week indexes are converted once to the local-Sunday event week index (`schedule: "sun-tue-local"`). A save loaded off-window mid-event settles into last-chance claims without double pay.
- **Compatibility & Tests:** v1.0.77–v1.5.2 saves load through `hydrateSave`; tests run with `TZ=America/Phoenix`; added `tests/v153.test.ts`.

## 1.5.2 — 2026-12-29

- **Reroll Prism:** Awakened, non-Iconic Prism bots (variants 8, 9, 10) can be rerolled from the bot info card after a confirmation showing the cost. Same odds as awakening (Solar v8 60% / Nova v9 30% / Radiant v10 10%); the same tier can repeat. The result is recorded in the Index and shown through `prismRoll` feedback.
- **Escalating per-bot cost:** First reroll costs 7 Prisms, then 9, 11, 13… (+2 per reroll). Initial awakening remains 5 Prisms. The count is stored as `prismRerolls` and preserved through storage, builds, hydration, and rebirth; fusion into a Prism keeps the highest input count. Rerolls are refused when short of Prisms or while the bot is on an expedition.
- **Compatibility & Tests:** v1.0.77–v1.5.1 saves load through `hydrateSave`; added `tests/v152.test.ts`.

## 1.5.1 — 2026-12-29

- **Corruption Index Completion Tiers:** For Corruption, replaced the points-based event track (15/40/80/130 pts) with tiers tied to Corruption Index progress across the 102 entries (thresholds rounded up): **Tier 1 — 25% (26/102): 10 shards**, **Tier 2 — 50% (51/102): 2 Prisms**, **Tier 3 — 75% (77/102): 20 shards + 2 Prisms**, **Tier 4 — 100% (102/102): Corruption Void theme** (`theme-corrupted-void`; fallback +15 shards & +3 Prisms if already owned).
- **Persistent & Any-Week Claims:** Tiers are stored in `eventData.corruption.claimedIndexTiers`, shown in the Corruption Index tab on every week and in the Corruption event view, claimable once each, and never reset at rollover or included in the weekly `pendingClaim`. Existing Corruption Index milestones (5/10/25/50/all) are unchanged and stack with the new tiers.
- **No Corruption Event Points:** During Corruption weeks, builds, missions, fusions, capsule pulls, Corruption Pulls, upgrades, and taps add 0 event points. Expedition and Arena points tracks are unchanged.
- **Migration:** On first load, old Corruption-week claimed T1/T2/T3 map to ci_25/ci_50/ci_75 (marked claimed). Old T4 is not mapped: if it granted Corruption Void, the theme stays owned and the new 100% tier pays the fallback. Old tiers earned but unclaimed while a Corruption week is still in progress are kept in `legacyTrackPending` and claimable via **Claim Previous Corruption Track** (claiming maps T1–T3). Unclaimed tiers from a Corruption week that already rolled over still use the existing last-chance `pendingClaim`; claiming either side retires the mapped duplicate.
- **Compatibility & Tests:** v1.0.77–v1.5.0 saves load through `hydrateSave`; added `tests/v151.test.ts`.

## 1.5.0 — 2026-12-29

- **Arena Weekly Event:** Activated `arena` in the 3-event weekly rotation (Corruption → Expedition → Arena), completing the full weekly event cycle in `eventData.arena` and `WeeklyEventPanelSlot`.
- **Turn-Based Vanguard Bot Combat:** Added deterministic seeded turn-based combat (`src/game/arena.ts`) for squads of 1–3 qualifying floor `type: "battle"` bots (including Iconics, Corrupted, Prism, Shiny, Relic, pull-only, and expedition-only Vanguard bots; no floor lock). Stats (HP/ATK/DEF/SPD) derive from rarity, variant, traits, and factory upgrades. Actions: **Attack** (1.0× ATK, 10% crit), **Guard** (-50% dmg taken + 12% HP heal), and **Special** (1.75× ATK + 1-turn Boss Stagger, 3-turn cooldown).
- **5-Boss Escalating Ladder & Attempt Limits:** Added 5 original bosses (**SCRAP-WARDEN MK-I**, **VOLT-SERPENT X4**, **AEGIS-COLOSSUS**, **CHRONO-MANTIS**, **APEX-TITAN OMEGA**) with escalating HP/ATK/DEF and one-time weekly rewards totaling +92 shards, +7 Prisms, and +130 event pts. Attempts cap at 5 (regenerating 1 every 2 hours online/offline); ladder resets on weekly rollover while lifetime wins and highest boss cleared persist.
- **Exclusive Theme & Tests:** Added the non-pullable **Colosseum Gold** (`theme-colosseum-gold`) theme at Tier 4 (130 pts). Preserved full save compatibility for v1.0.77–v1.4.0 saves and added `tests/v150.test.ts`.

## 1.4.0 — 2026-12-28

- **Expedition Weekly Event:** Activated `expedition` in the 3-event weekly rotation (Corruption → Expedition → Arena; Arena remains Coming Soon for v1.5.0), plugging into `eventData.expedition` and `WeeklyEventPanelSlot`.
- **3 Timed Routes & Strict Bot Locking:** Added **Drift Belt Survey** (20m, 1 bot, +4 shards, +8 pts, 15% Relic / 12% bot), **Sunken Relay Vault** (45m, 2 bots, +10 shards + 1 Prism, +18 pts, 30% Relic / 28% bot), and **Deep Void Trench** (90m, 3 bots, +22 shards + 2 Prisms, +35 pts, 50% Relic / 50% bot). Assigned bots are locked from floor income, missions, selling, upgrading, fusing, and companion slots until claimed; expeditions in flight at Monday 00:00 UTC rollover finish offline and remain claimable afterward.
- **Relic-Touched Mutation & 5 Expedition-Only Bots:** Added the permanent `expeditionMutation: "relic"` trait (`+35%` base income, distinct from Shiny and Corrupted) and 5 original expedition-only bots (**ATLAS-7**, **ROVER-M7**, **SCOUT-V9**, **DRIFT-ARC**, **HORIZON-X**, `1.4×` exclusive income bonus; `+15` shards salvage fallback if storage is full).
- **Signal Boost Minigame:** Added a mobile-friendly timing-bar minigame (`playExpeditionMinigame`) that shaves 10% base duration on sweet-spot hit (5% partial), bounded to 3 boosts per run (max 30% reduction) with a 60-second cooldown.
- **Exclusive Theme & Tests:** Added the non-pullable **Frontier Chart** (`theme-frontier-chart`) theme at Tier 4 (130 pts). Preserved full save compatibility for v1.0.77–v1.3.0 saves and added `tests/v140.test.ts`.

## 1.3.0 — 2026-12-28

- **3-Event Weekly Rotation & Shared Framework:** Replaced the 6 v1.2.0 weekly events with 3 big weekly events rotating deterministically every **Monday 00:00 UTC**: **Corruption** (implemented in v1.3.0), **Expedition** (placeholder coming in v1.4.0), and **Arena** (placeholder coming in v1.5.0). Added a shared `eventData` persistent slice and `WeeklyEventPanelSlot` UI hook so Expedition and Arena plug in cleanly. Players keep any v1.2.0 event cosmetics (`frame-chrono-circuit`, `theme-aurora-foundry`) already unlocked.
- **Corruption Event & 9th Variant (Corrupted, `v11`):** During Corruption week, Corrupted bots (dark void/glitch card styling, `6500` variant income, `+10%` Void Surge floor income) can spawn on the Shop belt (8%), in Capsule pulls (8%), and on completed builds (5%, gated per offline week segment across Monday 00:00 UTC boundaries).
- **Corruption Pull & 6 Event-Only Bots:** Added the event-only **Corruption Pull** (`15` shards for 1×, `65` shards for 5×; active only during Corruption week) with a 35% chance for 6 original pull-only Corrupted bots (**VEX-NULL**, **GLITCH-MK4**, **HEX-SHARD**, **RIFT-WALKER**, **VOID-WEAVER**, **OBELISK-9**, `1.5×` exclusive income bonus) and 65% for a Corrupted catalog bot.
- **Separate Corruption Index:** Added a dedicated **◈ Corruption** sub-tab under Index tracking discovered Corrupted bots separately from the normal 8/8 Index, with one-time per-entry shard rewards (Common +2, Uncommon +3, Rare +5, Epic +8, Legendary +12), a Claim All button, and milestone rewards at 5 (+10 shards), 10 (+20 shards & 2 Prisms), 25 (+40 shards & 4 Prisms), 50 (+75 shards & 6 Prisms), and All (+150 shards & 12 Prisms). Corrupted bots and Corruption Index progress persist after rollover, Rebirth, and Core Reforging.
- **Exclusive Corruption Theme:** Completing Tier 4 (130 pts) during Corruption week unlocks the non-pullable **Corruption Void** (`theme-corrupted-void`) theme.
- **Compatibility & Tests:** v1.0.77, v1.1.0, and v1.2.0 saves hydrate cleanly; added `tests/v130.test.ts` covering rotation order, Corrupted gating live & offline across boundaries, Corruption Pull & pull-only bots, Corruption Index rewards, persistence, exclusive theme, v1.2.0 cosmetics retention, and non-negative shards.

## 1.2.0 — 2026-12-28

- **Weekly Events & Event Track:** Added 6 deterministic weekly events rotating every **Monday 00:00 UTC** (works offline; every save agrees): **Prism Harvest** (2× mission Prisms), **Crystal Conveyor** (+20% featured belt variant & +10% floor credits), **Turbo Assembly** (1.5× build & fusion speed), **Alloy Anomaly** (5× Mutated chance & +15% floor credits), **Shard Salvage** (+1 shard per capsule pull), and **Mission Rush** (1.35× mission speed & +25% mission credit payout). Added a live countdown banner, 4-tier Event Track (15 / 40 / 80 / 130 pts), two non-pullable event-exclusive cosmetics (**Chrono Circuit** card frame & **Aurora Foundry** theme), rollover reset with a last-chance claim prompt, and week-boundary splitting in `applyOffline` so modifiers apply strictly to active offline time.
- **Expanded Welcome-Back Summary:** `applyOffline` now records time away (and cap), credits earned, bots built, missions won/failed with recent results, surges missed, and weekly event active time.
- **Shard Shop Offline Upgrades:** Exposed **+1h Offline Cap** (50 shards, up to 24h) and added **Offline Efficiency** steps (**25% → 35% → 50%** for 60 / 120 shards) with shard confirmation and balance checks, preserved across Rebirth and Core Reforging.
- **Daily Quest Pool & Scaling:** Expanded daily quests to a 10-quest pool (taps, buys, builds, upgrades, capsule pulls, missions, fusions, Prism awakenings) with modest income/sec credit scaling (Easy = `max(200, floor(ips * 45))`, Medium = `max(2000, floor(ips * 120))`) and an All-3 completion bonus (+6 shards & +1 Prism).
- **Weekly Goals, 7-Day Login Calendar & Next Goals:** Added 3 rotating weekly goals (20–25 shards or 4–5 Prisms), upgraded daily streak claims into a 7-day calendar (advances once per day, resets after a missed day), and added a **Next Goals** panel in the Achievements/Goals tab.
- **Compatibility & Tests:** v1.0.77 and v1.1.0 saves load unchanged through `hydrateSave`; expanded `npm test` to 28 passing tests across 10 suites.

## 1.1.0 — 2026-12-28

- **Unified save hydration (`hydrateSave`):** Boot load, import, and backup restore all share one `hydrateSave(parsed)` path that validates save structure, applies all defaults, and runs `repairIds`, `freeStuckBots`, `migrateUpgradePity`, `restoreIconicFlags`, `normalizeOverdrive`, `normalizeCosmetics`, `normalizeStats`, and `restoreAchievements`.
- **Safe import & `TF1:` save codes:** Export Save now generates a copyable `TF1:` base64 save code (with clipboard copy, manual fallback textarea, and JSON file download). Import Save accepts both `TF1:` codes and JSON files, rejects invalid inputs cleanly, shows a confirmation summary (credits, bots, rebirths, Core Reforgings, saved time), and backs up the current game before replacing.
- **Rolling backups & non-destructive recovery:** Added 3 rotating IndexedDB backup slots (at most every 5 minutes) plus 1 daily snapshot, device backup copy, and Electron `.bak` backup before overwrite. Settings includes **Restore backup** with confirmation. If a stored save cannot be read on boot, it is never overwritten; a **Save Recovery** screen offers Restore backup, Import save, raw save download, and Start new game (with confirmation).
- **Reset fixes:** `reforge` and `superRebirth` now deep-copy `quests` and preserve `offlineCap`; `buyShardPack("offline")` returns state unchanged when shards are short.
- **Save status, lint & regression suite:** Settings displays save status (`getSaveStatus()`), last saved time, and last backup time. Fixed all ESLint errors (0 errors). Added an in-repo `npm test` (`node --test`) suite covering hydration, IDs, queues, offline payouts/earnings, daily quests, upgrade pity, `boughtOffers`, cosmetics, rebirth preservation, save codes, backups, and failed-load recovery.
- No balance or gameplay number changes; v1.0.77 saves load identically.

## 1.0.77 — 2026-12-28

- **Dismissible Surge popup:** The floating Variant Boost / Surge notice in the top notice stack now includes an easy-to-tap close (×) button (`aria-label="Dismiss surge notice"`). The popup and its button accept pointer events even though the notice stack itself is `pointer-events-none`.
- Dismissing hides only the floating popup for the rest of that surge. The surge boost is unaffected, and the surge banner above the Shop stays visible while the surge is active.
- The popup returns automatically when a new surge starts after the previous one ends, or when a different surge is bought in the Shard Shop. Buying more time on the same active surge keeps the popup dismissed.
- Saves remain fully compatible.

## 1.0.76 — 2026-12-28

- **Shop belt spacing fix:** Equipping a non-standard Bot Card Frame (Riveted Alloy, Neon Edge, Gilded Crest) set `position: relative` on every `.bot-card`, which overrode the Shop belt cards' `absolute` positioning. Belt cards fell into normal flow, shrank to their content width, and were spaced about 72px apart instead of 6px, leaving large empty gaps. Belt cards are now pinned to `position: absolute`, so frames no longer change belt layout.
- **Belt Skin layout fix:** Unlockable Belt Skins inset belt cards by 16px on each side and used thicker belt borders (3px Hazard, 2px Holo/Prism) than the classic 1px border, so the belt cards changed width and position when switching skins. All skins now keep the classic 4px inset and 1px border.
- **Slim side rails:** Hazard Rails, Holo-Track, and Prism Rail draw 6px side rails as absolutely positioned overlays on top of the card edges, so the skins stay clearly visible without affecting layout.
- Saves remain fully compatible.

## 1.0.75 — 2026-12-27

- Iconic bot missions now pay credits based on the Iconic's floor income. Mission payouts read each Iconic's catalog output (2), so an Iconic mission always paid about 120 credits (Easy) no matter how strong the floor was.
- Iconic mission credit rewards now scale with the Iconic's 15% floor base income, doubling when the Iconic is mutated, and still get the usual tier, Battle companion, and ORRIN-STAR mission multipliers. The mission preview on the bot card, queued missions, and the payout on completion all use the same amount.
- Non-Iconic bot mission rewards are unchanged.

## 1.0.74 — 2026-12-27

- **Bold Belt Skins:** Hazard Rails, Holo-Track, and Prism Rail now restyle the entire Shop conveyor: thick top and bottom rail overlays drawn above the scrolling cards, matching side rails (belt cards inset slightly to reveal them), a distinct tread or surface pattern, and a strong outer glow. Hazard Rails uses amber-and-black caution chevrons on a riveted steel tread, Holo-Track uses a luminous cyan holographic grid with neon energy rails, and Prism Rail uses iridescent rails over a dark-violet faceted crystal surface with a slow rail shimmer (disabled for reduced motion).
- **Bold Bot Card Frames:** Riveted Alloy, Neon Edge, and Gilded Crest now draw heavy outer borders, corner rivets, brackets, or crests, and glows. Card Frames previously only applied to Bots floor cards; they now also apply to Storage rows, Shop belt cards, and occupied Build stations.
- **Special card treatments preserved:** Frame glows are drawn on pseudo-elements, so variant glows, Mutated, Inactive Prism, Prism sub-variant styling, and Rebirth rings are unchanged.

## 1.0.73 — 2026-12-27

- **Collapsible companion avatar (top-right):** Removed the bottom-left floating companion pill that covered the shop belt and bottom cards. The companion is now a small circular avatar button tucked in the top-right corner just below the header. Tapping it expands a compact pill leftward with the companion's name, active bonus, and an **Info** button that opens its bot card; tapping the avatar again or outside collapses it.
- **Tap Effects now visible:** Removed the inline `tapGlow` animation on the TAP button that overrode every Tap Effect's glow. **Plasma Ring**, **Overclock Gold**, and **Nova Burst** now each give the TAP button a distinct gradient, rim, and pulsing halo (Overdrive keeps its own gradient while still showing the effect's halo).
- **On-tap bursts:** Each tap spawns a short expanding burst at the touch point, styled to the equipped Tap Effect (soft brass ripple, cyan plasma ring, golden shockwave, or multi-ring prismatic burst). Bursts are capped at 8 and cleaned up automatically.

## 1.0.72 — 2026-12-27

- **Selectable Themes & Unlockable Cosmetics:** Added 20 cosmetics across 4 slots (**Themes**, **Belt Skins**, **Card Frames**, and **Tap Effects**), including 3 starter themes (**Workshop**, **Midnight Forge**, **Amber Foundry**) and 14 pullable Rare, Epic, and Legendary cosmetics. Accessible via the **Themes & Cosmetics** Wardrobe in Settings, Pull, and the Shard Shop.
- **Shard Cosmetic Pull (30 Shards):** Added a **Cosmetic Pull** card in the Pull tab (Rare 60% · Epic 28% · Legendary 12%) with full duplicate protection (always unlocks a new unowned item, disables cleanly at 14/14 unlocked) and a one-click **Equip Now** preview card.
- **Permanent persistence:** Unlocked and equipped themes & cosmetics persist across Rebirth and Core Reforging, with 100% backwards-compatible hydration for older saves.

## 1.0.71 — 2026-12-27

- **Variant Boost duration reduced to 2 minutes:** Automatic 30–60 minute Variant Boost surges and Shard Shop Variant Boost purchases now last 2 minutes (120 seconds) instead of 10 minutes. Buying the same active surge extends it by +2 minutes.

## 1.0.70 — 2026-12-27

- **Removed Belt Pull & added 30–60 min Per-Variant Boost Events:** Removed Belt Pull from the Pull tab and added scheduled Variant Boost Events firing every 30 to 60 minutes for 10 minutes each. Each event boosts a single non-default variant (**Quartz**, **Gold**, **Sapphire**, **Diamond**, **Rainbow**, **Obsidian** at +30% direct belt rate, or **Prism** at 20% / 5× Inactive Prism spawn rate) with live top-bar and Shop countdown banners.
- **Shard Shop Variant Boost Events:** Players can now purchase a 10-minute Variant Boost Event for any non-default variant in the Shard Shop (15–75 Shards, extending by +10m if already active).
- **Prism as the 8th Index Variant & Pulled Inactive Prisms:** Added Prism as the 8th variant slot in the Index Collection Book (`8/8 ★` sets), where any Prism sub-variant (**Solar**, **Nova**, or **Radiant**) fills the 8th Prism slot. Capsule pulls (`gachaPull`) now also have a chance (4% normal, 20% during Prism Surge) to drop Inactive Prism bots.

## 1.0.69 — 2026-12-27

- **New Prisms currency:** Added **Prisms** to the header bar and Stats panel. Earn Prisms from successful missions (Easy 20% for 1, Medium 45% for 1–2, Hard 100% for 2–3), Rebirth (+3), Core Reforging (+15), and the Shard Shop (`5 Prisms` for `40 Shards`). Prisms persist across Rebirth and Core Reforging.
- **Inactive Prism bots on the Shop belt:** Post-tutorial shop belt offers have a `4%` chance to appear as **Inactive Prism** bots (frosted crystal card & `◇ Inactive Prism` badge) that earn a set `500/s` base income (`×2` if mutated) until awakened.
- **Random Prism Awakening in Bot Info Card:** Open any Inactive Prism bot's info card and spend `5 Prisms` to randomly awaken it into **Solar Prism (60%)**, **Nova Prism (30%)**, or **Radiant Prism (10%)**.

## 1.0.68 — 2026-12-27

- **Mutated / Shiny chance raised to 0.05%:** Station and fusion build completions now have a `0.05%` (1 in 2,000) chance to produce a prismatic **Mutated** variant (`2×` base income).
- **Pure 15% Iconic income:** Removed the `50,000/s` flat floor on Iconic bots — each Iconic now earns purely `15%` of combined non-Iconic floor base income (`×2` if mutated).
- **Unlockable Prism variants (Solar → Nova → Radiant):** Added three sequential Prism tiers that start inactive and unlock in the Shard Shop for set credit costs:
  - **Solar Prism (v8):** `5,000,000` credits · `×750` base income.
  - **Nova Prism (v9):** `50,000,000` credits · `×1,850` base income.
  - **Radiant Prism (v10):** `500,000,000` credits · `×4,500` base income.
  - Inactive Prism tiers cannot spawn on the belt, be pulled in Belt Pull, or be reached via chip upgrades/fusion; once unlocked they activate across belt spawns, Belt Pull, chip upgrades, fusion, and Index badges.

## 1.0.67 — 2026-12-27

- **Index Collection Book bonuses:** Each bot entry with all 7/7 variants collected grants `+1%` credits and `+0.5%` build speed, with a live Collection Book summary card and `7/7 ★` badges in the Index tab.
- **Shiny / Mutated bots (0.0005%):** Station and fusion build completions have a `0.0005%` (1 in 200,000) chance to produce a prismatic **Mutated** variant that earns `2×` base income.
- **Late-game Iconic income scaling:** Each Iconic bot now earns `max(50,000/s, 15% of combined non-Iconic floor base income)` so Iconics stay strong into the late game.
- **Full 10-Iconic Always-On Passive & Companion Overdrive rework:**
  - **ORRIN-STAR:** Passive `+50%` mission credits & chips · Overdrive `×2.5` mission rewards & `+1` active mission slot.
  - **KIVO-ORBIT:** Passive `+40%` station build speed · Overdrive `×2.5` build speed & auto-starts next Storage bot.
  - **AURELIA-9:** Passive `+35%` global floor income · Overdrive `×2.5` global income & `+25%` offline earnings rate (50% total).
  - **VANTA-JUDGE:** Passive `+25%` mission shard chance · Overdrive `100%` mission shard drop & `×2` shards dropped.
  - **RUST-SPARK:** Passive `+50%` tap power & build cut · Overdrive `×2.5` tap power & `+50%` Auto-Tap duration.
  - **D-O:** Passive `+50%` fusion build speed · Overdrive `×2.5` fusion speed & `+1` fusion slot.
  - **IRON-RATTLE:** Passive `+5%` chip upgrade odds & pity at 8 fails · Overdrive `+10%` upgrade odds & `25%` chip refund on fails.
  - **MERCURY-31:** Passive `-25%` mission duration · Overdrive `½` mission time & missions never fail.
  - **FORTUNE-CORE:** Passive `+10%` crit chance & `+0.5×` crit mult · Overdrive `×2` crit chance & crits shave extra build time.
  - **SONATA-V5:** Passive `20%` off belt prices & better rare odds · Overdrive `50%` off belt prices & slower belt scroll speed.

## 1.0.66 — 2026-12-27

- Prestige multipliers: Rebirth now scales `×1.20^rebirth`, Core Reforging scales `×1.5^superRebirth`, and Money boost gives `+9%` income per level.
- Floor Synergies / Set Bonuses: Balanced Squad (`+15%` up to `+25%` income for 1–5+ of each role), Rarity Diversity (`+5%/+10%/+20%` mission speed for 3/4/5+ distinct rarities), and Variant Set (`+10%` build speed for 3+ bots of the same variant).
- Rebalanced post-tutorial shop belt prices to close the early-to-mid payback cliff (Common ~5m, Uncommon 12–15m, Rare 30–40m, Epic 1.5–2h, Legendary 4–5h).
- Added sort & filter controls (Idle, Rebirth, Role chips, and sort options) on Bots and Storage.
- Added an in-game Patch Notes page (accessible from Settings and the header version pill) plus a one-time "What's New" modal on version updates.

## v1.0.65 (2026-12-27)
- **One copy of each Iconic:** Players can now own at most one copy of each Iconic across the floor, storage, and active builds. Fixed finished Iconic builds dropping their `iconic` flag and trait, blocked buying back or pulling an Iconic you already hold, and restored missing Iconic flags on existing saves.
- **1% rebirth bot spawn:** Lowered the rebirth-needed belt spawn chance to a flat 1% (`REBIRTH_BOT_SPAWN_CHANCE = 0.01`).
- **Daily mission quest fixed:** Ensured both minigame missions and legacy jobs always increment and settle the "Finish 2 missions" daily quest (including offline completions and safe guards around feedback/shards).
- **Steeper normal rebirth credit gate:** Kept rebirths 0–3 smooth (`1,100` to `7,309`) and scaled credits ×5 per loop past rebirth 3 (`50k` at r4, `250k` at r5, `1.25M` at r6, `6.25M` at r7, `31.25M` at r8) so credits matter on every loop.
- **Tap Overdrive bar:** Added a Tap Overdrive meter on the TAP button—100 manual taps trigger 15 seconds of 2× build speed (stations & fusion) and 2× tap power.
- **Preserved:** All v1.0.54–v1.0.64 fixes and features, and save compatibility.

## v1.0.64 (2026-12-26)
- **Iconic flat income & mission payouts:** Iconic bots now earn a set flat 50,000 credits/sec (100,000/s with the double-credits trait) instead of scaling by variant. Mission credit payouts are 5x higher (`MISSION_PAYOUT_MULT = 5`) and chip drops are 2x higher (`MISSION_CHIP_MULT = 2`).
- **Slower build timers:** Build times are ~2.2x longer than v1.0.63 (default variant: ~6.6 min common, 18.7 min uncommon, 49.5 min rare, 115 min epic, 231 min legendary, 148 min iconic), scaling up with variant. Running builds keep their saved timers.
- **Daily quests fixed:** Fixed the "Build or buy 3 bots" quest so it tracks direct builds and shop buys (not just queued starts), fixed auto-tap saving quest progress, and ensured completed daily quests register and claim cleanly.
- **Rarer rebirth bots on belt:** Cut the rebirth-help belt spawn boost roughly in half (`2.5%` base up to `7%` max), keeping rebirth bots rarer while avoiding the old drought.
- **Next-goal achievements:** Achievements in Index now display the next active/claimable goal rather than a full list of every tier.
- **Stats rename:** Renamed "Stats and quests" to "Stats" and removed the duplicate daily quests block from Settings.
- **Finish all builds = 200 shards:** Lowered instant build finish cost to 200 shards (`INSTANT_FINISH_SHARDS = 200`).
- **Shard purchase confirmations:** Added confirmation dialogs before spending shards across the Shard Shop and Iconic Pull.
- **Bigger multi-buy Tap Level:** Enlarged the Tap Level upgrade control and added multi-buy support (`buyTapLevel(prev, count)`).
- **Updated walkthrough tutorial:** Refreshed tutorial steps and copy to match current mechanics (rebirth rings, 3 side-by-side build stations, tapping builds, missions, companion tap, per-bot upgrade chips & pity, achievements/daily quests, and shard confirmations).
- **Per-bot upgrade chip pity:** Moved upgrade chip gamble pity from a shared counter to per-bot tracking (`upgradePityById`, keyed by `bot.id`) with automatic backwards-compatible save migration (`migrateUpgradePity`).
- **Preserved:** All v1.0.54–v1.0.63 fixes and features, and save compatibility.

## v1.0.63 (2026-12-25)
- **Longer builds:** Builds were too quick in v1.0.62. Default-variant builds now take about common 3 min, uncommon 8.5 min, rare 22.5 min, epic 52.5 min, legendary 105 min, and iconic 67.5 min, scaling up with variant. Builds already in progress keep their original timers.
- **Tapping builds:** Each tap now removes 0.6 s plus 0.4% of that build's full length, multiplied by tap level, crits, and combo. Tapping stays worthwhile on long builds without finishing them instantly (about 137 taps to finish a common by tapping alone). Tap feedback shows the time removed (for example "build -1.3s"), and active build stations flash briefly on each tap, brighter on crits. The compact 3-column BuildArms layout is unchanged.
- **Storage rebirth border clipping:** The Storage list scrolls with `overflow-y-auto` and had no inner padding, so the gold rebirth ring drawn outside each card was cut off on the left and top. The list now has inner padding so the full ring shows.
- **Bots rebirth ring:** Bots tab cards set an inline `boxShadow`, which overrode the Tailwind rebirth ring, so the gold ring never showed there. The ring is now part of the inline shadow.
- **Build event:** The build speed event only shortened builds started while it was active and did nothing for builds already running. It now speeds up all running builds and fusion builds by 1.6x while active.
- **Shop event:** Boosting rare, epic, and legendary odds without rescaling pushed the cumulative odds past 100%, so legendary bots could never appear and epic bots became rarer during the event. The odds are now rescaled, so rare, epic, and legendary all become more common.
- **Event banner:** The banner now states each event's concrete bonus instead of a bare kind and multiplier (the shop event showed "×1.0").
- **Duplicate shop purchases:** Buying a belt offer passed a snapshot of it so the purchase still worked if the belt scrolled it away. A second click (double tap) found the offer already gone, fell back to that snapshot, and added the same bot to storage again. Bought offer ids are now remembered, so a repeated click cannot buy the same offer twice, while an offer that merely scrolled off can still be bought once.
- **Shop purchase duplication:** Blocked `buyOffer` from reusing its `snapshot` fallback after an offer was already bought (tracking recent `boughtOffers` so a double-tap or late click can never duplicate a bot into Storage), and prevented the rebirth-help spawner from stacking a second copy of a rebirth bot that is already on the belt or building.
- **Preserved:** All v1.0.54–v1.0.62 fixes and features, including 180-shard iconic pulls, and save compatibility.

## v1.0.62 (2026-12-25)
- **Iconic pull:** Now costs 180 shards. The Pull button and the Index note both read the same `ICONIC_PULL_COST`.
- **Longer grind:** Build times are about 3x v1.0.61 across rarities, and higher variants add a bit more time, so build stations and the Builder / KIVO-ORBIT boosts matter more. Still far below the v1.0.60 build walls.
- **Shop prices:** Post-tutorial shop prices are higher (common 260–1,700, uncommon 2,400–18,000, rare 90k–950k, epic 1.6M–22M, legendary 32M–480M).
- **Belt spawns:** The rebirth-needed bot boost and the high-variant boost are toned down from v1.0.61, while staying well above the old 1.6% rebirth-bot rate.
- **Rebirth loop:** Rebirth credit requirement is now 1,100 × 1.88^rebirth (was 900 × 1.75^rebirth). Core Reforging now needs 300,000 credits (was 150,000) in addition to rebirth 5.
- **Pull prices:** Capsule pull 750,000 / 3,300,000 and Belt pull 180,000 / 780,000 (default variant), up from v1.0.61.
- **Preserved:** All v1.0.54–v1.0.61 fixes and features, and save compatibility.

## v1.0.61 (2026-12-25)
- **Queued missions stuck on screen:** Queued missions were started from a copy of the save without copying the id counter back, so several active missions could share one id. Mission cards are keyed by id and Cancel removes by id, so cards could stick or disappear together and leave bots marked as on a mission. The counter is now kept, duplicate or broken missions are repaired during play and on load, finished missions are resolved instead of left on screen, and Cancel removes only the chosen mission.
- **Missions while away:** Queued missions now use the remaining away time, so a queued chain keeps running while the app is closed. Returning from the background without reloading now applies the time spent away (the game loop pauses in the background), so missions and builds match real time.
- **Push notifications:** Alerts are cleared before new ones are scheduled, so finished, cancelled, or shifted builds and missions no longer fire old alerts. Schedule and cancel calls run in order, alerts are only armed while the app is in the background and are cleared if the app comes back mid-schedule, finished missions are skipped, and build alerts account for the Builder companion speed.
- **Rebirth banner on reopen:** The saved "rebirth bot in the shop" ping from the previous session is cleared on launch, so the banner no longer replays it. The shop belt also moves forward by the time spent away instead of reopening on the same rotation.
- **Economy rebalance:** Shorter build times by rarity, lower shop prices after the tutorial, higher-variant odds that rise with shop level and rebirths, a chance for the belt to stock a bot still needed for rebirth, a gentler rebirth credit curve, and lower pull prices. Fixed the KIVO-ORBIT build-speed trait being applied once per owned bot.
- **Bot mission animations:** The emoji mission scenes are replaced with animated SVG scenes: a Vanguard bot firing at a target drone, an navigator scanning a starfield radar, and a worker bot welding a reactor conduit. Reduced-motion support included.
- **Preserved:** All v1.0.54–v1.0.60 fixes and features, and save compatibility.

## v1.0.60 (2026-12-25)
- **Tab notification dots:** Small brass dots on the bottom nav. **Work** lights up when an unlocked build station is idle and storage has bots. **Index** lights up when an achievement is ready to claim, the daily reward is ready, or rebirth / Core Reforging is ready.
- **Tappable mission results:** Mission SUCCESS / FAILED banners remember which bot ran the mission. Tapping a banner opens the Bots tab and that bot's info card. The × button only dismisses the banner.
- **Rebirth highlights:** Storage, the Bots tab, and the Fuse picker now show the same gold rebirth ring and a Rebirth badge as the Shop belt, using one shared `isRebirthNeeded` check.
- **Fusion warning:** If Fuse would consume a bot still needed for the next rebirth, a confirmation asks "Fuse anyway?" with Cancel and Fuse anyway.
- **Queue controls:** Build and mission queues are chips. Tap a chip to move it to the front, tap × to remove it, and use Clear when two or more are queued.
- **Daily reward in Achievements:** The daily shard reward moved from the Rebirth card to a Daily reward card at the top of Index → Achievements, with streak, countdown, Claim, and daily quest progress.
- **Deeper stats:** Stats now tracks credits spent, peak income/sec, shards and chips earned, taps, crit taps, play time, bots bought/built/sold/scrapped, pulls, highest variant, mission wins/losses, and upgrade wins/losses. New counters default safely on older saves and carry through rebirth and Core Reforging. The Settings stats panel is grouped into Economy, Tapping & time, Bots & factory, Missions & upgrades, and Rebirth & progress.
- **Preserved:** All v1.0.54–v1.0.59 fixes and features.

## v1.0.59 (2026-12-25)
- **Tappable companion badge:** Tapping the floating companion pill now switches to the Bots tab and opens that companion bot's info card.

## v1.0.58 (2026-12-25)
- **Bots tab card borders:** Updated Bots tab cards in `src/components/game/GameApp.tsx` to use the same 3px colored variant border and crisp dark outline + glow as the Shop belt cards.

## v1.0.57 (2026-12-25)
- **Shop conveyor belt glitch fix:** Removed `transform` from the global `button:not(:disabled)` CSS transition in `src/styles.css`, which was fighting the per-frame `translateY(...)` updates on shop belt buttons and making them jitter/snap back and forth.

## v1.0.56 (2026-12-25)
- **Type safety:** Added the active `minigames`, `eventTaps`, `rebirthAlerts`, and `vouchersMinted` fields, plus `crit` on feedback, to the game types, and fixed save-load daily defaults and optional bot names. `npx tsc --noEmit` now reports 0 errors.
- **Dead code removed:** Deleted unused `lessons.ts`, `wire.ts`, `audio.ts`, `format.ts`, `worth-chart.tsx`, and `ui/modal.tsx`, plus unused components (`StationVideo`, `BuildScene`, `Yard`, `Walkthrough`), unused helpers, and unused imports.
- **Smoother play:** `tapAction` now copies only the fields it changes instead of deep-cloning the whole save. Results match v1.0.55, including auto-tap. Hidden tabs skip the 250 ms re-render until opened, the shop belt skips per-frame React updates while hidden (rotation still continues), bot portraits are cached, and `localStorage` writes are throttled to about once a second with a forced flush on hide/unload.
- **Cleaner look:** Lighter 1px card and station borders with subtle elevation, a steadier HUD with tabular numbers, a clearer active tab, and one top stack for the event, rebirth, and mission success/fail banners so they no longer overlap. The 3-column `BuildArms` stations stay compact.
- **Preserved:** All v1.0.54 and v1.0.55 fixes and features, and save compatibility.

## v1.0.55 (2026-12-24)
- **Compact side-by-side build stations:** Placed all 3 build stations in a single 3-column side-by-side row while keeping the `BuildArms` robotic assembly animation, progress bar, timer, and locked/standby states compact so Storage has much more room on screen.

## v1.0.54 (2026-12-24)
- **Bot tap / rebirth ID fix:** Preserved `serial` across rebirth (`reforge`) and added `repairIds` on rebirth and save load so post-rebirth bots never collide with kept bots.
- **Mission result notices:** Added `SUCCESS` / `FAILED` banners for manual, queued, job, and offline-completed missions, including rewards earned; offline completions now roll and pay out properly.
- **Queue stuck fix:** Added `repairQueues`, `drainMissionQueue`, and `drainBuildQueue` so blocked slots no longer stall queues behind them, stale/sold/fused/scrapped IDs are pruned, and lingering `"job"` duties are cleared on load.
- **Rebirth banner fix:** Prevented shop conveyor `rebirthPing` updates from resetting the hide timer, added a dismiss (`×`) button, a 6-second auto-hide with render fallback, and a 30-second per-bot cooldown.
- **Build station animation:** Added `BuildArms` animated robotic assembly arms (welding, sparks, scan line, standby state, and reduced-motion support).
- **Upgrade pity & Continue spins:** Added persisted `upgradePity` guaranteeing success after 10 consecutive failed spins (carries through rebirth/Core Reforging) plus `Spin again`, `Continue spins`, and `Stop` controls on the upgrade wheel.
- **Auto-tap carryover on rebirth:** Preserved active `autoTapUntil` (and `autoTapReady` in `superRebirth` when active) so an in-progress auto-tap keeps running after rebirth.
