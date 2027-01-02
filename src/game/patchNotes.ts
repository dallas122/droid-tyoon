export type PatchNote = {
  version: string;
  date: string;
  highlights: string[];
};

export const CURRENT_VERSION = "1.9.0";

export const PATCH_NOTES: PatchNote[] = [
  {
    version: "1.9.0",
    date: "2027-01-02",
    highlights: [
      "Internal Code Cleanup: Reorganized the game simulation, save layer, UI components, and test suite into smaller focused modules. Zero gameplay, balance, or visual changes.",
    ],
  },
  {
    version: "1.8.0",
    date: "2027-01-01",
    highlights: [
      "The Tavren Chronicle (Chapters 0–11): Meet Foreman Hesta Vann, Pip-3, Director Cassia Veyl, and the Hollow across 12 progress-unlocked chapters plus Chronicle fragments, 3 bonus side scenes, and the Chapter 11 Chronicle theme.",
      "Apprentice Identity: Pick your Apprentice name and original preset portrait at the start of Chapter 0—dialogue uses your name, and you can edit both anytime in Settings.",
      "Hand-Forging at Build Start: Starting a build from Storage offers Auto or Hand-Forge (1 charge per 30 min, max 3, expandable to 5 with Charge Cells). Score Fine (+5% income) or Masterwork (+10% income) with boosted Shiny odds, locked in at build start. Queued and offline builds stay Auto.",
      "Floor Incidents: Every 15–20 minutes of active play (never offline), fix live factory incidents—including Belt Jam, Bot Malfunction, Power Surge, Rogue Unit, Station Fire, Coolant Leak, and Void Echo—for credits, buffs, shards, and Chronicle fragments. Ignoring one causes only a short mild slowdown.",
      "Story Onboarding & UI Polish: Slim story tutorial bar replaces the old 13-step tour (moved into Help in Settings), first-time tips auto-skip for veteran systems, player-facing launch text, a 3-notice stack that never overlaps Build/Fuse tabs, and a centered 1100px desktop layout.",
    ],
  },
  {
    version: "1.7.4",
    date: "2027-01-01",
    highlights: [
      "Shard Shop: crit chance and crit multiplier upgrades can no longer be bought without enough shards, so shards never go negative.",
      "Saves: web saves that only existed in the old pre-rebrand browser storage now migrate on boot, and negative currencies in a loaded save are reset to 0.",
      "Auto-tap: finishing the last daily quest with auto-tap now pays the all-3 quest bonus Prism and keeps lifetime credits, Prism totals, and achievements in sync.",
      "Rebirth keeps a station slot you bought with shards. Rebirth and Core Reforging keep capsule pity, and each Core Reforging rolls new rebirth requirements and shop offers.",
      "Offline: earned credits count toward lifetime credits and achievements, short boosts like the 2x build event and Tap Overdrive only apply while they last and tick down, and queued builds use the time left.",
      "Expeditions: bots away on an expedition can no longer be recalled, awakened, or given the Mutation upgrade.",
      "Desktop app: closing the window saves once without errors, and reloading no longer stacks save timers.",
      "Polish: Storage names are readable at 360px wide, the Rebirth shop toast no longer covers the weekly event Track button, and lint warnings are cleaned up.",
    ],
  },
  {
    version: "1.7.3",
    date: "2027-01-01",
    highlights: [
      "Vanguard Bots Visible Again: The Bots tab now shows all Vanguard bots, including those imported from older saves. Bots that were hidden were never removed from your save.",
      "Role-Specific Jobs: Vanguard and Navigator bots once again get their own job types and rewards, and Vanguard missions no longer show the Builder mission background.",
    ],
  },
  {
    version: "1.7.1",
    date: "2026-12-31",
    highlights: [
      "Easier Save Import: TF1: codes and older save codes now import even when pasting adds quotes, invisible characters, or other stray characters. Lowercase prefixes, URL-safe codes, and codes without trailing padding are accepted.",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-12-31",
    highlights: [
      "Welcome to Tavren Forge: Full rebrand to Tavren Forge with original bot names across the entire catalog, fusions, and Iconics.",
      "New Roles & Terminology: Units are now bots across Vanguard, Navigator, and Builder roles. Core Reforging replaces the legacy upper reset label, and Drift Belt is the first expedition route.",
      "Seamless Save & Storage Migration: Existing saves, Index progress, Corruption Index claims, recipes, companions, missions, expeditions, Arena squads, settings, and legacy save codes all migrate automatically on load.",
      "Fresh Visuals: Replaced legacy portrait and banner art with original Tavren Forge artwork.",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-12-31",
    highlights: [
      "2nd Companion Slot (250 shards): One-time purchase that lets 2 companions be active at once. Both bonuses apply and stack. Pick the second companion from a bot's card; it shows under the first companion avatar. Kept across Rebirth and Core Reforging.",
      "Fusion Insurance (40 shards each): A consumable charge. With insurance on in Fuse, the 3 input bots are returned and you still get the fused bot. Normal fusion requirements and credit cost still apply. The owned count is shown in the Shard Shop and Fuse.",
      "Rebirth Bot Skip (60 shards): Waives exactly 1 required bot for your next rebirth. It auto-covers the first missing bot, or you can choose which one. Limit 1 per rebirth, used up when you rebirth, and it never covers credits.",
      "Mutation Upgrade (150 shards): Makes a chosen owned bot Shiny (×2 base income). Works on Prism, Corrupted and Relic bots, but not Iconics, Inactive Prisms, or bots that are already Shiny.",
    ],
  },
  {
    version: "1.5.5",
    date: "2026-12-31",
    highlights: [
      "Core Reforging Opens at Rebirth 9: Core Reforging now requires rebirth 9 instead of rebirth 5. Saves between rebirth 5 and 8 keep all progress and can Core Reforging once they reach rebirth 9.",
      "Core Reforging Shards: Core Reforging pays 30 shards at rebirth 9, plus 3 for each extra rebirth, up to 60. The Core Reforging count still does not multiply the shard payout, and the +15 Prisms are unchanged.",
    ],
  },
  {
    version: "1.5.4",
    date: "2026-12-31",
    highlights: [
      "Inactive Prism Price: Inactive Prism belt offers now cost 1.25× the Obsidian price of the same bot, so they always cost more than Obsidian instead of being a cheap shortcut.",
      "Gentler Prism Growth: Nova Prism income drops from 1,850× to 1,125× and Radiant Prism from 4,500× to 1,690×, so Prism tiers climb about 1.5× per tier. Solar (750×) and Corrupted (6,500×) are unchanged.",
      "Core Reforging Shards: Core Reforging now pays 9 shards at rebirth 5, plus 3 for each extra rebirth, up to 30. The Core Reforging count no longer multiplies the shard payout. The +15 Prisms are unchanged.",
      "Sub-Tab Swipes: Swipes no longer change the bottom-nav pages. On Work (Build/Fuse), Shop (Shop/Pull), and Index (Index/Corruption/Goals), a swipe that starts in the middle 40% of the screen and ends within 10% of the left or right edge switches sub-tabs. Swipes do nothing on other pages or while a dialog is open.",
    ],
  },
  {
    version: "1.5.3",
    date: "2026-12-29",
    highlights: [
      "Sunday–Tuesday Events: Weekly events now run only from Sunday 00:00 to Tuesday 23:59 in your device's local time. Wednesday–Saturday the game plays normally, with no event modifiers, Corrupted drops, Corruption Pull, new expeditions, Arena fights, or event points.",
      "Same Rotation: Corruption → Expedition → Arena still advances once per week. This week's Corruption event runs Sunday Dec 27 – Tuesday Dec 29, followed by Expedition (Jan 3–5) and Arena (Jan 10–12).",
      "Next Event Banner: Outside the window, a compact banner shows the next event and a countdown to Sunday. Variant Boost surges are unchanged and still appear all week.",
      "Window-End Claims: When an Expedition or Arena window ends on Tuesday night, earned but unclaimed track tiers move to the last-chance claim, and the track resets for the next window. Arena attempts and the ladder reset per window.",
      "Still Works Midweek: Corruption Index tiers stay claimable any day, Corrupted and expedition bots and Relic traits keep earning, and an expedition already running can finish and be claimed.",
      "Offline & Saves: Offline time is split at window starts and ends, so event bonuses count only for time inside a window. Existing saves keep their claims.",
    ],
  },
  {
    version: "1.5.2",
    date: "2026-12-29",
    highlights: [
      "Reroll Prism: Already-awakened, non-Iconic Prism bots (Solar, Nova, Radiant) can be rerolled from the bot info card. Odds stay Solar 60% / Nova 30% / Radiant 10%, and a reroll can land on the same tier.",
      "Escalating reroll cost: Each bot tracks its own rerolls. The first reroll costs 7 Prisms, then 9, 11, 13 and so on (+2 each time). The initial awakening still costs 5 Prisms.",
    ],
  },
  {
    version: "1.5.1",
    date: "2026-12-29",
    highlights: [
      "Corruption Index Completion Tiers: Corruption rewards now come from Corruption Index progress instead of event points. Tier 1 at 25% (26/102) pays 10 shards, Tier 2 at 50% (51/102) pays 2 Prisms, Tier 3 at 75% (77/102) pays 20 shards + 2 Prisms, and Tier 4 at 100% (102/102) unlocks the Corruption Void theme (or +15 shards & +3 Prisms if already owned).",
      "Claimable Any Week, Never Reset: The completion tiers appear in the Corruption Index tab every week and in the event view during Corruption weeks. Each tier is claimable once and does not reset at Monday 00:00 UTC rollover. Existing Corruption Index milestones (5/10/25/50/all) are unchanged.",
      "No Corruption Event Points: During Corruption weeks, builds, missions, fusions, pulls, Corruption Pulls, upgrades, and taps no longer add event points. Expedition and Arena keep their points tracks.",
      "Migration: Old Corruption-week Tier 1–3 claims map to the matching Index tiers so they cannot be claimed twice. Old tiers earned but not claimed mid-week stay claimable via a Previous Corruption Track button, and unclaimed tiers from a Corruption week that already ended still arrive through the last-chance claim.",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-12-29",
    highlights: [
      "Arena Weekly Event (3rd event in the Corruption → Expedition → Arena rotation): Field 1–3 Vanguard bots in turn-based combat against a 5-boss ladder.",
      "Qualifying Vanguard Bots & No Floor Lock: All floor Battle bots (standard, Iconic, Corrupted, Prism, Shiny, Relic, pull-only, and expedition-only) qualify without locking off the floor. Stats scale from rarity, variant, traits, and factory upgrades.",
      "Tactical Actions & 5 Escalating Bosses: Choose Attack (1.0× ATK, 10% crit), Guard (-50% dmg & +12% HP), or Special (1.75× ATK + Boss Stagger, 3-turn CD) against SCRAP-WARDEN MK-I through APEX-TITAN OMEGA for up to +92 shards, +7 Prisms, and +130 event pts.",
      "Attempts & Weekly Reset: 5 attempts per Arena week regenerating 1 every 2 hours (online & offline); boss ladder and rewards reset each Arena week while lifetime wins persist.",
      "Exclusive Colosseum Gold Theme: Unlock the non-pullable Colosseum Gold theme at Tier 4 (130 pts) during Arena week.",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-28",
    highlights: [
      "Expedition Weekly Event (2nd event in the 3-week Corruption → Expedition → Arena rotation): Send idle floor bots on 3 timed routes — Drift Belt Survey (20m, 1 bot), Sunken Relay Vault (45m, 2 bots), and Deep Void Trench (90m, 3 bots). Assigned bots are locked from floor income, missions, selling, upgrading, fusing, and companion slots until you claim their return.",
      "Relic-Touched Mutation & 5 Expedition-Only Bots: Returning squads can gain the permanent Relic-Touched mutation (+35% base income, distinct from Shiny and Corrupted) and uncover 5 original expedition-only bots (ATLAS-7, ROVER-M7, SCOUT-V9, DRIFT-ARC, HORIZON-X).",
      "Signal Boost Minigame: Tap the oscillating sweet-spot calibration bar during an active expedition to shave 10% of the route's base duration (5% on partial tap), capped at 3 boosts per expedition with a 60-second cooldown.",
      "Offline & Rollover Safe: Expedition timers progress offline including across Monday 00:00 UTC week boundaries, and any expedition still running at rollover can finish and be claimed afterward.",
      "Exclusive Frontier Chart Theme: Completing Tier 4 (130 pts) of the Expedition Event Track unlocks the non-pullable Frontier Chart theme.",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-12-28",
    highlights: [
      "New 3-Event Weekly Rotation: Replaced the 6 starter events with three major weekly events rotating every Monday 00:00 UTC — Corruption (live now), Expedition (coming in v1.4.0), and Arena (coming in v1.5.0). Any v1.2.0 event cosmetics you already unlocked (Chrono Circuit frame, Aurora Foundry theme) stay in your Wardrobe.",
      "Corruption Event & 9th Variant (Corrupted): While Corruption week is active, Corrupted bots (dark void/glitch styling, 6,500× variant income, +10% Void Surge floor credits) can appear on the Shop belt (8%), in Capsule pulls (8%), and on completed builds (5%).",
      "Corruption Pull & 6 Event-Only Bots: Added the Corruption Pull in the Pull tab (15 shards for 1×, 65 shards for 5×, active only during Corruption week) with a 35% chance to drop one of 6 original pull-only Corrupted bots (VEX-NULL, GLITCH-MK4, HEX-SHARD, RIFT-WALKER, VOID-WEAVER, OBELISK-9) and 65% for a Corrupted catalog bot.",
      "Separate Corruption Index: Added a dedicated Corruption sub-tab in Index tracking every Corrupted bot you discover, with one-time shard rewards per bot (2–12 shards by rarity) and milestone payouts at 5 / 10 / 25 / 50 / All Corrupted bots. Corrupted bots and Index progress persist permanently after the week ends.",
      "Exclusive Corruption Void Theme: Completing Tier 4 (130 pts) of the Corruption Event Track unlocks the non-pullable Corruption Void theme.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-28",
    highlights: [
      "Weekly Events & Event Track: one deterministic event rotates every week on Monday 00:00 UTC (works offline and every save agrees) — Prism Harvest (2× mission Prisms), Crystal Conveyor (+20% featured belt variant & +10% credits), Turbo Assembly (1.5× build/fusion speed), Alloy Anomaly (5× Mutated chance & +15% credits), Shard Salvage (+1 shard per capsule pull), and Mission Rush (1.35× mission speed & +25% mission pay). Earn Event Points across 4 tiers for shards, Prisms, and two event-exclusive cosmetics (Chrono Circuit frame & Aurora Foundry theme), with a last-chance claim prompt after rollover.",
      "7-Day Login Calendar & Daily Quest Pool: daily rewards now follow a 7-day calendar (3 shards up to 12 shards + 3 Prisms on Day 7) that advances once per day and resets after a missed day. Daily quests now draw from a 10-quest pool with credit rewards scaled to your income/sec (45s Easy, 120s Medium) plus an All-3 bonus (+6 shards & +1 Prism).",
      "Weekly Goals & Next Goals panel: 3 rotating weekly goals pay 20–25 shards or 4–5 Prisms each week, and a new Next Goals card brings together your next Rebirth/Core Reforging, closest 8/8 Index set, next Achievement, Daily Quests, and Weekly Event tier.",
      "Shard Shop Offline Upgrades & Fuller Welcome-Back Summary: buy +1h Offline Cap (50 shards, up to 24h) and Offline Efficiency steps (25% → 35% → 50% for 60 / 120 shards), kept across Rebirth and Core Reforging. The welcome-back modal now shows time away, credits earned, bots built, missions finished with results, surges missed, and active weekly event time (split accurately across week boundaries).",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-28",
    highlights: [
      "Save safety & unified hydration: boot, import, and backup restore now all pass through one shared hydrateSave() repair path so every loaded save gets full defaults and repairs.",
      "Copyable TF1: save codes & safe import: Export Save now offers one-tap Copy Save Code (plus JSON file download fallback). Import Save accepts both TF1: codes and JSON files, validates before loading, shows a progress summary (credits, bots, rebirths, Core Reforgings, save time), and backs up your current game before replacing.",
      "Rolling backups & Save Recovery: automatic backups now save to 3 rotating slots (every 5 minutes) plus 1 daily snapshot in IndexedDB (and .bak on desktop), restorable from Settings. If a stored save is ever unreadable, it is never overwritten — a Save Recovery screen lets you restore a backup, import a save, or start fresh after confirmation.",
      "Reset fixes & Save Status: Rebirth and Core Reforging now preserve your daily quest progress and offline cap, buyShardPack(\"offline\") refuses when shards are short, Settings displays live Save Status and last saved/backup times, and an in-repo regression test suite (npm test) now guards core systems.",
    ],
  },
  {
    version: "1.0.77",
    date: "2026-12-28",
    highlights: [
      "The floating Variant Boost Surge notice at the top of the screen now has a close (×) button, so you can dismiss it while a surge is running.",
      "Dismissing the notice only hides the floating popup. The surge itself keeps running, and the surge banner above the Shop stays visible with its countdown.",
      "When the surge ends and a new one starts, or when you buy a different surge in the Shard Shop, the popup shows up again automatically. Extending the same surge keeps it dismissed.",
    ],
  },
  {
    version: "1.0.76",
    date: "2026-12-28",
    highlights: [
      "Fixed the Shop belt jumping and spreading out when cosmetics changed. Equipping Riveted Alloy, Neon Edge, or Gilded Crest card frames switched the belt cards from absolute to relative positioning, so each card dropped into normal flow: cards shrank to their text width and sat about 72px apart instead of 6px.",
      "Belt cards now stay absolutely positioned on every card frame, so they keep their full width and tight 6px spacing.",
      "Belt Skins no longer change the belt layout. Hazard Rails, Holo-Track, and Prism Rail used to inset belt cards by 16px per side and used 2-3px belt borders. Every skin now keeps the classic 4px card inset and 1px belt border, and the side rails are slim 6px overlays drawn over the card edges.",
      "Belt Skins and Bot Card Frames stay bold and clearly visible, and saves are unchanged.",
    ],
  },
  {
    version: "1.0.75",
    date: "2026-12-27",
    highlights: [
      "Iconic bot missions now pay credits based on the Iconic's floor income. Mission payouts read each Iconic's catalog output (2), so an Iconic mission always paid about 120 credits (Easy) no matter how strong the floor was.",
      "Iconic mission credit rewards now scale with the Iconic's 15% floor base income, doubling when the Iconic is mutated, and still get the usual tier, Battle companion, and ORRIN-STAR mission multipliers. The mission preview on the bot card, queued missions, and the payout on completion all use the same amount.",
      "Non-Iconic bot mission rewards are unchanged.",
    ],
  },
  {
    version: "1.0.74",
    date: "2026-12-27",
    highlights: [
      "Belt Skins are now bold and unmistakable across the whole Shop conveyor. Hazard Rails adds thick amber-and-black caution chevrons along the top, bottom, and both side edges over a dark riveted steel tread. Holo-Track adds a luminous cyan holographic grid, glowing neon energy rails on every edge, and a soft scanline look. Prism Rail adds iridescent cyan, violet, magenta, and gold rails, a dark-violet faceted crystal surface, and a multi-color prismatic aura, with a slow shimmer along the rails.",
      "Bot Card Frames now show on every bot card on the Bots floor, in Storage, on the Shop belt, and on occupied Build stations. Riveted Alloy adds a heavy brushed-steel double border with four metallic corner rivets, Neon Edge adds a glowing electric-cyan border with corner brackets and an outer neon glow, and Gilded Crest adds a radiant gold border with champagne-gold corner crests and a warm golden aura.",
      "Variant borders, Mutated, Inactive Prism, Prism sub-variant, and Rebirth highlights stay visible underneath the new frames.",
    ],
  },
  {
    version: "1.0.73",
    date: "2026-12-27",
    highlights: [
      "Companion bot moved to a small collapsible avatar button in the top-right corner, just below the header, so it no longer covers the shop belt or bottom cards. Tap the avatar to expand its name and active bonus, tap Info to open its bot card, and tap the avatar again or anywhere outside to collapse it.",
      "Tap Effects now visibly change the TAP button: Plasma Ring adds an electric cyan gradient and pulsing neon halo, Overclock Gold a molten gold gradient and golden halo, and Nova Burst a violet, cyan, and magenta prismatic gradient with a multi-color halo.",
      "Every tap now spawns a short burst at the touch point, styled to the equipped Tap Effect: a soft brass ripple, an electric cyan plasma ring, a golden shockwave, or a multi-ring prismatic burst.",
    ],
  },
  {
    version: "1.0.72",
    date: "2026-12-27",
    highlights: [
      "Selectable Themes & Cosmetics Wardrobe: switch between 3 starter themes (Workshop, Midnight Forge, Amber Foundry) plus unlockable rare themes, Shop belt skins, bot card frames, and TAP button styles from Settings, Pull, or the Shard Shop.",
      "Shard Cosmetic Pull (30 Shards): pull in the Pull tab for 14 unlockable themes & cosmetics (Rare 60% · Epic 28% · Legendary 12%) with duplicate protection so every pull unlocks a brand-new item, plus one-click Equip Now.",
      "All unlocked themes and cosmetics persist permanently across Rebirth and Core Reforging.",
    ],
  },
  {
    version: "1.0.71",
    date: "2026-12-27",
    highlights: [
      "Variant Boost Events now last 2 minutes instead of 10 minutes, for both automatic 30–60 minute surges and Shard Shop purchases. Buying the same active surge extends it by +2 minutes.",
    ],
  },
  {
    version: "1.0.70",
    date: "2026-12-27",
    highlights: [
      "Removed Belt Pull from the Pull tab and added scheduled Variant Boost Events every 30 to 60 minutes — each surge boosts one individual non-default variant (Quartz, Gold, Sapphire, Diamond, Rainbow, Obsidian, or Prism) for 10 minutes on the Shop belt (and 5× Inactive Prism rate on belt & Capsule pulls).",
      "Variant Boost Events are now purchasable in the Shard Shop for any non-default variant (15–75 Shards for a 10-minute surge, or +10m to extend the active surge).",
      "Prism is now the 8th highest variant in the Index Collection Book (8/8 ★ sets) — unlocking any Prism sub-variant (Solar, Nova, or Radiant) counts toward the 8th Prism slot, and Capsule pulls now also have a chance to drop Inactive Prism bots.",
    ],
  },
  {
    version: "1.0.69",
    date: "Dec 27, 2026",
    highlights: [
      "New Prisms currency: shown in the top bar and Stats, earned from Missions (Easy 20% for 1, Medium 45% for 1–2, Hard 100% for 2–3), Rebirth (+3), Core Reforging (+15), and the Shard Shop (5 Prisms for 40 Shards). Persists across Rebirth and Core Reforging.",
      "Inactive Prism bots on the Shop belt: 4% of post-tutorial belt offers spawn as frosted Inactive Prism bots earning a set 500/s base income until awakened.",
      "Prism Awakening in Bot Info Card: spend 5 Prisms inside any Inactive Prism bot's info card to randomly roll Solar Prism (60%), Nova Prism (30%), or Radiant Prism (10%).",
    ],
  },
  {
    version: "1.0.68",
    date: "Dec 27, 2026",
    highlights: [
      "Mutated / Shiny build chance raised to 0.05% (1 in 2,000) on station and fusion build completions.",
      "Iconic bot income is now purely 15% of combined non-Iconic floor base income (removed the 50,000/s flat floor).",
      "Added unlockable Prism variants in the Shard Shop: start inactive and unlock in order — Solar Prism (5M credits, ×750), Nova Prism (50M credits, ×1,850), and Radiant Prism (500M credits, ×4,500) — enabling them on the belt, in Belt Pull, chip upgrades, fusion, and Index.",
    ],
  },
  {
    version: "1.0.67",
    date: "Dec 27, 2026",
    highlights: [
      "Index Collection Book bonuses: every bot with all 7/7 variants collected grants +1% credits and +0.5% build speed.",
      "Shiny Mutated bots: 0.0005% chance on build completion to create a rare prismatic Mutated variant that earns 2× base income.",
      "Late-game Iconic scaling: each Iconic now earns 15% of your combined non-Iconic floor income (50,000/s minimum floor).",
      "Full 10-Iconic rework: every Iconic now grants an Always-On Passive just for owning it on the floor, plus a stronger Companion Overdrive when equipped.",
    ],
  },
  {
    version: "1.0.66",
    date: "Dec 27, 2026",
    highlights: [
      "Prestige multipliers: Rebirth now scales ×1.20^rebirth, Core Reforging scales ×1.5^superRebirth, and Money boost gives +9% income per level.",
      "Floor Synergies: Balanced Squad (+15% to +25% income), Rarity Diversity (+5%/+10%/+20% mission speed), and Variant Set (+10% build speed).",
      "Rebalanced shop belt prices so each rarity pays itself back cleanly (Common ~5m, Uncommon 12–15m, Rare 30–40m, Epic 1.5–2h, Legendary 4–5h).",
      "Added sort & filter controls (Idle, Rebirth, Role, and sort chips) to Bots and Storage.",
      "Added this in-game Patch Notes page and one-time What's New summary on updates.",
    ],
  },
  {
    version: "1.0.65",
    date: "Dec 27, 2026",
    highlights: [
      "Limited Iconic bots to one copy of each Iconic owned at a time across floor, storage, and builds.",
      "Lowered rebirth-needed bot belt spawn chance to a flat 1%.",
      "Fixed the daily 'Finish 2 missions' quest not flagging on completion.",
      "Steepened normal Rebirth credit gates past Rebirth 3 (×5 per loop).",
      "Added the Tap Overdrive bar: 100 manual taps trigger 15s of 2× build speed and 2× tap power.",
    ],
  },
  {
    version: "1.0.64",
    date: "Dec 26, 2026",
    highlights: [
      "Iconic bots now earn a fixed 50,000 credits/s base and missions pay higher rewards.",
      "Slowed bot build timers further and lowered Finish All Builds to 200 shards.",
      "Added shard purchase confirmation, bigger multi-buy Tap Level button, per-bot upgrade pity, and next-goal Achievement cards.",
      "Updated the walkthrough tutorial and fixed daily quest tracking.",
    ],
  },
  {
    version: "1.0.63",
    date: "Dec 25, 2026",
    highlights: [
      "Fixed purchasing rebirth/bottom-of-belt bots duplicating them.",
      "Slowed build timers so tapping feels more impactful and fixed Storage rebirth card borders.",
      "Verified all live events provide beneficial bonuses.",
    ],
  },
  {
    version: "1.0.62",
    date: "Dec 25, 2026",
    highlights: [
      "Made progression longer and more grindy across economy and timers.",
      "Set Iconic Pull cost to 180 shards.",
    ],
  },
  {
    version: "1.0.61",
    date: "Dec 25, 2026",
    highlights: [
      "Fixed stuck queued missions and premature finished notifications.",
      "Prevented rebirth-shop banner replays on reopen and rotated the shop while away.",
      "Replaced mission emojis with in-game bot animations and rebalanced economy curves.",
    ],
  },
];
