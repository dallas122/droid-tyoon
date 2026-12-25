# Changelog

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
