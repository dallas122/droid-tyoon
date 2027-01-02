import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { applyOffline, createGame, lineRates, resolveActiveIncident } from "../src/game/sim.ts";

import { completeSideScene, grantNextChronicleFragment, isSideSceneUnlocked } from "../src/game/story.ts";

import {
  INCIDENT_DEFS,
  INCIDENT_MAX_SEC,
  INCIDENT_MIN_SEC,
  expireIncident,
  incidentBuildSpeedMult,
  incidentIncomeMultForBot,
  isBeltPausedByIncident,
  normalizeIncidents,
  spawnIncident,
  tickIncidents,
} from "../src/game/incidents.ts";

describe("v1.8.0 Floor Incidents (Timing, Offline Safety & Mild Penalties)", () => {
  it("spawns every 15–20 minutes of active play, never offline, and includes all 7 types", () => {
    assert.equal(Object.keys(INCIDENT_DEFS).length, 7);
    assert.ok(INCIDENT_DEFS.void_echo);

    const t0 = 1_800_000_000_000;
    let s = createGame(123);
    s.rebirth = 1; // unlocks incidents
    s.bots = [{ id: "d1", name: "KORV-10", type: "vanguard", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null }];
    normalizeIncidents(s, t0);
    assert.ok(s.incidents!.nextAt >= INCIDENT_MIN_SEC && s.incidents!.nextAt <= INCIDENT_MAX_SEC);

    // Offline 2 hours -> NEVER spawns an incident
    const nextBefore = s.incidents!.nextAt;
    s = applyOffline(s, 2 * 3600, t0 + 2 * 3600 * 1000);
    assert.equal(s.incidents!.active ?? null, null);
    assert.equal(s.incidents!.nextAt, nextBefore);

    // Foreground active play up to nextAt -> spawns an incident
    const res = tickIncidents(s, s.incidents!.nextAt, t0 + 2 * 3600 * 1000 + 1000, false);
    assert.equal(res, "spawned");
    assert.ok(s.incidents!.active);
    assert.ok(s.incidents!.nextAt >= INCIDENT_MIN_SEC && s.incidents!.nextAt <= INCIDENT_MAX_SEC);
  });

  it("ignoring an incident applies a short mild slowdown; resolving pays reward and drops fragments", () => {
    const t0 = 1_800_000_000_000;
    const s = createGame(124);
    s.rebirth = 1;
    s.bots = [{ id: "d1", name: "KORV-10", type: "vanguard", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null }];
    normalizeIncidents(s, t0);

    // Belt Jam ignored -> belt pauses 20s
    spawnIncident(s, t0, "belt_jam");
    expireIncident(s, t0 + 30_000);
    assert.equal(isBeltPausedByIncident(s, t0 + 35_000), true);
    assert.equal(isBeltPausedByIncident(s, t0 + 55_000), false);

    // Bot Malfunction ignored -> bot earns half for 2 min
    const baseRate = lineRates(s, t0 + 60_000);
    spawnIncident(s, t0 + 60_000, "bot_malfunction");
    assert.equal(s.bots[0]!.condition, 60);
    expireIncident(s, t0 + 90_000);
    assert.equal(incidentIncomeMultForBot(s, "d1", t0 + 100_000), 0.5);
    assert.ok(Math.abs(lineRates(s, t0 + 100_000) - baseRate * 0.5) < 1e-6);
    assert.equal(incidentIncomeMultForBot(s, "d1", t0 + 220_000), 1);

    // Coolant Leak ignored -> builds 5% slower for 2 min
    spawnIncident(s, t0 + 250_000, "coolant_leak");
    expireIncident(s, t0 + 280_000);
    assert.equal(incidentBuildSpeedMult(s, 0, t0 + 290_000), 0.95);

    // Void Echo resolved -> guaranteed Chronicle fragment + 1 shard
    spawnIncident(s, t0 + 500_000, "void_echo");
    const shardsBefore = s.shards;
    const resolved = resolveActiveIncident(s, t0 + 505_000);
    assert.equal(resolved.state.incidents?.active, null);
    assert.equal(resolved.state.shards, shardsBefore + 1);
    assert.ok(resolved.fragmentId);
    assert.equal(resolved.state.story?.fragments.length, 1);

    // Second fragment unlocks the first side scene
    grantNextChronicleFragment(resolved.state);
    assert.equal(isSideSceneUnlocked(resolved.state, "side_pip_origin"), true);
    const afterSide = completeSideScene(resolved.state, "side_pip_origin");
    assert.equal(afterSide.shards, resolved.state.shards + 2);
  });
});

