import test from "node:test";
import assert from "node:assert/strict";
import { greenHalfWidth, judgeTiming, cpuAimOffset, resolveOutcome, isMake } from "../js/rating.js";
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
