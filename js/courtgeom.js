/** Court dimensions in feet. Shared by the painter and the rules. */

export const COURT_W = 50;
export const COURT_L = 94;
export const ARC_R = 23.75;
export const CORNER = 22;
export const ARC_JOIN = Math.sqrt(ARC_R * ARC_R - CORNER * CORNER);

/** dir is the courtward axis: +1 means the floor is toward +z. */
export const HOOPS = [
  { id: "south", x: 0, z: 5.25, dir: 1, baseZ: 0 },
  { id: "north", x: 0, z: 88.75, dir: -1, baseZ: 94 },
];

export const FULL_BOUNDS = { minX: -23.4, maxX: 23.4, minZ: 1.1, maxZ: 92.9 };
export const HALF_BOUNDS = { minX: -23.4, maxX: 23.4, minZ: 1.1, maxZ: 45.5 };

export function distToHoop(pos, hoop) {
  return Math.hypot(pos.x - hoop.x, pos.z - hoop.z);
}

export function isThreePoint(pos, hoop) {
  const dx = pos.x - hoop.x;
  const dz = (pos.z - hoop.z) * hoop.dir;
  const baseDist = (hoop.baseZ - hoop.z) * hoop.dir;
  if (dz < baseDist + 0.35) return false;
  if (dz < ARC_JOIN) return Math.abs(dx) >= CORNER;
  return Math.hypot(dx, pos.z - hoop.z) >= ARC_R;
}

export function basketPoints(pos, hoop) {
  return isThreePoint(pos, hoop) ? 3 : 2;
}

export function contestPoints(ballIndex, made) {
  if (!made) return 0;
  return ballIndex === 4 ? 2 : 1;
}

export function duelOver(a, b) {
  const hi = Math.max(a, b);
  return hi >= 11 && Math.abs(a - b) >= 2;
}

/** Shooter feet for the five classic racks, just behind the arc. */
export function contestRacks(hoop = HOOPS[0]) {
  const spots = [
    { name: "Left Corner", angle: -78, distance: 23.5 },
    { name: "Left Wing", angle: -42, distance: 24.8 },
    { name: "Top of the Key", angle: 0, distance: 25.2 },
    { name: "Right Wing", angle: 42, distance: 24.8 },
    { name: "Right Corner", angle: 78, distance: 23.5 },
  ];
  return spots.map((s) => {
    const a = (s.angle * Math.PI) / 180;
    return {
      name: s.name,
      x: hoop.x + Math.sin(a) * s.distance,
      z: hoop.z + hoop.dir * Math.cos(a) * s.distance,
    };
  });
}

export function attackHoop(side) {
  return side === "home" ? HOOPS[1] : HOOPS[0];
}

export function defendHoop(side) {
  return side === "home" ? HOOPS[0] : HOOPS[1];
}
