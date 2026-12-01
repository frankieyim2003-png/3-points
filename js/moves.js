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

/** Every skill the player can equip. Dunk, shoot, pass, switch, steal, and block are not in this list. */
export const SKILL_MOVES = [
  { id: "pump", name: "Fake", hud: "FAKE", label: "FAKE", key: "F", stamina: 7, cd: 0.65, blurb: "Pump the ball. A close defender may bite." },
  { id: "cross", name: "Cross", hud: "CROSS", label: "CROSS", key: "C", stamina: 11, cd: 0.72, blurb: "Switch hands and burst to the side." },
  { id: "spin", name: "Spin", hud: "SPIN", label: "SPIN", key: "V", stamina: 14, cd: 0.85, blurb: "Turn through contact toward the rim." },
  { id: "hesi", name: "Hesi", hud: "HESI", label: "HESI", key: "H", stamina: 8, cd: 0.7, blurb: "Hesitate, then explode forward." },
  { id: "step", name: "Step", hud: "STEP", label: "STEP BACK", key: "J", stamina: 10, cd: 0.75, blurb: "Step back and make room for a shot." },
  { id: "behind", name: "Behind", hud: "BEHIND", label: "BEHIND", key: "X", stamina: 12, cd: 0.8, blurb: "Wrap the ball behind your back." },
  { id: "euro", name: "Euro", hud: "EURO", label: "EURO", key: "U", stamina: 13, cd: 0.85, blurb: "A long stride that slips a contest." },
  { id: "legs", name: "Legs", hud: "LEGS", label: "THRU LEGS", key: "T", stamina: 11, cd: 0.75, blurb: "Bounce the ball between your legs." },
];

export const SKILL_ORDER = SKILL_MOVES.map((move) => move.id);
export const LOADOUT_MAX = 4;
/** First visit: a small bag, not every move. */
export const DEFAULT_LOADOUT = ["pump", "cross", "spin", "hesi"];

const SKILL = Object.fromEntries(SKILL_MOVES.map((move) => [move.id, move]));
const LOADOUT_KEY = "hoop-district-loadout";

export function isSkillId(name) {
  return Object.prototype.hasOwnProperty.call(SKILL, name);
}

/** Keep known ids, drop duplicates, and cap at four. Null means the stored value is unusable. */
export function normalizeLoadout(raw) {
  if (!Array.isArray(raw)) return null;
  const ids = [];
  for (const id of raw) {
    if (typeof id !== "string" || !isSkillId(id) || ids.includes(id)) continue;
    ids.push(id);
    if (ids.length >= LOADOUT_MAX) break;
  }
  return ids;
}

export function loadLoadout() {
  try {
    const raw = localStorage.getItem(LOADOUT_KEY);
    if (raw == null) return DEFAULT_LOADOUT.slice();
    const ids = normalizeLoadout(JSON.parse(raw));
    if (!ids) return DEFAULT_LOADOUT.slice();
    return ids;
  } catch {
    return DEFAULT_LOADOUT.slice();
  }
}

export function saveLoadout(ids) {
  const clean = normalizeLoadout(ids);
  const next = clean || DEFAULT_LOADOUT.slice();
  try {
    localStorage.setItem(LOADOUT_KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
  return next;
}

export function skillAllowed(name) {
  return isSkillId(name) && loadLoadout().includes(name);
}

/** Add or remove one move. A fifth pick is rejected and the list stays unchanged. */
export function applyLoadoutToggle(ids, id) {
  const next = Array.isArray(ids) ? ids.slice() : [];
  if (!isSkillId(id)) return { ids: next, rejected: true };
  const index = next.indexOf(id);
  if (index >= 0) {
    next.splice(index, 1);
    return { ids: next, rejected: false };
  }
  if (next.length >= LOADOUT_MAX) return { ids: next, rejected: true };
  next.push(id);
  return { ids: next, rejected: false };
}

export function loadoutCanStart(ids) {
  if (!Array.isArray(ids) || ids.length > LOADOUT_MAX) return false;
  return ids.every((id, index) => isSkillId(id) && ids.indexOf(id) === index);
}

export function equippedSkillMoves() {
  const picked = new Set(loadLoadout());
  return SKILL_MOVES.filter((move) => picked.has(move.id));
}

export function skillKeyLegend() {
  return equippedSkillMoves()
    .map((move) => `${move.key} ${move.hud.toLowerCase()}`)
    .join(" · ");
}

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

/** Reads one offense button. Only the equipped skills fire. Dunk is separate from the loadout. */
export function offenseButtons(actor, defender, input, hoop) {
  if (input.actions.dunk) {
    const dunk = tryDunk(actor, hoop, defender);
    if (!dunk.ok && dunk.reason === "far") return { call: "TOO FAR", kind: "bad" };
    if (!dunk.ok) return { call: "NOT NOW", kind: "info" };
    return { dunk: dunk.info, call: dunk.info.made ? "TAKE OFF" : "REJECTED", kind: dunk.info.made ? "gold" : "bad" };
  }
  for (const name of SKILL_ORDER) {
    if (!input.actions[name] || !skillAllowed(name)) continue;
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
  return OFFENSE_BTNS.some((name) => input.actions[name] && (name === "dunk" || skillAllowed(name)));
}
