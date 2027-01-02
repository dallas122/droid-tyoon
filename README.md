# Tavren Forge

An offline desktop game. React + TypeScript, packaged with Electron.

## Play it from source
    npm install
    npm start          # builds the game and opens it in a desktop window

## Build an installable app
    npm run dist:win   # Windows: installer + portable .exe in ./release
    npm run dist       # builds for the OS you run it on (macOS .dmg, Linux AppImage)

Windows builds should be made on Windows, macOS builds on a Mac.

## Develop in a browser tab (hot reload)
    npm run dev

Saved games live in the app's local storage on your machine; no server or account is involved.

## Phone app (Capacitor)
The built game in `dist/` is wrapped by Capacitor into native shells.

### Android (works from Windows)
1. Install Android Studio (it bundles the Android SDK and Java).
2. First time only:

       npm install
       npm run build
       npx cap add android
       npm run icons          # optional: app icon + splash screen from ./assets

3. Every time you change the game:

       npm run android:sync
       npm run android:open   # opens Android Studio

4. In Android Studio: **Build > Build APK(s)** for an installable file, or plug in a phone
   (Developer options > USB debugging on) and press Run. `npm run android:run` does the
   build + install on a connected phone in one step.

### iPhone without a Mac (cloud build)
GitHub builds the app on a Mac for you; you install it from Windows.

1. Put this folder in a GitHub repository (public repos get free build minutes; private ones
   get roughly 200 Mac-minutes a month on the free plan).
2. GitHub > **Actions** > **Build iPhone app** > **Run workflow**. When it finishes, download
   the `Tavren-Forge-ipa` artifact from the run page and unzip it to get `Tavren-Forge.ipa`.
3. Install it with Sideloadly (sideloadly.io). On Windows that needs iTunes and iCloud from
   Apple's website (not the Microsoft Store versions), Developer Mode on the iPhone
   (Settings > Privacy & Security), and an Apple ID.
4. On the iPhone: Settings > General > VPN & Device Management > trust your Apple ID.

A free Apple ID's install stops opening after 7 days and allows 3 sideloaded apps at once;
re-run Sideloadly with the same .ipa to refresh it. Back up your game first (yard code).

### iPhone on a Mac
    npm install && npm run build
    npx cap add ios
    npm run ios:sync
    npm run ios:open       # opens Xcode; pick your iPhone and press Run

## Project layout
- `src/game/` — pure TypeScript game simulation and persistence:
  - `sim.ts` (barrel) and `sim/` — modular simulation (`economy`, `shop`, `builds`, `fusion`, `missions`, `prestige`, `progression`, `offline`, `cosmetics`, `variants`, `corruption`, `events`, `expedition`, `arenaEvents`, `bots`, `engine`, `helpers`)
  - `store.ts` (barrel) and `store/` — save hydration, `TF1:` save codes, IndexedDB, native Capacitor storage, rolling backups, and runtime loop
  - `story.ts` & `storyData.ts`, `handForge.ts`, `incidents.ts`, `arena.ts`, `weeklyEvents.ts`, `catalog.ts`, `cosmetics.ts`, `legacyMigration.ts`, `types.ts`, `patchNotes.ts`, `updates.ts`
- `src/components/` — React UI:
  - `game/GameApp.tsx` — thin top-level shell
  - `game/tabs/` — main tabs (`Work`, `Bots`, `Shop`, `Shards`, `Index`)
  - `game/modals/` — `Settings`, `SaveModals`, `CosmeticsModal`, `InfoModals`
  - `game/events/` — `WeeklyEventPanels`, `CorruptionPanels`, `ExpeditionPanel`, `ArenaPanel`
  - `game/StoryUI.tsx`, `HandForgeSheet.tsx`, `IncidentUI.tsx`, `CompanionBadge.tsx`
  - `ui/` — shared UI primitives (`button`, `GamePrimitives`, `WorkScene`) and `formatters`
- `tests/` — Node test suite organized by system (`save`, `migration`, `economy`, `progression`, `corruption`, `expedition`, `arena`, `events`, `story`, `handforge`, `incidents`, `regressions`) plus legacy save fixtures in `tests/fixtures/`.
- `electron/`, `android/`, `ios/` — desktop and mobile native shells.
