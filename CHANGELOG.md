# Changelog

## v1.0.60 (2026-12-25)
- **Tab notification dots:** Small brass dots on the bottom nav. **Work** lights up when an unlocked build station is idle and storage has droids. **Index** lights up when an achievement is ready to claim, the daily reward is ready, or rebirth / super rebirth is ready.
- **Tappable mission results:** Mission SUCCESS / FAILED banners remember which droid ran the mission. Tapping a banner opens the Droids tab and that droid's info card. The × button only dismisses the banner.
- **Rebirth highlights:** Storage, the Droids tab, and the Fuse picker now show the same gold rebirth ring and a Rebirth badge as the Shop belt, using one shared `isRebirthNeeded` check.
- **Fusion warning:** If Fuse would consume a droid still needed for the next rebirth, a confirmation asks "Fuse anyway?" with Cancel and Fuse anyway.
- **Queue controls:** Build and mission queues are chips. Tap a chip to move it to the front, tap × to remove it, and use Clear when two or more are queued.
- **Daily reward in Achievements:** The daily shard reward moved from the Rebirth card to a Daily reward card at the top of Index → Achievements, with streak, countdown, Claim, and daily quest progress.
- **Deeper stats:** Stats now tracks credits spent, peak income/sec, shards and chips earned, taps, crit taps, play time, droids bought/built/sold/scrapped, pulls, highest variant, mission wins/losses, and upgrade wins/losses. New counters default safely on older saves and carry through rebirth and super rebirth. The Settings stats panel is grouped into Economy, Tapping & time, Droids & factory, Missions & upgrades, and Rebirth & progress.
- **Preserved:** All v1.0.54–v1.0.59 fixes and features.

## v1.0.59 (2026-12-25)
- **Tappable companion badge:** Tapping the floating companion pill now switches to the Droids tab and opens that companion droid's info card.

## v1.0.58 (2026-12-25)
- **Droids tab card borders:** Updated Droids tab cards in `src/components/game/GameApp.tsx` to use the same 3px colored variant border and crisp dark outline + glow as the Shop belt cards.

## v1.0.57 (2026-12-25)
- **Shop conveyor belt glitch fix:** Removed `transform` from the global `button:not(:disabled)` CSS transition in `src/styles.css`, which was fighting the per-frame `translateY(...)` updates on shop belt buttons and making them jitter/snap back and forth.

## v1.0.56 (2026-12-25)
- **Type safety:** Added the active `minigames`, `eventTaps`, `rebirthAlerts`, and `vouchersMinted` fields, plus `crit` on feedback, to the game types, and fixed save-load daily defaults and optional droid names. `npx tsc --noEmit` now reports 0 errors.
- **Dead code removed:** Deleted unused `lessons.ts`, `wire.ts`, `audio.ts`, `format.ts`, `worth-chart.tsx`, and `ui/modal.tsx`, plus unused components (`StationVideo`, `BuildScene`, `Yard`, `Walkthrough`), unused helpers, and unused imports.
- **Smoother play:** `tapAction` now copies only the fields it changes instead of deep-cloning the whole save. Results match v1.0.55, including auto-tap. Hidden tabs skip the 250 ms re-render until opened, the shop belt skips per-frame React updates while hidden (rotation still continues), droid portraits are cached, and `localStorage` writes are throttled to about once a second with a forced flush on hide/unload.
- **Cleaner look:** Lighter 1px card and station borders with subtle elevation, a steadier HUD with tabular numbers, a clearer active tab, and one top stack for the event, rebirth, and mission success/fail banners so they no longer overlap. The 3-column `BuildArms` stations stay compact.
- **Preserved:** All v1.0.54 and v1.0.55 fixes and features, and save compatibility.

## v1.0.55 (2026-12-24)
- **Compact side-by-side build stations:** Placed all 3 build stations in a single 3-column side-by-side row while keeping the `BuildArms` robotic assembly animation, progress bar, timer, and locked/standby states compact so Storage has much more room on screen.

## v1.0.54 (2026-12-24)
- **Droid tap / rebirth ID fix:** Preserved `serial` across rebirth (`reforge`) and added `repairIds` on rebirth and save load so post-rebirth droids never collide with kept droids.
- **Mission result notices:** Added `SUCCESS` / `FAILED` banners for manual, queued, job, and offline-completed missions, including rewards earned; offline completions now roll and pay out properly.
- **Queue stuck fix:** Added `repairQueues`, `drainMissionQueue`, and `drainBuildQueue` so blocked slots no longer stall queues behind them, stale/sold/fused/scrapped IDs are pruned, and lingering `"job"` duties are cleared on load.
- **Rebirth banner fix:** Prevented shop conveyor `rebirthPing` updates from resetting the hide timer, added a dismiss (`×`) button, a 6-second auto-hide with render fallback, and a 30-second per-droid cooldown.
- **Build station animation:** Added `BuildArms` animated robotic assembly arms (welding, sparks, scan line, standby state, and reduced-motion support).
- **Upgrade pity & Continue spins:** Added persisted `upgradePity` guaranteeing success after 10 consecutive failed spins (carries through rebirth/super rebirth) plus `Spin again`, `Continue spins`, and `Stop` controls on the upgrade wheel.
- **Auto-tap carryover on rebirth:** Preserved active `autoTapUntil` (and `autoTapReady` in `superRebirth` when active) so an in-progress auto-tap keeps running after rebirth.
