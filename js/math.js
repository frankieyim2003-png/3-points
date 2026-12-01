/** Small vector helpers. Positions are plain {x,y,z} in feet. */

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist2(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function mul3(a, s) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function lerp3(a, b, t) {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

export function formatHeight(ft) {
  let f = Math.floor(ft);
  let i = Math.round((ft - f) * 12);
  if (i === 12) {
    f += 1;
    i = 0;
  }
  return `${f}'${i}"`;
}

export function darkenHex(hex, amt) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.round(((n >> 16) & 255) * (1 - amt));
  const g = Math.round(((n >> 8) & 255) * (1 - amt));
  const b = Math.round((n & 255) * (1 - amt));
  return (r << 16) | (g << 8) | b;
}

export function hexNum(hex) {
  return parseInt(hex.replace("#", ""), 16);
}
