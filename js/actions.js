/** Shared offense and defense actions for 1v1 and the team match. */

import { clamp, dist2 } from "./math.js";
import { distToHoop } from "./courtgeom.js";
import {
  cpuAimOffset,
  greenHalfWidth,
  isMake,
  judgeTiming,
  resolveOutcome,
  startMeter,
} from "./rating.js";
import { buildFlight } from "./shots.js";
import { releasePoint } from "./actors.js";

const LOCO = new Set(["idle", "dribble", "run"]);
const BUSY_MOVE = new Set(["gather", "shoot", "fake", "cross", "spin", "hesi", "step", "behind", "euro", "legs", "dunk"]);

export function tickBody(actor, dt) {
  const cd = actor.cooldowns;
  for (const key of Object.keys(cd)) cd[key] = Math.max(0, (cd[key] || 0) - dt);
  actor.frozen = Math.max(0, actor.frozen - dt);
  actor.stumble = Math.max(0, actor.stumble - dt);
  actor.boost = Math.max(0, actor.boost - dt);
  actor.beatSteal = Math.max(0, (actor.beatSteal || 0) - dt);
  actor.beatBlock = Math.max(0, (actor.beatBlock || 0) - dt);
  if (actor.burstT > 0) {
    actor.burstT = Math.max(0, actor.burstT - dt);
    actor.pos.x += (actor.burstX || 0) * dt;
    actor.pos.z += (actor.burstZ || 0) * dt;
  }
  actor.stateT += dt;
  const busy = !LOCO.has(actor.state);
  const regen = busy ? 1.5 : actor.moving ? 0 : 14;
  actor.stamina = clamp(actor.stamina + regen * dt, 0, 100);
  const hold = { shoot: 0.48, fake: 0.42, cross: 0.34, spin: 0.48, hesi: 0.4, step: 0.38, behind: 0.36, euro: 0.5, legs: 0.34, dunk: 0.62, block: 0.5, steal: 0.36 };
  if (hold[actor.state] && actor.stateT > hold[actor.state]) actor.state = "idle";
}

export function setLocomotion(actor, hasBall) {
  if (!LOCO.has(actor.state) && actor.state !== "stumble") return;
  if (actor.stumble > 0) {
    actor.state = "stumble";
    return;
  }
  if (actor.frozen > 0) {
    actor.state = "idle";
    return;
  }
  actor.state = actor.moving ? (hasBall ? "dribble" : "run") : "idle";
}

export function faceToward(actor, x, z, dt, turn = 8) {
  const dx = x - actor.pos.x;
  const dz = z - actor.pos.z;
  if (dx * dx + dz * dz < 0.05) return;
  const target = Math.atan2(dx, dz);
  let d = target - actor.facing;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  actor.facing += d * Math.min(1, dt * turn);
}

export function clampCourt(actor, bounds) {
  actor.pos.x = clamp(actor.pos.x, bounds.minX, bounds.maxX);
  actor.pos.z = clamp(actor.pos.z, bounds.minZ, bounds.maxZ);
}

export function separate(actors) {
  for (let i = 0; i < actors.length; i++) {
    for (let j = i + 1; j < actors.length; j++) {
      const a = actors[i];
      const b = actors[j];
      let dx = b.pos.x - a.pos.x;
      let dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      const min = 1.7;
      if (d > 0.0001 && d < min) {
        const push = (min - d) / 2;
        dx /= d;
        dz /= d;
        a.pos.x -= dx * push;
        a.pos.z -= dz * push;
        b.pos.x += dx * push;
        b.pos.z += dz * push;
      } else if (d <= 0.0001) {
        a.pos.x -= 0.4;
      }
    }
  }
}

export function applyMove(actor, wishX, wishZ, dt, sprint) {
  if (actor.frozen > 0) {
    actor.moving = 0;
    return;
  }
  const mag = Math.hypot(wishX, wishZ);
  if (mag < 0.06 || BUSY_MOVE.has(actor.state)) {
    if (actor.state !== "gather" && actor.state !== "shoot") actor.moving = 0;
    else actor.moving = 0;
    return;
  }
  const nx = wishX / mag;
  const nz = wishZ / mag;
  const tired = actor.stamina < 16 ? 0.58 : actor.stamina < 36 ? 0.82 : 1;
  const stumble = actor.stumble > 0 ? 0.4 : 1;
  const boost = actor.boost > 0 ? 1.16 : 1;
  const contact = actor.hounded ? 0.78 : 1;
  const sp = (sprint && actor.stamina > 6 ? 1.18 : 1) * tired * stumble * boost * contact;
  const step = Math.min(mag, 1);
  actor.pos.x += nx * actor.speed * sp * dt * step;
  actor.pos.z += nz * actor.speed * sp * dt * step;
  actor.moving = 1;
  actor.stamina = Math.max(0, actor.stamina - dt * (sprint ? 14 : 4.2) * actor.drain);
}

export function defenderContest(shooter, opponents) {
  let tight = false;
  let close = false;
  for (const d of opponents) {
    const dist = dist2(d.pos, shooter.pos);
    if (dist < 5.5) close = true;
    if (dist < 3.3 || (dist < 4.6 && (d.state === "block" || d.commitBlock))) tight = true;
  }
  if (tight) return 0.5;
  if (close) return 0.72;
  return 1;
}

export function shotWindow(actor, opponents, hoop) {
  const dist = distToHoop(actor.pos, hoop);
  let half = greenHalfWidth(actor.data.shoot);
  if (actor.stamina < 28) half *= 0.68;
  half *= defenderContest(actor, opponents);
  if (dist < 7.2) half += 0.055;
  return { half, dist };
}

export function beginGather(actor, meter, opponents, hoop) {
  if (meter.active) return false;
  if (actor.frozen > 0 || actor.stumble > 0) return false;
  if (BUSY_MOVE.has(actor.state) && actor.state !== "gather") return false;
  const { half, dist } = shotWindow(actor, opponents, hoop);
  const cpuTarget = actor.isHuman ? null : clamp(0.5 + cpuAimOffset(actor.data.shoot), 0.03, 0.97);
  startMeter(meter, actor, half, 1, cpuTarget);
  actor.state = "gather";
  actor.stateT = 0;
  actor.gathering = true;
  actor.stamina = Math.max(0, actor.stamina - 5);
  actor._shotDist = dist;
  return true;
}

export function cancelGather(actor, meter) {
  meter.active = false;
  meter.cpuTarget = null;
  if (meter.shooter === actor) meter.shooter = null;
  actor.gathering = false;
  if (actor.state === "gather") actor.state = "idle";
}

export function fireShot(actor, meter, hoop, rng = Math.random) {
  const cursor = meter.cursor;
  const timing = cursor - 0.5;
  const grade = judgeTiming(cursor, meter.half);
  const dist = actor._shotDist ?? distToHoop(actor.pos, hoop);
  let outcome = resolveOutcome(grade, timing, dist, rng);
  if (actor.swatted) {
    if (grade !== "green" || rng() < 0.38) outcome = "blocked";
    actor.swatted = false;
  }
  meter.grade = grade;
  meter.active = false;
  meter.cpuTarget = null;
  meter.cursor = cursor;
  actor.gathering = false;
  actor.state = "shoot";
  actor.stateT = 0;
  const side = (timing >= 0 ? 1 : -1) * (rng() < 0.15 ? -1 : 1);
  const flight = buildFlight(releasePoint(actor), hoop, outcome, actor.data.style, side);
  return { grade, timing, dist, outcome, cursor, flight, made: isMake(outcome) && outcome !== "blocked" };
}

export function tryPump(actor, defender, rng = Math.random) {
  if (actor.cooldowns.pump > 0 || actor.stamina < 6 || actor.gathering) return false;
  actor.cooldowns.pump = 0.7;
  actor.stamina = Math.max(0, actor.stamina - 7);
  actor.state = "fake";
  actor.stateT = 0;
  if (!defender) return "fake";
  const dist = dist2(actor.pos, defender.pos);
  if (dist > 7.5) return "fake";
  const biting = defender.state === "block" || defender.commitBlock;
  const chance = clamp(0.28 + (biting ? 0.4 : 0) - defender.data.defense * 0.0025, 0.1, 0.8);
  if (rng() < chance) {
    defender.frozen = 0.78;
    defender.state = "block";
    defender.stateT = 0;
    return "froze";
  }
  return "fake";
}

export function tryCross(actor, defender, rng = Math.random) {
  if (actor.cooldowns.cross > 0 || actor.stamina < 8 || actor.gathering) return false;
  actor.cooldowns.cross = 0.85;
  actor.stamina = Math.max(0, actor.stamina - 13);
  actor.handSide *= -1;
  actor.state = "cross";
  actor.stateT = 0;
  actor.boost = 0.35;
  const rx = Math.cos(actor.facing) * actor.handSide;
  const rz = -Math.sin(actor.facing) * actor.handSide;
  actor.pos.x += rx * 1.15;
  actor.pos.z += rz * 1.15;
  if (!defender) return "cross";
  const dist = dist2(actor.pos, defender.pos);
  if (dist < 4.6) {
    const chance = clamp(0.32 + (actor.data.handle - defender.data.defense) * 0.012, 0.12, 0.78);
    if (rng() < chance) {
      defender.stumble = 0.5;
      defender.pos.x -= rx * 1.05;
      defender.pos.z -= rz * 1.05;
      return "crossed";
    }
  }
  return "cross";
}

export function trySteal(defender, holder, ballPos, rng = Math.random) {
  if (defender.cooldowns.steal > 0 || defender.stamina < 8 || defender.frozen > 0) return "tired";
  defender.cooldowns.steal = 1.05;
  defender.stamina = Math.max(0, defender.stamina - 12);
  defender.state = "steal";
  defender.stateT = 0;
  const dist = Math.hypot(defender.pos.x - ballPos.x, defender.pos.z - ballPos.z);
  if (dist > 3.7) return "whiff";
  if (holder.beatSteal > 0 || holder.state === "cross" || holder.state === "spin" || holder.state === "behind") return "whiff";
  const chance = clamp(0.28 + (defender.data.defense - holder.data.handle) * 0.011 + (holder.gathering ? -0.06 : 0), 0.08, 0.58);
  if (rng() < chance) return "stolen";
  defender.stumble = 0.28;
  return "whiff";
}

export function tryBlock(defender, shooter, meter, rng = Math.random) {
  if (defender.cooldowns.block > 0 || defender.stamina < 8 || defender.frozen > 0) return "tired";
  defender.cooldowns.block = 0.72;
  defender.stamina = Math.max(0, defender.stamina - 14);
  defender.state = "block";
  defender.stateT = 0;
  if (!shooter) return "whiff";
  const dist = dist2(defender.pos, shooter.pos);
  const live = (meter.active && meter.shooter === shooter) || shooter.state === "shoot" || shooter.state === "gather";
  if (!live || dist > 5.4) return "whiff";
  if (shooter.beatBlock > 0) return "contest";
  const skill = (defender.data.defense - shooter.data.shoot) / 130;
  const timing = meter.active ? (1 - Math.min(1, Math.abs(meter.cursor - 0.5) * 3.2)) * 0.26 : 0.1;
  const chance = clamp(0.2 + skill + timing + (dist < 3.1 ? 0.16 : 0), 0.08, 0.62);
  if (rng() < chance) {
    shooter.swatted = true;
    return "blocked";
  }
  return "contest";
}

export function openness(actor, opponents) {
  let best = 30;
  for (const o of opponents) {
    const d = dist2(actor.pos, o.pos);
    if (d < best) best = d;
  }
  actor.open = best;
  return best;
}

export function moveToward(actor, target, dt, sprint = false) {
  const dx = target.x - actor.pos.x;
  const dz = target.z - actor.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  if (d < 0.8) {
    actor.moving = 0;
    return;
  }
  applyMove(actor, dx / d, dz / d, dt, sprint || d > 10);
}

export { isMake };
