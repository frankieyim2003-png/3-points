/** Shot-meter math. A higher shooting rating widens the perfect-release window. */

import { clamp } from "./math.js";

/** Half-width of the green zone on a 0..1 bar. Centered on 0.5. */
export function greenHalfWidth(rating) {
  const t = clamp((rating - 50) / 48, 0, 1);
  return 0.032 + t * 0.156;
}

export function windowLabel(half) {
  const full = half * 2;
  if (full >= 0.3) return "WIDE GREEN";
  if (full >= 0.2) return "OPEN GREEN";
  if (full >= 0.12) return "TIGHT GREEN";
  return "RAZOR GREEN";
}

export function judgeTiming(cursor, half) {
  const dist = Math.abs(cursor - 0.5);
  if (dist <= half) return "green";
  if (dist <= half + 0.04) return "near";
  if (dist <= half + 0.09) return "off";
  return "bad";
}

/** Where a CPU aims on the same bar during live play. Better shooters sit closer to 0.5. */
export function cpuAimOffset(rating, rng = Math.random) {
  const t = clamp((rating - 50) / 48, 0, 1);
  const spread = 0.36 - t * 0.318;
  const n = (rng() + rng() + rng() - 1.5) / 1.5;
  return n * spread;
}

/**
 * 3-point contest CPU aim. Stars are clearly better than weak shooters,
 * but even a 98 misses racks. A green is still almost a make, so the miss
 * has to come from the release, not from rigged makes.
 */
export function contestCpuOffset(rating, money = false, rng = Math.random) {
  const t = clamp((rating - 50) / 48, 0, 1);
  const spread = (0.7 - t * 0.18) * (money ? 1.14 : 1);
  const n = (rng() + rng() + rng() - 1.5) / 1.5;
  const rushP = (0.46 - t * 0.2) * (money ? 1.2 : 1);
  const rush = rng() < rushP ? (rng() < 0.5 ? -1 : 1) * (0.18 + rng() * 0.2) : 0;
  return n * spread + rush;
}

/**
 * timing < 0 is early (short). timing > 0 is late (long).
 * dist is feet from the rim. Layups are kinder; the green window itself does not shrink with distance.
 */
export function resolveOutcome(grade, timing, dist, rng = Math.random) {
  const roll = rng();
  const layup = dist < 7.5;
  const deep = dist > 22;

  if (grade === "green") {
    if (roll < 0.9) return "swish";
    if (roll < 0.98) return "rim-in";
    return "bank";
  }

  if (grade === "near") {
    const makeCut = layup ? 0.84 : deep ? 0.5 : 0.62;
    if (roll < makeCut * 0.12) return "swish";
    if (roll < makeCut * 0.72) return "rim-in";
    if (roll < makeCut) return "bank";
    return "rim-out";
  }

  if (grade === "off") {
    const makeCut = layup ? 0.42 : 0.16;
    if (roll < makeCut * 0.65) return "rim-in";
    if (roll < makeCut) return "bank";
    if (roll < makeCut + 0.4) return "rim-out";
    if (timing < -0.02) return Math.abs(timing) > 0.12 ? "air-short" : "short";
    if (timing > 0.02) return Math.abs(timing) > 0.12 ? "air-long" : "long";
    return "rim-out";
  }

  if (layup && roll < 0.2) return "rim-in";
  if (roll < 0.05) return "rim-out";
  if (timing < -0.015) return Math.abs(timing) > 0.16 ? "air-short" : "short";
  if (timing > 0.015) return Math.abs(timing) > 0.16 ? "air-long" : "long";
  return roll < 0.5 ? "air-side" : "air-short";
}

export function isMake(outcome) {
  return outcome === "swish" || outcome === "rim-in" || outcome === "bank" || outcome === "dunk";
}

export function outcomeLabel(outcome, grade, money = false) {
  if (outcome === "blocked") return "BLOCKED";
  if (outcome === "dunk") return "SLAM";
  if (grade === "green" && isMake(outcome)) return money ? "MONEY GREEN" : "GREEN";
  if (outcome === "swish") return money ? "MONEY" : "SWISH";
  if (outcome === "bank") return "BANK";
  if (outcome === "rim-in") return "RATTLES IN";
  if (outcome === "rim-out") return "IN AND OUT";
  if (outcome === "short" || outcome === "air-short") return "SHORT";
  if (outcome === "long" || outcome === "air-long") return "LONG";
  if (outcome === "air-side") return "AIRBALL";
  return "MISS";
}

export function createMeter() {
  return {
    active: false,
    show: false,
    cursor: 0,
    dir: 1,
    age: 0,
    half: 0.08,
    speed: 1,
    shooter: null,
    cpuTarget: null,
    grade: null,
    name: "",
    rating: 0,
  };
}

export function startMeter(meter, shooter, half, speed = 1, cpuTarget = null) {
  meter.active = true;
  meter.show = true;
  meter.cursor = 0;
  meter.dir = 1;
  meter.age = 0;
  meter.half = half;
  meter.speed = speed;
  meter.shooter = shooter;
  meter.cpuTarget = cpuTarget;
  meter.grade = null;
  meter.name = shooter?.data?.name || shooter?.name || "";
  meter.rating = shooter?.data?.shoot || shooter?.shoot || 0;
}

export function cancelMeter(meter) {
  meter.active = false;
  meter.cpuTarget = null;
  meter.shooter = null;
}

export function hideMeter(meter) {
  meter.active = false;
  meter.show = false;
  meter.shooter = null;
  meter.grade = null;
}

/** Returns 'cpu-release' when an AI shooter lands on its chosen spot. */
export function tickMeter(meter, dt) {
  if (!meter.active) return null;
  const sweep = 1.08 / (meter.speed || 1);
  const prev = meter.cursor;
  let next = prev + meter.dir * (dt / sweep);
  let crossed = false;
  if (meter.cpuTarget != null && meter.age + dt > 0.12) {
    if ((prev - meter.cpuTarget) * (next - meter.cpuTarget) <= 0) crossed = true;
  }
  let guard = 0;
  while ((next > 1 || next < 0) && guard < 4) {
    if (next > 1) {
      next = 2 - next;
      meter.dir = -1;
    } else {
      next = -next;
      meter.dir = 1;
    }
    guard += 1;
  }
  meter.cursor = clamp(next, 0, 1);
  meter.age += dt;
  return crossed ? "cpu-release" : null;
}
