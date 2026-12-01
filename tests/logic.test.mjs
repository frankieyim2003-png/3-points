import test from "node:test";
import assert from "node:assert/strict";
import { greenHalfWidth, judgeTiming, cpuAimOffset, contestCpuOffset, resolveOutcome, isMake } from "../js/rating.js";
import {
  DEFAULT_LOADOUT,
  DUNK_RANGE,
  LOADOUT_MAX,
  applyLoadoutToggle,
  loadLoadout,
  loadoutCanStart,
  normalizeLoadout,
  offenseButtons,
  saveLoadout,
  skillAllowed,
  tryDunk,
  trySkill,
} from "../js/moves.js";

const memoryStore = new Map();
globalThis.localStorage = {
  getItem(key) {
    return memoryStore.has(key) ? memoryStore.get(key) : null;
  },
  setItem(key, value) {
    memoryStore.set(key, String(value));
  },
  removeItem(key) {
    memoryStore.delete(key);
  },
};
import { HOOPS, isThreePoint, basketPoints, contestPoints, duelOver, contestRacks } from "../js/courtgeom.js";
import { buildFlight, sampleFlight } from "../js/shots.js";

test("better shooters get a much wider green window", () => {
  const razor = greenHalfWidth(51);
  const mid = greenHalfWidth(75);
  const wide = greenHalfWidth(98);
  assert.ok(wide > mid);
  assert.ok(mid > razor);
  assert.ok(wide / razor >= 4, `expected 4x, got ${wide / razor}`);
  assert.ok(wide * 2 >= 0.3);
  assert.ok(razor * 2 < 0.1);
});

test("timing grades hug the green window", () => {
  const half = 0.1;
  assert.equal(judgeTiming(0.5, half), "green");
  assert.equal(judgeTiming(0.5 + half, half), "green");
  assert.equal(judgeTiming(0.5 + half + 0.02, half), "near");
  assert.equal(judgeTiming(0.5 + half + 0.06, half), "off");
  assert.equal(judgeTiming(0.02, half), "bad");
});

test("cpu aims land in the green far more often for elites", () => {
  function rate(rating) {
    let greens = 0;
    const n = 800;
    let seed = rating * 1000 + 7;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const half = greenHalfWidth(rating);
    for (let i = 0; i < n; i++) {
      const cursor = Math.min(0.98, Math.max(0.02, 0.5 + cpuAimOffset(rating, rng)));
      if (judgeTiming(cursor, half) === "green") greens += 1;
    }
    return greens / n;
  }
  const elite = rate(98);
  const big = rate(51);
  assert.ok(elite > 0.8, `elite green rate ${elite}`);
  assert.ok(big < 0.28, `low green rate ${big}`);
  assert.ok(elite - big > 0.55, `gap ${elite - big}`);
});

test("contest CPU stars miss and still beat weak shooters", () => {
  function rates(rating) {
    let greens = 0;
    let makes = 0;
    const n = 600;
    let seed = rating * 97 + 3;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const half = greenHalfWidth(rating);
    for (let i = 0; i < n; i++) {
      const money = i % 5 === 4;
      const cursor = Math.min(0.98, Math.max(0.02, 0.5 + contestCpuOffset(rating, money, rng)));
      const grade = judgeTiming(cursor, half);
      if (grade === "green") greens += 1;
      if (isMake(resolveOutcome(grade, cursor - 0.5, 24, rng))) makes += 1;
    }
    return { green: greens / n, make: makes / n };
  }
  const star = rates(98);
  const weak = rates(51);
  assert.ok(star.green < 0.78, `star green ${star.green}`);
  assert.ok(star.green > 0.35, `star green ${star.green}`);
  assert.ok(star.make < 0.84, `star make ${star.make}`);
  assert.ok(star.make > weak.make + 0.2, `star ${star.make} weak ${weak.make}`);
  assert.ok(weak.make < 0.45, `weak make ${weak.make}`);
});

test("dunk only starts inside the restricted range", () => {
  const hoop = { x: 0, z: 5.25, dir: 1 };
  const far = { pos: { x: 0, z: 30 }, gathering: false, frozen: 0, state: "idle", stamina: 80, data: { style: "normal" }, cooldowns: {} };
  const close = { pos: { x: 1, z: 9 }, gathering: false, frozen: 0, state: "idle", stamina: 80, data: { style: "flat", handle: 80 }, cooldowns: {}, facing: 0, handSide: 1 };
  assert.equal(tryDunk(far, hoop, null).reason, "far");
  assert.equal(far.pos.z, 30);
  const dunk = tryDunk(close, hoop, null, () => 0.99);
  assert.equal(dunk.ok, true);
  assert.equal(dunk.info.outcome, "dunk");
  assert.ok(Math.hypot(close.pos.x - hoop.x, close.pos.z - hoop.z) <= DUNK_RANGE);
});

test("a spin actually moves the ball handler", () => {
  const actor = {
    pos: { x: 0, z: 20 },
    facing: 0,
    handSide: 1,
    stamina: 90,
    gathering: false,
    frozen: 0,
    state: "idle",
    stateT: 0,
    data: { handle: 90, defense: 70 },
    cooldowns: { skill: 0 },
    beatSteal: 0,
    boost: 0,
  };
  const before = actor.pos.z;
  const r = trySkill(actor, null, "spin", () => 0.5);
  assert.equal(r.ok, true);
  assert.ok(actor.burstT > 0);
  actor.pos.z += actor.burstZ * actor.burstT;
  assert.ok(actor.pos.z !== before);
});

test("a green release is almost always a make", () => {
  let makes = 0;
  for (let i = 0; i < 200; i++) {
    const outcome = resolveOutcome("green", 0, 24, Math.random);
    if (isMake(outcome)) makes += 1;
  }
  assert.ok(makes >= 190, `makes ${makes}`);
});

test("contest money ball and duel win-by-two", () => {
  assert.equal(contestPoints(0, true), 1);
  assert.equal(contestPoints(4, true), 2);
  assert.equal(contestPoints(4, false), 0);
  assert.equal(duelOver(11, 9), true);
  assert.equal(duelOver(11, 10), false);
  assert.equal(duelOver(10, 8), false);
  assert.equal(duelOver(14, 12), true);
});

test("three-point geometry matches the painted line", () => {
  const south = HOOPS[0];
  const north = HOOPS[1];
  assert.equal(basketPoints({ x: 0, z: south.z + 25 }, south), 3);
  assert.equal(basketPoints({ x: 0, z: south.z + 12 }, south), 2);
  assert.equal(isThreePoint({ x: 23, z: south.z + 2 }, south), true);
  assert.equal(isThreePoint({ x: 10, z: south.z + 8 }, south), false);
  assert.equal(basketPoints({ x: 0, z: north.z - 25 }, north), 3);
  assert.equal(basketPoints({ x: 0, z: north.z - 10 }, north), 2);
  for (const spot of contestRacks(south)) {
    assert.equal(isThreePoint(spot, south), true, spot.name);
    assert.ok(Math.abs(spot.x) < 24.5);
  }
});

test("a skill loadout holds at most four moves and can be smaller", () => {
  assert.deepEqual(
    normalizeLoadout(["pump", "nope", "cross", "spin", "hesi", "step", "pump"]),
    ["pump", "cross", "spin", "hesi"]
  );
  assert.deepEqual(normalizeLoadout([]), []);
  assert.equal(normalizeLoadout("all"), null);
  assert.equal(DEFAULT_LOADOUT.length, LOADOUT_MAX);
  assert.equal(new Set(DEFAULT_LOADOUT).size, LOADOUT_MAX);
  assert.equal(loadoutCanStart([]), true);
  assert.equal(loadoutCanStart(["legs"]), true);
  assert.equal(loadoutCanStart(["pump", "cross", "spin", "hesi", "step"]), false);
  assert.equal(loadoutCanStart(["pump", "pump"]), false);
  const full = ["pump", "cross", "spin", "hesi"];
  const blocked = applyLoadoutToggle(full, "euro");
  assert.equal(blocked.rejected, true);
  assert.deepEqual(blocked.ids, full);
  const removed = applyLoadoutToggle(full, "spin");
  assert.deepEqual(removed.ids, ["pump", "cross", "hesi"]);
  const added = applyLoadoutToggle(removed.ids, "euro");
  assert.equal(added.rejected, false);
  assert.deepEqual(added.ids, ["pump", "cross", "hesi", "euro"]);
});

test("only the saved loadout fires, and dunk stays available", () => {
  localStorage.removeItem("hoop-district-loadout");
  assert.deepEqual(loadLoadout(), DEFAULT_LOADOUT);
  saveLoadout(["step", "euro"]);
  assert.deepEqual(loadLoadout(), ["step", "euro"]);
  assert.equal(skillAllowed("euro"), true);
  assert.equal(skillAllowed("pump"), false);
  assert.equal(skillAllowed("dunk"), false);
  const actor = {
    pos: { x: 0, z: 20 },
    facing: 0,
    handSide: 1,
    stamina: 90,
    gathering: false,
    frozen: 0,
    state: "idle",
    stateT: 0,
    data: { handle: 90, defense: 70 },
    cooldowns: { skill: 0 },
    beatSteal: 0,
    boost: 0,
  };
  const hoop = { x: 0, z: 5.25, dir: 1 };
  assert.equal(offenseButtons(actor, null, { actions: { pump: true } }, hoop), null);
  assert.equal(actor.state, "idle");
  assert.equal(offenseButtons(actor, null, { actions: { step: true } }, hoop).call, "STEP BACK");
  saveLoadout([]);
  assert.deepEqual(loadLoadout(), []);
  const dunker = {
    pos: { x: 1, z: 9 },
    gathering: false,
    frozen: 0,
    state: "idle",
    stamina: 80,
    data: { style: "flat", handle: 80 },
    cooldowns: {},
    facing: 0,
    handSide: 1,
  };
  assert.equal(offenseButtons(dunker, null, { actions: { dunk: true } }, hoop).call, "TAKE OFF");
  assert.equal(offenseButtons(dunker, null, { actions: { cross: true } }, hoop), null);
});

test("shot flights reach the rim on a swish", () => {
  const hoop = HOOPS[0];
  const flight = buildFlight({ x: 0, y: 6.2, z: 30 }, hoop, "swish", "high-arc", 1);
  assert.ok(flight.keys.length >= 4);
  assert.ok(flight.duration > 0.4);
  const atRim = sampleFlight(flight, flight.rimT);
  assert.ok(Math.abs(atRim.x - hoop.x) < 0.2);
  assert.ok(Math.abs(atRim.z - hoop.z) < 0.2);
  assert.ok(Math.abs(atRim.y - 10) < 0.4);
});
