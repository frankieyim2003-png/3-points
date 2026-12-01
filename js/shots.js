/** Keyframed ball flights. Outcomes are chosen by the shot meter, then acted out. */

import { dist2 } from "./math.js";

export function arcPoints(a, b, height, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * height,
      z: a.z + (b.z - a.z) * t,
    });
  }
  return pts;
}

function arcHeight(style, travel) {
  let base = 6.1;
  if (style === "high-arc") base = 7.4;
  else if (style === "flat") base = 4.6;
  else if (style === "quick") base = 5.5;
  else if (style === "soft") base = 6.6;
  return base + Math.min(28, travel) * 0.05;
}

export function buildFlight(from, hoop, outcome, style = "normal", side = 1) {
  const rim = { x: hoop.x, y: 10, z: hoop.z };
  const boardZ = hoop.z - hoop.dir * 1.28;
  const hand = { x: from.x, y: from.y, z: from.z };
  const travel = dist2(hand, { x: hoop.x, y: 0, z: hoop.z });
  const h = arcHeight(style, travel);
  let keys = [];
  let rimIndex = 0;

  if (outcome === "swish" || outcome === "rim-in") {
    const aim =
      outcome === "swish"
        ? { x: rim.x, y: 10.02, z: rim.z }
        : { x: rim.x + side * 0.48, y: 10.18, z: rim.z + hoop.dir * 0.12 };
    const arc = arcPoints(hand, aim, h, 10);
    rimIndex = arc.length - 1;
    const through = { x: rim.x, y: 8.25, z: rim.z };
    const floor = { x: rim.x + hoop.dir * 0.35, y: 0.4, z: rim.z + hoop.dir * 0.85 };
    const rest = { x: floor.x + hoop.dir * 0.2, y: 0.4, z: floor.z + hoop.dir * 0.45 };
    if (outcome === "rim-in") {
      const rattle = { x: rim.x - side * 0.28, y: 10.35, z: rim.z - hoop.dir * 0.08 };
      keys = [...arc, rattle, { x: rim.x, y: 10.0, z: rim.z }, through, floor, { x: floor.x, y: 1.15, z: floor.z }, rest];
    } else {
      keys = [...arc, through, floor, { x: floor.x, y: 1.05, z: floor.z }, rest];
    }
  } else if (outcome === "bank") {
    const hit = { x: rim.x + side * 0.28, y: 11.15, z: boardZ };
    const arc = arcPoints(hand, hit, h * 0.95, 8);
    rimIndex = arc.length - 1;
    const into = { x: rim.x, y: 10.04, z: rim.z };
    const through = { x: rim.x, y: 8.3, z: rim.z };
    const floor = { x: rim.x + hoop.dir * 0.4, y: 0.4, z: rim.z + hoop.dir * 0.8 };
    keys = [...arc, into, through, floor, { x: floor.x, y: 1.0, z: floor.z + hoop.dir * 0.3 }];
  } else if (outcome === "rim-out") {
    const hit = { x: rim.x + side * 0.72, y: 10.22, z: rim.z + hoop.dir * 0.18 };
    const arc = arcPoints(hand, hit, h, 9);
    rimIndex = arc.length - 1;
    const pop = { x: hit.x + side * 0.55, y: 11.25, z: hit.z + hoop.dir * 1.35 };
    const land = { x: pop.x + side * 0.3, y: 0.4, z: pop.z + hoop.dir * 2.4 };
    keys = [...arc, pop, land, { x: land.x, y: 1.25, z: land.z + hoop.dir * 0.7 }, { x: land.x + side * 0.2, y: 0.4, z: land.z + hoop.dir * 1.2 }];
  } else if (outcome === "short") {
    const land = { x: rim.x + side * 0.45, y: 0.4, z: rim.z + hoop.dir * 3.4 };
    keys = arcPoints(hand, land, h * 0.82, 10);
    rimIndex = keys.length - 1;
    keys.push({ x: land.x, y: 1.3, z: land.z + hoop.dir * 0.7 });
    keys.push({ x: land.x + side * 0.15, y: 0.4, z: land.z + hoop.dir * 1.2 });
  } else if (outcome === "air-short") {
    const land = { x: rim.x + side * 1.1, y: 0.4, z: rim.z + hoop.dir * 8.2 };
    keys = arcPoints(hand, land, h * 0.7, 10);
    rimIndex = -1;
    keys.push({ x: land.x, y: 1.15, z: land.z + hoop.dir * 0.5 });
    keys.push({ x: land.x, y: 0.4, z: land.z + hoop.dir * 0.9 });
  } else if (outcome === "long") {
    const hit = { x: rim.x + side * 0.25, y: 12.4, z: boardZ };
    const arc = arcPoints(hand, hit, h * 0.85, 8);
    rimIndex = arc.length - 1;
    const land = { x: rim.x + side * 1.4, y: 0.4, z: rim.z + hoop.dir * 3.6 };
    keys = [...arc, { x: hit.x + side * 0.4, y: 10.4, z: hit.z + hoop.dir * 1.1 }, land, { x: land.x, y: 1.2, z: land.z + hoop.dir * 0.5 }];
  } else if (outcome === "air-long") {
    const over = { x: rim.x + side * 0.4, y: 14.4, z: boardZ - hoop.dir * 0.2 };
    const arc = arcPoints(hand, over, 2.2, 8);
    rimIndex = -1;
    const land = { x: over.x + side * 0.6, y: 0.4, z: boardZ - hoop.dir * 2.6 };
    keys = [...arc, land, { x: land.x, y: 1.1, z: land.z - hoop.dir * 0.4 }];
  } else if (outcome === "dunk") {
    const up = { x: rim.x, y: 11.35, z: rim.z + hoop.dir * 0.35 };
    const through = { x: rim.x, y: 8.15, z: rim.z };
    const floor = { x: rim.x + hoop.dir * 0.55, y: 0.4, z: rim.z + hoop.dir * 1.1 };
    keys = [hand, up, { x: rim.x, y: 10.05, z: rim.z }, through, floor, { x: floor.x, y: 1.3, z: floor.z + hoop.dir * 0.35 }];
    rimIndex = 2;
  } else if (outcome === "air-side") {
    const land = { x: rim.x + side * 5.2, y: 0.4, z: rim.z + hoop.dir * 2.2 };
    keys = arcPoints(hand, land, h * 0.75, 10);
    rimIndex = -1;
    keys.push({ x: land.x, y: 1.2, z: land.z + hoop.dir * 0.4 });
    keys.push({ x: land.x + side * 0.3, y: 0.4, z: land.z + hoop.dir * 0.8 });
  } else {
    const hit = {
      x: hand.x + (rim.x - hand.x) * 0.32,
      y: Math.max(hand.y, 6.5) + 0.35,
      z: hand.z + (rim.z - hand.z) * 0.32,
    };
    const land = { x: hit.x + side * 2.1, y: 0.4, z: hit.z + hoop.dir * 0.4 };
    keys = [hand, hit, land, { x: land.x, y: 1.0, z: land.z }];
    rimIndex = -1;
  }

  const distance = dist2(hand, rim);
  const duration =
    outcome === "blocked" ? 0.42 : outcome === "dunk" ? 0.62 : Math.max(0.52, 0.58 + Math.min(distance, 32) / 38);

  return {
    keys,
    outcome,
    duration,
    rimT: rimIndex >= 0 ? rimIndex / (keys.length - 1) : null,
  };
}

export function sampleFlight(flight, t) {
  const keys = flight.keys;
  const x = Math.max(0, Math.min(0.9999, t)) * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(x));
  const f = x - i;
  const a = keys[i];
  const b = keys[i + 1];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f,
  };
}
