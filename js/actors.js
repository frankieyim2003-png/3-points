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
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 256, 256);
  g.font = "900 168px Arial Black, Impact, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 18;
  g.strokeStyle = "rgba(8, 10, 14, 0.72)";
  g.strokeText(String(num), 128, 138);
  g.fillStyle = fill;
  g.fillText(String(num), 128, 138);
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

function headTexture(player) {
  const key = "headtex" + player.id;
  if (matCache.has(key)) return matCache.get(key);
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = player.skin;
  g.fillRect(0, 0, 512, 256);
  const shade = g.createLinearGradient(0, 0, 0, 256);
  shade.addColorStop(0, "rgba(255,244,230,0.28)");
  shade.addColorStop(0.42, "rgba(255,255,255,0)");
  shade.addColorStop(1, "rgba(90,40,24,0.28)");
  g.fillStyle = shade;
  g.fillRect(0, 0, 512, 256);
  const hair = player.hairColor || "#241812";
  if (player.hair !== "bald") {
    g.fillStyle = hair;
    g.fillRect(0, 0, 512, 70);
    g.fillRect(320, 28, 170, 200);
    g.fillRect(0, 36, 42, 170);
  } else {
    g.fillStyle = "rgba(255,255,255,0.16)";
    g.fillRect(0, 18, 512, 28);
  }
  const fx = 128;
  const grin = player.id.charCodeAt(0) % 2 === 0;
  g.strokeStyle = "#24160f";
  g.lineWidth = 6;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(fx - 40, 92);
  g.quadraticCurveTo(fx - 26, grin ? 84 : 98, fx - 12, 94);
  g.moveTo(fx + 12, 94);
  g.quadraticCurveTo(fx + 26, grin ? 84 : 98, fx + 40, 92);
  g.stroke();
  g.fillStyle = "#f6f3ee";
  g.beginPath();
  g.ellipse(fx - 24, 112, 15, 10, 0, 0, Math.PI * 2);
  g.ellipse(fx + 24, 112, 15, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#4a3218";
  g.beginPath();
  g.arc(fx - 22, 113, 6, 0, Math.PI * 2);
  g.arc(fx + 26, 113, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#14110e";
  g.beginPath();
  g.arc(fx - 21, 113, 3, 0, Math.PI * 2);
  g.arc(fx + 27, 113, 3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.fillRect(fx - 24, 110, 3, 3);
  g.fillRect(fx + 24, 110, 3, 3);
  g.strokeStyle = "rgba(70,36,24,0.7)";
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(fx + 2, 116);
  g.quadraticCurveTo(fx - 10, 142, fx - 2, 152);
  g.quadraticCurveTo(fx + 12, 148, fx + 8, 132);
  g.stroke();
  g.strokeStyle = "#8a3a48";
  g.lineWidth = 5;
  g.beginPath();
  if (grin) g.arc(fx, 164, 16, 0.12 * Math.PI, 0.88 * Math.PI);
  else {
    g.moveTo(fx - 14, 166);
    g.quadraticCurveTo(fx, 176, fx + 14, 166);
  }
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  matCache.set(key, tex);
  return tex;
}

function facePlaneTexture(player) {
  const key = "faceplane" + player.id;
  if (matCache.has(key)) return matCache.get(key);
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 128, 160);
  g.fillStyle = player.skin;
  g.beginPath();
  g.ellipse(64, 84, 52, 64, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f7f4ef";
  g.beginPath();
  g.ellipse(42, 74, 16, 11, 0, 0, Math.PI * 2);
  g.ellipse(86, 74, 16, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3d2918";
  g.beginPath();
  g.arc(44, 75, 6.5, 0, Math.PI * 2);
  g.arc(88, 75, 6.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#111";
  g.beginPath();
  g.arc(45, 75, 3.2, 0, Math.PI * 2);
  g.arc(89, 75, 3.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.fillRect(42, 72, 3, 3);
  g.fillRect(86, 72, 3, 3);
  g.strokeStyle = "#24160f";
  g.lineWidth = 5;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(26, 54);
  g.quadraticCurveTo(40, 46, 56, 54);
  g.moveTo(72, 54);
  g.quadraticCurveTo(88, 46, 102, 54);
  g.stroke();
  g.strokeStyle = "rgba(70,36,24,0.75)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(64, 70);
  g.quadraticCurveTo(54, 98, 62, 108);
  g.quadraticCurveTo(74, 104, 70, 88);
  g.stroke();
  g.strokeStyle = "#8a3a48";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(64, 122, 14, 0.12 * Math.PI, 0.88 * Math.PI);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  matCache.set(key, tex);
  return tex;
}

function addHair(head, player, headR) {
  const color = hexNum(player.hairColor || "#241812");
  const hairMat = mat("hair" + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0 }));
  const kind = player.hair;
  if (kind === "bald") return;
  const capR = headR * 1.04;
  if (kind === "fade" || kind === "crop" || kind === "short") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(capR, 16, 12, 0, Math.PI * 2, 0, kind === "fade" ? Math.PI * 0.48 : Math.PI * 0.62), hairMat);
    cap.position.set(0, headR * 0.12, -headR * (kind === "fade" ? 0.02 : 0.08));
    cap.scale.set(1.06, kind === "crop" ? 0.7 : 0.9, 1.12);
    head.add(cap);
    if (kind === "short") {
      const back = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.72, 12, 8), hairMat);
      back.position.set(0, headR * 0.05, -headR * 0.62);
      back.scale.set(1.1, 0.85, 0.7);
      head.add(back);
    }
    return;
  }
  if (kind === "curls") {
    const spots = [
      [0, 0.78, -0.05],
      [0.55, 0.48, 0.15],
      [-0.55, 0.48, 0.15],
      [0.48, 0.42, -0.5],
      [-0.48, 0.42, -0.5],
      [0, 0.28, -0.78],
      [0.72, 0.05, -0.15],
      [-0.72, 0.05, -0.15],
      [0, 0.9, -0.28],
      [0.28, 0.62, -0.55],
      [-0.28, 0.62, -0.55],
    ];
    for (const [x, y, z] of spots) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.4, 8, 7), hairMat);
      puff.position.set(x * headR, y * headR, z * headR);
      head.add(puff);
    }
    return;
  }
  if (kind === "bun") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(capR, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), hairMat);
    cap.position.set(0, headR * 0.08, -headR * 0.08);
    cap.scale.set(1.05, 0.82, 1.08);
    head.add(cap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.5, 12, 10), hairMat);
    bun.position.set(0, headR * 0.42, -headR * 0.92);
    head.add(bun);
    return;
  }
  if (kind === "braids") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(capR, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68), hairMat);
    cap.position.set(0, headR * 0.08, -headR * 0.06);
    head.add(cap);
    for (const side of [-1, 1]) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.13, headR * 0.15, headR * 1.85, 6), hairMat);
      braid.position.set(side * headR * 0.78, -headR * 0.85, -headR * 0.2);
      head.add(braid);
      const tie = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.16, 8, 6), hairMat);
      tie.position.set(side * headR * 0.78, -headR * 1.7, -headR * 0.2);
      head.add(tie);
    }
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
  const w = BUILD[player.build] || 1;
  const bulk = Math.max(0.96, 0.9 + (w - 0.84) * 0.55);
  const shoulder = 1.62 * bulk;
  const hip = H * 0.5;
  const torsoH = H * 0.3;
  const headR = H * 0.1;

  const root = new THREE.Group();
  const skin = mat(
    "skin" + player.skin,
    () => new THREE.MeshStandardMaterial({ color: hexNum(player.skin), roughness: 0.82, metalness: 0 })
  );
  const jersey = mat(
    "jer" + team.primary,
    () => new THREE.MeshStandardMaterial({ color: hexNum(team.primary), roughness: 0.72, metalness: 0.02 })
  );
  const shorts = mat(
    "sh" + team.primary,
    () => new THREE.MeshStandardMaterial({ color: darkenHex(team.primary, 0.18), roughness: 0.74 })
  );
  const shoe = mat("shoe" + team.accent, () => new THREE.MeshStandardMaterial({ color: hexNum(team.accent), roughness: 0.42, metalness: 0.08 }));
  const trim = mat("trim" + team.accent + "t", () => new THREE.MeshStandardMaterial({ color: hexNum(team.accent), roughness: 0.4 }));
  const soleMat = mat("sole", () => new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.6 }));
  const sockMat = mat("sock", () => new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.75 }));
  const midsole = mat("midsole", () => new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.5 }));

  function makeLeg(side) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.22 * bulk, hip, 0);
    const thighLen = H * 0.24;
    const thigh = capsule(0.3 * bulk, thighLen, skin);
    thigh.position.y = -thighLen * 0.46;
    hipPivot.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -thighLen;
    const joint = new THREE.Mesh(geo("knee" + bulk.toFixed(2), () => new THREE.SphereGeometry(0.14 * bulk, 10, 8)), skin);
    knee.add(joint);
    const calfLen = H * 0.22;
    const calf = capsule(0.2 * bulk, calfLen, skin);
    calf.position.y = -calfLen * 0.46;
    knee.add(calf);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * bulk, 0.13 * bulk, 0.18, 8), sockMat);
    sock.position.set(0, -calfLen + 0.16, 0.02);
    knee.add(sock);
    const shoeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42 * bulk, 0.16, 0.72), shoe);
    shoeMesh.position.set(0, -calfLen + 0.02, 0.12);
    shoeMesh.castShadow = true;
    knee.add(shoeMesh);
    const toe = new THREE.Mesh(geo("toe", () => new THREE.SphereGeometry(0.12, 8, 6)), shoe);
    toe.scale.set(bulk * 1.3, 0.7, 1.1);
    toe.position.set(0, -calfLen + 0.04, 0.42);
    knee.add(toe);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44 * bulk, 0.045, 0.46), midsole);
    stripe.position.set(0, -calfLen + 0.02, 0.12);
    knee.add(stripe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.46 * bulk, 0.07, 0.78), soleMat);
    sole.position.set(0, -calfLen - 0.08, 0.12);
    knee.add(sole);
    hipPivot.add(knee);
    root.add(hipPivot);
    return { hip: hipPivot, knee };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  const legL = leftLeg.hip;
  const legR = rightLeg.hip;

  const shortsMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15 * bulk, hip * 0.32, 0.62 * bulk), shorts);
  shortsMesh.position.set(0, hip - 0.08, 0);
  shortsMesh.castShadow = true;
  root.add(shortsMesh);
  const shortStripe = new THREE.Mesh(new THREE.BoxGeometry(0.07, hip * 0.28, 0.64 * bulk), trim);
  shortStripe.position.set(0.42 * bulk, hip - 0.06, 0);
  root.add(shortStripe);
  const shortStripeL = shortStripe.clone();
  shortStripeL.position.x = -0.42 * bulk;
  root.add(shortStripeL);
  const waistband = new THREE.Mesh(new THREE.BoxGeometry(1.18 * bulk, 0.1, 0.64 * bulk), trim);
  waistband.position.set(0, hip + hip * 0.06, 0);
  root.add(waistband);

  const torso = new THREE.Group();
  torso.position.set(0, hip + torsoH * 0.38, 0);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(shoulder, torsoH * 0.68, 0.58 * bulk), jersey);
  chest.position.y = torsoH * 0.14;
  chest.castShadow = true;
  torso.add(chest);
  const waist = new THREE.Mesh(new THREE.BoxGeometry(shoulder * 0.82, torsoH * 0.4, 0.5 * bulk), jersey);
  waist.position.y = -torsoH * 0.28;
  waist.castShadow = true;
  torso.add(waist);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, torsoH * 0.78, 0.6 * bulk), trim);
  stripe.position.set(shoulder * 0.46, 0.02, 0);
  torso.add(stripe);
  const stripeL = stripe.clone();
  stripeL.position.x = -shoulder * 0.46;
  torso.add(stripeL);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18 * bulk, 0.045, 6, 12), trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = torsoH * 0.46;
  torso.add(collar);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * bulk, 0.16 * bulk, 0.22, 8), skin);
  neck.position.y = torsoH * 0.52;
  torso.add(neck);

  const numMat = new THREE.MeshBasicMaterial({ map: numberTexture(player.num, team.ink || team.accent), transparent: true });
  const numFront = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), numMat);
  numFront.position.set(0.12, torsoH * 0.05, 0.31 * bulk);
  torso.add(numFront);
  const numBack = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), numMat);
  numBack.position.set(0, torsoH * 0.08, -0.31 * bulk);
  numBack.rotation.y = Math.PI;
  torso.add(numBack);
  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.32),
    new THREE.MeshBasicMaterial({ map: crestTexture(team), transparent: true })
  );
  crest.position.set(-shoulder * 0.28, torsoH * 0.28, 0.31 * bulk);
  torso.add(crest);
  root.add(torso);

  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * shoulder * 0.54, torsoH * 0.32, 0);
    const upperLen = H * 0.17;
    const upper = capsule(0.16 * bulk, upperLen, skin);
    upper.position.y = -upperLen * 0.42;
    pivot.add(upper);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * bulk, 0.15 * bulk, 0.28, 8), jersey);
    sleeve.position.y = -0.04;
    pivot.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.155 * bulk, 0.155 * bulk, 0.06, 8), trim);
    cuff.position.y = -0.16;
    pivot.add(cuff);
    const elbow = new THREE.Group();
    elbow.position.y = -upperLen;
    const foreLen = H * 0.15;
    const fore = capsule(0.12 * bulk, foreLen, skin);
    fore.position.y = -foreLen * 0.42;
    elbow.add(fore);
    const hand = new THREE.Mesh(geo("hand", () => new THREE.SphereGeometry(0.12, 8, 6)), skin);
    hand.scale.set(bulk, 0.75, 0.62);
    hand.position.set(0, -foreLen - 0.02, 0.02);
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
  head.position.set(0, torsoH * 0.52 + headR * 1.05, 0);
  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(headR, 24, 18),
    new THREE.MeshStandardMaterial({ map: headTexture(player), roughness: 0.72, metalness: 0 })
  );
  skull.scale.set(0.94, 1.08, 1);
  skull.castShadow = true;
  head.add(skull);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(headR * 1.7, headR * 2.05),
    new THREE.MeshBasicMaterial({ map: facePlaneTexture(player), transparent: true, depthWrite: false })
  );
  face.position.set(0, -headR * 0.08, headR * 0.78);
  head.add(face);
  const nose = new THREE.Mesh(geo("nose", () => new THREE.SphereGeometry(0.055, 8, 6)), skin);
  nose.scale.set(0.7, 0.85, 1.15);
  nose.position.set(0, -headR * 0.08, headR * 0.92);
  head.add(nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(geo("ear", () => new THREE.SphereGeometry(0.08, 8, 6)), skin);
    ear.scale.set(0.42, 0.9, 0.55);
    ear.position.set(side * headR * 0.98, -headR * 0.05, 0);
    head.add(ear);
  }
  addHair(head, player, headR);
  if (player.band) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.02, headR * 0.07, 8, 18), trim);
    band.rotation.x = Math.PI / 2;
    band.position.y = headR * 0.02;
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
