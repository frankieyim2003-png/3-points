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

function faceTexture(skinHex) {
  const key = "face" + skinHex;
  if (matCache.has(key)) return matCache.get(key);
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 128, 160);
  g.fillStyle = "#f6f3ee";
  g.beginPath();
  g.ellipse(40, 70, 16, 11, 0, 0, Math.PI * 2);
  g.ellipse(88, 70, 16, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3a2a22";
  g.beginPath();
  g.arc(42, 71, 6.5, 0, Math.PI * 2);
  g.arc(90, 71, 6.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#111";
  g.beginPath();
  g.arc(43, 71, 3.2, 0, Math.PI * 2);
  g.arc(91, 71, 3.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f8f8f8";
  g.fillRect(40, 68, 2, 2);
  g.fillRect(88, 68, 2, 2);
  g.fillStyle = "#2a211c";
  g.fillRect(24, 50, 26, 5);
  g.fillRect(78, 50, 26, 5);
  g.strokeStyle = "rgba(40, 20, 16, 0.55)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(64, 74);
  g.quadraticCurveTo(58, 96, 64, 102);
  g.quadraticCurveTo(72, 96, 64, 74);
  g.stroke();
  g.strokeStyle = "#7a3b48";
  g.lineWidth = 3.5;
  g.beginPath();
  g.arc(64, 118, 14, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  matCache.set(key, tex);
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

function capsule(radius, length, material) {
  const native = length * 0.45 + radius * 2;
  const mesh = new THREE.Mesh(geo("cap" + radius.toFixed(2), () => new THREE.CapsuleGeometry(radius, length * 0.45, 5, 8)), material);
  mesh.scale.y = length / native;
  mesh.castShadow = true;
  return mesh;
}

export function buildPlayerMesh(player, team) {
  const H = player.height;
  const k = H / 6.4;
  const w = BUILD[player.build] || 1;
  const shoulder = 1.45 * w;
  const hip = H * 0.52;
  const torsoH = H * 0.28;
  const headR = H * 0.092;

  const root = new THREE.Group();
  const skin = mat("skin" + player.skin, () => new THREE.MeshStandardMaterial({ color: hexNum(player.skin), roughness: 0.55 }));
  const jersey = mat("jer" + team.primary, () => new THREE.MeshStandardMaterial({ color: hexNum(team.primary), roughness: 0.62 }));
  const shorts = mat(
    "sh" + team.primary,
    () => new THREE.MeshStandardMaterial({ color: darkenHex(team.primary, 0.22), roughness: 0.7 })
  );
  const shoe = mat("shoe" + team.accent, () => new THREE.MeshStandardMaterial({ color: hexNum(team.accent), roughness: 0.4 }));
  const trim = mat("trim" + team.accent + "t", () => new THREE.MeshStandardMaterial({ color: hexNum(team.accent), roughness: 0.45 }));
  const soleMat = mat("sole", () => new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.55 }));

  function makeLeg(side) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.2 * w, hip, 0);
    const thighLen = H * 0.25;
    const thigh = capsule(0.24 * w, thighLen, skin);
    thigh.position.y = -thighLen * 0.48;
    hipPivot.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -thighLen;
    const joint = new THREE.Mesh(geo("knee", () => new THREE.SphereGeometry(0.12, 10, 8)), skin);
    joint.scale.set(w, 1, w);
    knee.add(joint);
    const calfLen = H * 0.23;
    const calf = capsule(0.16 * w, calfLen, skin);
    calf.position.y = -calfLen * 0.48;
    knee.add(calf);
    const shoeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34 * w, 0.12, 0.58), shoe);
    shoeMesh.position.set(0, -calfLen + 0.02, 0.1);
    shoeMesh.castShadow = true;
    knee.add(shoeMesh);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.36 * w, 0.05, 0.62), soleMat);
    sole.position.set(0, -calfLen - 0.05, 0.1);
    knee.add(sole);
    hipPivot.add(knee);
    root.add(hipPivot);
    return { hip: hipPivot, knee };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  const legL = leftLeg.hip;
  const legR = rightLeg.hip;

  const shortsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95 * w, hip * 0.22, 0.48 * w), shorts);
  shortsMesh.position.set(0, hip - 0.02, 0);
  shortsMesh.castShadow = true;
  root.add(shortsMesh);

  const torso = new THREE.Group();
  torso.position.set(0, hip + torsoH * 0.42, 0);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(shoulder, torsoH * 0.62, 0.5 * w), jersey);
  chest.position.y = torsoH * 0.16;
  chest.castShadow = true;
  torso.add(chest);
  const waist = new THREE.Mesh(new THREE.BoxGeometry(shoulder * 0.78, torsoH * 0.42, 0.4 * w), jersey);
  waist.position.y = -torsoH * 0.28;
  waist.castShadow = true;
  torso.add(waist);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, torsoH * 0.7, 0.52 * w), trim);
  stripe.position.set(shoulder * 0.42, 0.02, 0);
  torso.add(stripe);
  const stripeL = stripe.clone();
  stripeL.position.x = -shoulder * 0.42;
  torso.add(stripeL);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * w, 0.14 * w, 0.16, 8), skin);
  neck.position.y = torsoH * 0.5;
  torso.add(neck);

  const numMat = new THREE.MeshBasicMaterial({ map: numberTexture(player.num, team.accent), transparent: true });
  const numFront = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), numMat);
  numFront.position.set(0, torsoH * 0.12, 0.26 * w);
  torso.add(numFront);
  const numBack = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), numMat.clone());
  numBack.material.map = numMat.map;
  numBack.position.set(0, torsoH * 0.12, -0.26 * w);
  numBack.rotation.y = Math.PI;
  torso.add(numBack);
  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.26),
    new THREE.MeshBasicMaterial({ map: crestTexture(team), transparent: true })
  );
  crest.position.set(-shoulder * 0.22, torsoH * 0.28, 0.26 * w);
  torso.add(crest);
  root.add(torso);

  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * shoulder * 0.56, torsoH * 0.28, 0);
    const upperLen = H * 0.16;
    const upper = capsule(0.14 * w, upperLen, skin);
    upper.position.y = -upperLen * 0.45;
    pivot.add(upper);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * w, 0.11 * w, 0.16, 8), jersey);
    sleeve.position.y = -0.02;
    pivot.add(sleeve);
    const elbow = new THREE.Group();
    elbow.position.y = -upperLen;
    const foreLen = H * 0.15;
    const fore = capsule(0.11 * w, foreLen, skin);
    fore.position.y = -foreLen * 0.45;
    elbow.add(fore);
    const hand = new THREE.Mesh(geo("hand", () => new THREE.SphereGeometry(0.09, 8, 6)), skin);
    hand.scale.set(w, 0.8, 0.7);
    hand.position.y = -foreLen;
    elbow.add(hand);
    pivot.add(elbow);
    torso.add(pivot);
    return { pivot, elbow };
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const armL = leftArm.pivot;
  const armR = rightArm.pivot;

  const head = new THREE.Group();
  head.position.set(0, torsoH * 0.5 + headR * 0.95, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 16), skin);
  skull.scale.set(0.92, 1.05, 0.96);
  skull.castShadow = true;
  head.add(skull);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(headR * 1.55, headR * 1.85),
    new THREE.MeshBasicMaterial({ map: faceTexture(player.skin), transparent: true, depthWrite: false })
  );
  face.position.set(0, -headR * 0.02, headR * 0.9);
  head.add(face);
  const nose = new THREE.Mesh(geo("nose", () => new THREE.SphereGeometry(0.045, 6, 6)), skin);
  nose.scale.set(0.7, 0.8, 1.1);
  nose.position.set(0, -headR * 0.05, headR * 0.95);
  head.add(nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(geo("ear", () => new THREE.SphereGeometry(0.06, 6, 6)), skin);
    ear.scale.set(0.45, 0.8, 0.6);
    ear.position.set(side * headR * 0.95, -headR * 0.05, 0);
    head.add(ear);
  }
  addHair(head, player, k * (headR / 0.45));
  if (player.band) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.98, headR * 0.08, 6, 16), trim);
    band.rotation.x = Math.PI / 2;
    band.position.y = headR * 0.12;
    head.add(band);
  }
  torso.add(head);
  root.userData.joints = { kneeL: leftLeg.knee, kneeR: rightLeg.knee, elbowL: leftArm.elbow, elbowR: rightArm.elbow };

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.7 * w, 0.045, 6, 22),
    new THREE.MeshBasicMaterial({ color: hexNum(team.accent) })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  ring.visible = false;
  root.add(ring);

  return {
    root,
    pivots: {
      legL,
      legR,
      armL,
      armR,
      torso,
      head,
      kneeL: leftLeg.knee,
      kneeR: rightLeg.knee,
      elbowL: leftArm.elbow,
      elbowR: rightArm.elbow,
    },
    ring,
    baseTorso: torso.position.y,
  };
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
  if (actor.pivots.kneeL) {
    const bend = moving ? Math.max(0, -Math.sin(actor.animT * freq)) * 0.9 : 0.08;
    const bend2 = moving ? Math.max(0, Math.sin(actor.animT * freq)) * 0.9 : 0.08;
    actor.pivots.kneeL.rotation.x = bend;
    actor.pivots.kneeR.rotation.x = bend2;
    actor.pivots.elbowL.rotation.x = Math.abs(swing) * 0.8;
    actor.pivots.elbowR.rotation.x = Math.abs(swing) * 0.8;
  }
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
