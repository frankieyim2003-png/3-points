import * as THREE from "three";
import { darkenHex, hexNum } from "./math.js";
import { paintMark } from "./marks.js";

const BUILD = {
  slight: 0.84,
  lean: 0.94,
  compact: 1,
  athletic: 1.05,
  strong: 1.18,
  massive: 1.34,
};

const geoCache = new Map();
function geo(key, build) {
  if (!geoCache.has(key)) geoCache.set(key, build());
  return geoCache.get(key);
}

const matCache = new Map();
function mat(key, build) {
  if (!matCache.has(key)) matCache.set(key, build());
  return matCache.get(key);
}

function numberTexture(num, fill) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = fill;
  g.font = "900 86px Arial Black, Impact, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(num), 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crestTexture(team) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 64, 64);
  paintMark(g, team.id, 6, 6, 52, team.accent);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addHair(head, player, k) {
  const color = hexNum(player.hairColor || "#241812");
  const hairMat = mat("hair" + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
  const kind = player.hair;
  if (kind === "bald") return;
  if (kind === "fade" || kind === "crop" || kind === "short") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34 * k, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    cap.position.y = 0.08 * k;
    cap.scale.y = kind === "crop" ? 0.7 : 0.85;
    head.add(cap);
    return;
  }
  if (kind === "curls") {
    for (const [x, y, z] of [
      [0.16, 0.18, 0.05],
      [-0.16, 0.18, 0.05],
      [0, 0.28, 0],
      [0.2, 0.05, -0.08],
      [-0.2, 0.05, -0.08],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14 * k, 8, 8), hairMat);
      puff.position.set(x * k, y * k, z * k);
      head.add(puff);
    }
    return;
  }
  if (kind === "bun") {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16 * k, 10, 8), hairMat);
    bun.position.set(0, 0.22 * k, -0.16 * k);
    head.add(bun);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.33 * k, 12, 8, 0, Math.PI * 2, 0, 1.2), hairMat);
    cap.position.y = 0.06 * k;
    head.add(cap);
    return;
  }
  if (kind === "braids") {
    for (const side of [-1, 1]) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * k, 0.05 * k, 0.55 * k, 6), hairMat);
      braid.position.set(side * 0.22 * k, -0.05 * k, -0.08 * k);
      head.add(braid);
    }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.33 * k, 12, 8, 0, Math.PI * 2, 0, 1.1), hairMat);
    cap.position.y = 0.05 * k;
    head.add(cap);
  }
}

export function buildPlayerMesh(player, team) {
  const H = player.height;
  const k = H / 6.4;
  const w = BUILD[player.build] || 1;
  const shoulder = 0.92 * w;
  const hip = H * 0.5;
  const torsoH = H * 0.3;
  const headR = H * 0.072;

  const root = new THREE.Group();
  const skin = mat("skin" + player.skin, () => new THREE.MeshStandardMaterial({ color: hexNum(player.skin), roughness: 0.62 }));
  const jersey = mat("jer" + team.primary, () => new THREE.MeshStandardMaterial({ color: hexNum(team.primary), roughness: 0.78 }));
  const shorts = mat(
    "sh" + team.primary,
    () => new THREE.MeshStandardMaterial({ color: darkenHex(team.primary, 0.28), roughness: 0.8 })
  );
  const shoe = mat("shoe" + team.accent, () => new THREE.MeshStandardMaterial({ color: hexNum(team.accent), roughness: 0.45 }));
  const trim = mat("trim" + team.accent + "t", () => new THREE.MeshStandardMaterial({ color: hexNum(team.accent), roughness: 0.5 }));

  const legGeo = geo("leg", () => new THREE.CapsuleGeometry(0.26, 0.55, 4, 8));
  function leg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24 * w, hip, 0);
    const mesh = new THREE.Mesh(legGeo, skin);
    const legLen = hip * 0.92;
    mesh.scale.set(w, legLen / 1.07, w);
    mesh.position.y = -legLen / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    const foot = new THREE.Mesh(geo("shoe", () => new THREE.BoxGeometry(0.28, 0.12, 0.48)), shoe);
    foot.position.set(0, -legLen + 0.02, 0.08);
    foot.scale.set(w, 1, 1);
    pivot.add(foot);
    root.add(pivot);
    return pivot;
  }

  const legL = leg(-1);
  const legR = leg(1);

  const shortsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.98 * w, hip * 0.28, 0.46 * w), shorts);
  shortsMesh.position.set(0, hip + 0.02, 0);
  shortsMesh.castShadow = true;
  root.add(shortsMesh);

  const torso = new THREE.Group();
  torso.position.set(0, hip + torsoH * 0.5, 0);
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(shoulder, 1.05 * w), torsoH, 0.48 * w), jersey);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(shoulder * 1.02, 0.08, 0.44 * w), trim);
  belt.position.y = -torsoH * 0.46;
  torso.add(belt);

  const numMat = new THREE.MeshBasicMaterial({ map: numberTexture(player.num, team.accent), transparent: true });
  const numFront = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), numMat);
  numFront.position.set(0, 0.02, 0.22 * w);
  torso.add(numFront);
  const numBack = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), numMat.clone());
  numBack.material.map = numMat.map;
  numBack.position.set(0, 0.05, -0.22 * w);
  numBack.rotation.y = Math.PI;
  torso.add(numBack);

  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.28),
    new THREE.MeshBasicMaterial({ map: crestTexture(team), transparent: true })
  );
  crest.position.set(-shoulder * 0.28, torsoH * 0.28, 0.22 * w);
  torso.add(crest);
  root.add(torso);

  const armGeo = geo("arm", () => new THREE.CapsuleGeometry(0.15, 0.5, 4, 8));
  function arm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * (shoulder * 0.62), torsoH * 0.38, 0);
    const mesh = new THREE.Mesh(armGeo, skin);
    const armLen = H * 0.34;
    mesh.scale.set(1, armLen / 0.8, 1);
    mesh.position.y = -armLen * 0.45;
    mesh.castShadow = true;
    pivot.add(mesh);
    torso.add(pivot);
    return pivot;
  }
  const armL = arm(-1);
  const armR = arm(1);

  const head = new THREE.Group();
  head.position.set(0, torsoH * 0.5 + headR * 1.05, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(headR, 18, 14), skin);
  skull.castShadow = true;
  head.add(skull);
  const eyeGeo = geo("eye", () => new THREE.SphereGeometry(1, 8, 8));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, mat("eyeWhite", () => new THREE.MeshBasicMaterial({ color: 0xf4f1ea })));
    eye.scale.set(headR * 0.16, headR * 0.18, headR * 0.12);
    eye.position.set(side * headR * 0.36, headR * 0.1, headR * 0.86);
    head.add(eye);
    const pupil = new THREE.Mesh(eyeGeo, mat("pupil", () => new THREE.MeshBasicMaterial({ color: 0x1a1a1a })));
    pupil.scale.setScalar(headR * 0.08);
    pupil.position.set(side * headR * 0.38, headR * 0.06, headR * 0.96);
    head.add(pupil);
  }
  addHair(head, player, k);
  if (player.band) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(headR * 0.92, headR * 0.1, 6, 16),
      trim
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = headR * 0.15;
    head.add(band);
  }
  torso.add(head);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.7 * w, 0.045, 6, 22),
    new THREE.MeshBasicMaterial({ color: hexNum(team.accent) })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  ring.visible = false;
  root.add(ring);

  return { root, pivots: { legL, legR, armL, armR, torso, head }, ring, baseTorso: torso.position.y };
}

export function spawnActor(world, player, team, pos, extras = {}) {
  const built = buildPlayerMesh(player, team);
  world.scene.add(built.root);
  const actor = {
    id: player.id,
    data: player,
    team,
    isHuman: !!extras.isHuman,
    side: extras.side || "home",
    role: extras.role || 0,
    pos: { x: pos.x, y: 0, z: pos.z },
    facing: extras.facing || 0,
    mesh: built.root,
    pivots: built.pivots,
    ring: built.ring,
    baseTorso: built.baseTorso,
    handSide: 1,
    animT: Math.random() * 4,
    moving: 0,
    state: "idle",
    stateT: 0,
    frozen: 0,
    stumble: 0,
    boost: 0,
    stamina: 100,
    swatted: false,
    gathering: false,
    open: 10,
    points: 0,
    holdT: 0,
    cooldowns: { cross: 0, pump: 0, steal: 0, block: 0, pass: 0, skill: 0 },
    cele: null,
    celeT: 0,
    lift: 0,
    beatSteal: 0,
    beatBlock: 0,
    burstT: 0,
    burstX: 0,
    burstZ: 0,
    hounded: false,
    speed: 12 + (player.speed / 100) * 12,
    drain: 1.18 - player.stam / 220,
  };
  syncActor(actor);
  return actor;
}

export function despawnActor(world, actor) {
  world.scene.remove(actor.mesh);
  actor.mesh.traverse((obj) => {
    if (obj.geometry && !geoCache.has(obj.geometry.uuid)) {
      /* unique geos can stay; page session is short */
    }
  });
}

export function syncActor(actor) {
  actor.mesh.position.set(actor.pos.x, 0, actor.pos.z);
  actor.mesh.rotation.y = actor.facing;
}

export function updateActorVisual(actor, dt) {
  actor.animT += dt;
  syncActor(actor);
  if (actor.state === "dunk") {
    const p = Math.min(1, actor.stateT / 0.45);
    actor.lift = Math.sin(p * Math.PI) * 2.7;
  } else actor.lift = Math.max(0, (actor.lift || 0) - dt * 8);
  actor.mesh.position.y = actor.lift || 0;
  if (actor.cele) {
    actor.celeT += dt;
    if (actor.celeT > 1.2) actor.cele = null;
  }
  const { legL, legR, armL, armR, torso } = actor.pivots;
  const moving = actor.moving > 0 && actor.frozen <= 0;
  const freq = actor.state === "dribble" ? 9 : 8;
  const swing = moving ? Math.sin(actor.animT * freq) * 0.55 : Math.sin(actor.animT * 1.6) * 0.04;
  legL.rotation.x = swing;
  legR.rotation.x = -swing;
  const bob = moving ? Math.abs(Math.sin(actor.animT * freq)) * 0.06 : Math.sin(actor.animT * 2) * 0.02;
  torso.position.y = actor.baseTorso + bob;

  let arm = -0.15;
  if (actor.state === "gather") arm = -0.4 - Math.min(1, actor.stateT / 0.16) * 1.15;
  else if (actor.state === "shoot") arm = -1.7 + Math.min(1, actor.stateT / 0.25) * 0.35;
  else if (actor.state === "fake" || actor.state === "hesi") {
    const k = actor.stateT < 0.16 ? actor.stateT / 0.16 : 1 - (actor.stateT - 0.16) / 0.28;
    arm = -0.25 - Math.max(0, k) * 1.25;
  } else if (actor.state === "spin" || actor.state === "euro") arm = -0.8;
  else if (actor.state === "step") arm = -0.35;
  else if (actor.state === "behind" || actor.state === "legs" || actor.state === "cross") arm = -0.55;
  else if (actor.state === "dunk") arm = -2.5;
  else if (actor.state === "block") arm = -2.35;
  else if (actor.state === "steal") arm = -0.9;
  else if (actor.state === "stumble") arm = 0.4;
  else if (actor.state === "dribble") arm = -0.45 + Math.sin(actor.animT * 9) * 0.25;
  else if (actor.state === "run") arm = swing * 0.8;

  if (actor.cele === "night") {
    armL.rotation.x = -2.4;
    armR.rotation.x = -2.4;
    armL.rotation.z = 0.9;
    armR.rotation.z = -0.9;
  } else if (actor.cele === "silencer") {
    armR.rotation.x = -1.5;
    armL.rotation.x = -0.2;
    armR.rotation.z = -0.2;
  } else if (actor.cele === "ice") {
    armL.rotation.x = -0.6;
    armR.rotation.x = -0.6;
    armL.rotation.z = 1.1;
    armR.rotation.z = -1.1;
  } else if (actor.cele === "bow") {
    torso.rotation.x = 0.7;
    armL.rotation.x = 0.4;
    armR.rotation.x = 0.4;
  } else if (actor.cele === "roof") {
    armL.rotation.x = -2.7;
    armR.rotation.x = -2.7;
    armL.rotation.z = 0.35;
    armR.rotation.z = -0.35;
  } else if (actor.cele === "heart") {
    armR.rotation.x = -1.2;
    armR.rotation.z = -0.4;
    armL.rotation.x = -0.3;
  } else if (actor.state === "block" || actor.state === "gather" || actor.state === "shoot" || actor.state === "fake" || actor.state === "dunk" || actor.state === "hesi") {
    armL.rotation.x = arm;
    armR.rotation.x = arm;
    armL.rotation.z = actor.state === "dunk" ? 0.25 : 0.15;
    armR.rotation.z = actor.state === "dunk" ? -0.25 : -0.15;
  } else {
    const ballArm = actor.handSide > 0 ? armR : armL;
    const offArm = actor.handSide > 0 ? armL : armR;
    ballArm.rotation.x = arm;
    offArm.rotation.x = actor.state === "run" ? -swing * 0.8 : -0.2;
    armL.rotation.z = 0.08;
    armR.rotation.z = -0.08;
  }

  if (actor.state === "cross" || actor.state === "behind" || actor.state === "spin") {
    torso.rotation.z = actor.handSide * (actor.state === "spin" ? 0.35 : 0.22);
    torso.rotation.y = actor.state === "spin" ? actor.stateT * 6 : 0;
  } else if (actor.cele !== "bow") {
    torso.rotation.x *= 0.6;
    torso.rotation.y *= 0.5;
  }
  if (actor.stumble > 0 && !actor.cele) {
    torso.rotation.z = Math.sin(actor.animT * 18) * 0.12;
  } else {
    torso.rotation.z *= 0.8;
  }
}

export function dribblePoint(actor, time) {
  const side = actor.handSide || 1;
  const yaw = actor.facing;
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const bounce = Math.abs(Math.sin(time * 7.2));
  const y = 0.4 + Math.pow(bounce, 0.8) * Math.min(3.2, actor.data.height * 0.48);
  const reach = actor.data.height * 0.1;
  return {
    x: actor.pos.x + rx * side * reach + fx * 0.46,
    y,
    z: actor.pos.z + rz * side * reach + fz * 0.46,
  };
}

export function gatherPoint(actor) {
  const k = Math.min(1, (actor.stateT || 0) / 0.18);
  const low = dribblePoint(actor, 0.35);
  const fx = Math.sin(actor.facing);
  const fz = Math.cos(actor.facing);
  const highY = actor.data.height * 0.9;
  return {
    x: low.x + (actor.pos.x + fx * 0.62 - low.x) * k,
    y: low.y + (highY - low.y) * k,
    z: low.z + (actor.pos.z + fz * 0.62 - low.z) * k,
  };
}

export function releasePoint(actor) {
  const fx = Math.sin(actor.facing);
  const fz = Math.cos(actor.facing);
  return {
    x: actor.pos.x + fx * 0.75,
    y: actor.data.height * 0.95,
    z: actor.pos.z + fz * 0.75,
  };
}
