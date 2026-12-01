/** Skill moves, dunks, and original celebrations. No league names. */

import { clamp, dist2 } from "./math.js";
import { distToHoop } from "./courtgeom.js";
import { buildFlight } from "./shots.js";

function handPoint(actor) {
  const fx = Math.sin(actor.facing || 0);
  const fz = Math.cos(actor.facing || 0);
  return {
    x: actor.pos.x + fx * 0.75,
    y: (actor.data?.height || 6.3) * 0.95,
    z: actor.pos.z + fz * 0.75,
  };
}

export const DUNK_RANGE = 6.2;

export const SKILL_ORDER = ["pump", "cross", "spin", "hesi", "step", "behind", "euro", "legs"];

const SKILL = {
  pump: { stamina: 7, cd: 0.65, label: "FAKE" },
  cross: { stamina: 11, cd: 0.72, label: "CROSS" },
  spin: { stamina: 14, cd: 0.85, label: "SPIN" },
  hesi: { stamina: 8, cd: 0.7, label: "HESI" },
  step: { stamina: 10, cd: 0.75, label: "STEP BACK" },
  behind: { stamina: 12, cd: 0.8, label: "BEHIND" },
  euro: { stamina: 13, cd: 0.85, label: "EURO" },
  legs: { stamina: 11, cd: 0.75, label: "THRU LEGS" },
};

export const CELEBRATIONS = [
  { id: "night", name: "Night Night", blurb: "Hands by the head. Lights out." },
  { id: "silencer", name: "Silencer", blurb: "One finger, quiet please." },
  { id: "ice", name: "Ice Cold", blurb: "Arms folded. Unbothered." },
  { id: "bow", name: "Arc Bow", blurb: "A deep bow." },
  { id: "roof", name: "Roof Raise", blurb: "Both arms to the ceiling." },
  { id: "heart", name: "Heart Tap", blurb: "A tap on the chest." },
];

const CELE_KEY = "hoop-district-cele";

export function loadCele() {
  try {
    const id = localStorage.getItem(CELE_KEY);
    if (CELEBRATIONS.some((c) => c.id === id)) return id;
  } catch {
    /* private mode */
  }
  return "night";
}

export function saveCele(id) {
  if (!CELEBRATIONS.some((c) => c.id === id)) return;
  try {
    localStorage.setItem(CELE_KEY, id);
  } catch {
    /* ignore */
  }
}

export function startCele(actor, id = loadCele()) {
  if (!actor) return;
  actor.cele = id;
  actor.celeT = 0;
}

export function celeName(id = loadCele()) {
  return CELEBRATIONS.find((c) => c.id === id)?.name || "Night Night";
}

function basis(actor) {
  const fx = Math.sin(actor.facing);
  const fz = Math.cos(actor.facing);
  const rx = Math.cos(actor.facing);
  const rz = -Math.sin(actor.facing);
  return { fx, fz, rx, rz };
}

function burst(actor, x, z, time = 0.28) {
  actor.burstX = x;
  actor.burstZ = z;
  actor.burstT = time;
}

export function trySkill(actor, defender, name, rng = Math.random) {
  const def = SKILL[name];
  if (!def) return { ok: false, reason: "bad" };
  if (actor.gathering || actor.frozen > 0) return { ok: false, reason: "busy" };
  if ((actor.cooldowns.skill || 0) > 0 || (actor.cooldowns[name] || 0) > 0) return { ok: false, reason: "cd" };
  if (actor.stamina < def.stamina) return { ok: false, reason: "tired" };
  actor.stamina = Math.max(0, actor.stamina - def.stamina);
  actor.cooldowns[name] = def.cd;
  actor.cooldowns.skill = 0.38;
  actor.state = name === "pump" ? "fake" : name;
  actor.stateT = 0;
  const { fx, fz, rx, rz } = basis(actor);
  const side = actor.handSide || 1;
  const dist = defender ? dist2(actor.pos, defender.pos) : 99;
  const handleEdge = (actor.data.handle - (defender?.data.defense || 70)) * 0.01;
  let broke = "";

  if (name === "pump") {
    if (defender && dist < 7.2) {
      const bite = defender.state === "block" || defender.commitBlock;
      const chance = clamp(0.34 + (bite ? 0.38 : 0) - defender.data.defense * 0.0022, 0.12, 0.82);
      if (rng() < chance) {
        defender.frozen = 0.82;
        defender.state = "block";
        defender.stateT = 0;
        broke = "BOUGHT IT";
      }
    }
  } else if (name === "cross" || name === "legs" || name === "behind") {
    actor.handSide = -side;
    const reach = name === "behind" ? 2.1 : name === "legs" ? 1.15 : 1.45;
    burst(actor, rx * side * reach * 3.4, rz * side * reach * 3.4, 0.26);
    actor.beatSteal = name === "legs" ? 0.32 : 0.42;
    actor.boost = 0.34;
    if (defender && dist < 4.8) {
      const chance = clamp(0.3 + handleEdge + (name === "behind" ? 0.12 : 0), 0.14, 0.8);
      if (rng() < chance) {
        defender.stumble = 0.48;
        defender.pos.x -= rx * side * 1.1;
        defender.pos.z -= rz * side * 1.1;
        broke = "BROKE FREE";
      }
    }
  } else if (name === "spin") {
    burst(actor, fx * 8 + rx * side * 3, fz * 8 + rz * side * 3, 0.32);
    actor.facing += side * 1.15;
    actor.beatSteal = 0.48;
    actor.boost = 0.4;
    if (defender && dist < 5) {
      const chance = clamp(0.36 + handleEdge, 0.16, 0.78);
      if (rng() < chance) {
        defender.stumble = 0.42;
        broke = "SPIN CYCLE";
      }
    }
  } else if (name === "hesi") {
    actor.beatSteal = 0.28;
    burst(actor, fx * 7, fz * 7, 0.22);
    if (defender && dist < 6) {
      const chance = clamp(0.4 + handleEdge * 0.6, 0.18, 0.72);
      if (rng() < chance) {
        defender.frozen = 0.45;
        broke = "SOLD";
      }
    }
  } else if (name === "step") {
    burst(actor, -fx * 9, -fz * 9, 0.26);
    actor.beatSteal = 0.3;
    if (defender && dist < 6.5) {
      defender.pos.x += fx * 0.8;
      defender.pos.z += fz * 0.8;
      defender.stumble = 0.28;
      broke = "SPACE";
    }
  } else if (name === "euro") {
    burst(actor, fx * 7 + rx * side * 5, fz * 7 + rz * side * 5, 0.34);
    actor.beatBlock = 0.48;
    actor.beatSteal = 0.2;
    actor.boost = 0.3;
    if (defender && dist < 5.5) broke = "EURO";
  }

  return { ok: true, label: def.label, broke };
}

export function tryDunk(actor, hoop, defender, rng = Math.random) {
  const d = distToHoop(actor.pos, hoop);
  if (d > DUNK_RANGE) return { ok: false, reason: "far", dist: d };
  if (actor.gathering || actor.frozen > 0 || actor.state === "dunk") return { ok: false, reason: "busy" };
  const dx = hoop.x - actor.pos.x;
  const dz = hoop.z - actor.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  const travel = Math.max(0, d - 2.05);
  actor.pos.x += (dx / len) * travel;
  actor.pos.z += (dz / len) * travel;
  actor.facing = Math.atan2(dx, dz);
  actor.state = "dunk";
  actor.stateT = 0;
  actor.stamina = Math.max(0, actor.stamina - 12);
  const close = defender ? dist2(actor.pos, defender.pos) : 99;
  const swat =
    defender && close < 4.1 && (defender.state === "block" || defender.commitBlock) && rng() < 0.38;
  const outcome = swat ? "blocked" : "dunk";
  const flight = buildFlight(handPoint(actor), hoop, outcome, "flat", 1);
  return {
    ok: true,
    info: {
      outcome,
      made: outcome === "dunk",
      grade: "dunk",
      flight,
      feet: { x: actor.pos.x, z: actor.pos.z },
      side: actor.side,
    },
  };
}

const OFFENSE_BTNS = [...SKILL_ORDER, "dunk"];

/** Reads one offense button. Skills and dunks change the player; a far dunk does not. */
export function offenseButtons(actor, defender, input, hoop) {
  if (input.actions.dunk) {
    const dunk = tryDunk(actor, hoop, defender);
    if (!dunk.ok && dunk.reason === "far") return { call: "TOO FAR", kind: "bad" };
    if (!dunk.ok) return { call: "NOT NOW", kind: "info" };
    return { dunk: dunk.info, call: dunk.info.made ? "TAKE OFF" : "REJECTED", kind: dunk.info.made ? "gold" : "bad" };
  }
  for (const name of SKILL_ORDER) {
    if (!input.actions[name]) continue;
    const r = trySkill(actor, defender, name);
    if (!r.ok) {
      const call = r.reason === "tired" ? "NO LEGS" : r.reason === "cd" ? "TOO SOON" : "NOT NOW";
      return { call, kind: "bad" };
    }
    return { call: r.broke || r.label, kind: r.broke ? "gold" : "info" };
  }
  return null;
}

export function pressedOffense(input) {
  return OFFENSE_BTNS.some((name) => input.actions[name]);
}
