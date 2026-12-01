/** Original geometric club marks. Drawn in code, not copied from any league. */

function lantern(ctx) {
  ctx.beginPath();
  ctx.moveTo(32, 4);
  ctx.lineTo(46, 16);
  ctx.lineTo(40, 20);
  ctx.lineTo(24, 20);
  ctx.lineTo(18, 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(42, 22);
  ctx.lineTo(40, 48);
  ctx.quadraticCurveTo(32, 56, 24, 48);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(32, 36, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
}

function wolf(ctx) {
  ctx.beginPath();
  ctx.moveTo(14, 30);
  ctx.lineTo(22, 6);
  ctx.lineTo(30, 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(50, 30);
  ctx.lineTo(42, 6);
  ctx.lineTo(34, 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 30);
  ctx.lineTo(52, 30);
  ctx.lineTo(44, 46);
  ctx.lineTo(32, 60);
  ctx.lineTo(20, 46);
  ctx.closePath();
  ctx.fill();
}

function spark(ctx) {
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.lineTo(39, 24);
  ctx.lineTo(62, 32);
  ctx.lineTo(39, 40);
  ctx.lineTo(32, 62);
  ctx.lineTo(25, 40);
  ctx.lineTo(2, 32);
  ctx.lineTo(25, 24);
  ctx.closePath();
  ctx.fill();
}

function anvil(ctx) {
  ctx.fillRect(8, 26, 48, 12);
  ctx.fillRect(16, 38, 32, 8);
  ctx.fillRect(22, 46, 20, 8);
  ctx.beginPath();
  ctx.moveTo(8, 26);
  ctx.lineTo(2, 18);
  ctx.lineTo(12, 16);
  ctx.lineTo(16, 26);
  ctx.closePath();
  ctx.fill();
}

const PAINTERS = { lanterns: lantern, wolves: wolf, sparks: spark, forge: anvil };

export function paintMark(ctx, teamId, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 64, size / 64);
  ctx.fillStyle = color;
  const paint = PAINTERS[teamId] || spark;
  paint(ctx);
  ctx.restore();
}

export function markCanvas(team, size = 128) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = team.primary;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
  ctx.fill();
  paintMark(ctx, team.id, size * 0.16, size * 0.16, size * 0.68, team.accent);
  return c;
}

const urlCache = new Map();

export function markURL(team, size = 128) {
  const key = team.id + ":" + size;
  if (!urlCache.has(key)) urlCache.set(key, markCanvas(team, size).toDataURL());
  return urlCache.get(key);
}
