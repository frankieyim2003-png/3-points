import * as THREE from "three";
import { ARC_R, CORNER, COURT_L, COURT_W, HOOPS } from "./courtgeom.js";
import { paintMark } from "./marks.js";

function addCrowd(scene) {
  const seats = [];
  for (const sign of [-1, 1]) {
    for (let row = 0; row < 7; row++) {
      const x = sign * (30.5 + row * 5.2);
      const y = 2.15 + row * 1.85;
      for (let z = 1.5; z < 92.5; z += 1.15) seats.push([x, y, z + (row % 2) * 0.25]);
    }
  }
  for (const end of [0, 1]) {
    const base = end === 0 ? -15 : COURT_L + 15;
    for (let row = 0; row < 5; row++) {
      const z = base + (end === 0 ? -1 : 1) * row * 4.6;
      const y = 2.05 + row * 1.75;
      for (let x = -38; x <= 38; x += 1.15) seats.push([x, y, z]);
    }
  }
  const n = seats.length;
  const bodies = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.7, 1.05, 0.42),
    new THREE.MeshStandardMaterial({ roughness: 0.75 }),
    n
  );
  const heads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.26, 8, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.65 }),
    n
  );
  const shirts = [0x0e4f58, 0x7a2430, 0x1b3a62, 0x243628, 0x3d3422, 0x141820, 0x5a4030, 0x12343a];
  const skins = [0xd7a882, 0x8d5a3c, 0xc48a62, 0x4a2c22, 0xf0d0b0, 0x6b3a2a, 0xe8c4a4];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const [x, y, z] = seats[i];
    const h = 0.85 + (i % 5) * 0.05;
    dummy.position.set(x, y, z);
    dummy.scale.set(0.9 + (i % 3) * 0.06, h, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    bodies.setColorAt(i, new THREE.Color(shirts[i % shirts.length]));
    dummy.position.set(x, y + 0.62 * h, z);
    dummy.scale.setScalar(0.85 + (i % 4) * 0.06);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    heads.setColorAt(i, new THREE.Color(skins[i % skins.length]));
  }
  scene.add(bodies);
  scene.add(heads);
}

function crowdTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#141820";
  g.fillRect(0, 0, 512, 128);
  const shirts = ["#0e4f58", "#7a2430", "#1b3a62", "#243628", "#3d3422", "#10141c", "#5a4030", "#12343a", "#4a3048"];
  const skins = ["#e0b090", "#8d5a3c", "#c48a62", "#4a2c22", "#f0d0b0", "#6b3a2a"];
  const cols = 16;
  const rows = 3;
  const cw = 512 / cols;
  const rh = 128 / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw + (row % 2) * 6;
      const y = row * rh;
      const shirt = shirts[(col * 3 + row) % shirts.length];
      const skin = skins[(col + row * 2) % skins.length];
      g.fillStyle = shirt;
      g.fillRect(x + 6, y + rh * 0.42, cw - 14, rh * 0.5);
      g.fillStyle = skin;
      g.beginPath();
      g.arc(x + cw / 2, y + rh * 0.28, rh * 0.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeScoreboard(scene) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 280;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), mat);
  face.position.z = 0.22;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), mat);
  back.rotation.y = Math.PI;
  back.position.z = -0.22;
  const group = new THREE.Group();
  group.add(face);
  group.add(back);
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(12.5, 5.6, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x12161c, metalness: 0.45, roughness: 0.4 })
  );
  group.add(shell);
  group.position.set(0, 27, COURT_L / 2);
  scene.add(group);
  const ctx = canvas.getContext("2d");
  function paint(info) {
    ctx.fillStyle = "#10151c";
    ctx.fillRect(0, 0, 640, 280);
    ctx.strokeStyle = "#1aa6a0";
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 624, 264);
    ctx.fillStyle = "#e8c56a";
    ctx.font = "700 28px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(info.left || "HOME", 150, 70);
    ctx.fillText(info.right || "AWAY", 490, 70);
    ctx.fillStyle = "#f4f7fb";
    ctx.font = "900 84px Arial Black, Impact, sans-serif";
    ctx.fillText(String(info.leftScore ?? 0), 150, 175);
    ctx.fillText(String(info.rightScore ?? 0), 490, 175);
    ctx.fillStyle = "#1aa6a0";
    ctx.font = "800 36px Arial, sans-serif";
    ctx.fillText(info.mid || "HD", 320, 90);
    ctx.fillStyle = "#f4efe2";
    ctx.font = "800 42px Arial, sans-serif";
    ctx.fillText(info.clock || "HOOP DISTRICT", 320, 175);
    ctx.fillStyle = "#8aa";
    ctx.font = "700 22px Arial, sans-serif";
    ctx.fillText(info.sub || "", 320, 230);
    tex.needsUpdate = true;
  }
  paint({});
  return { paint };
}

function addBeams(scene) {
  const spots = [
    [0, 28, 0xfff4dd],
    [-14, 18, 0xd7fff8],
    [14, 18, 0xfff4dd],
    [-14, 70, 0xffe7c4],
    [14, 70, 0xd7fff8],
    [0, 58, 0xfff6e4],
  ];
  for (const [x, z, color] of spots) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    cone.position.set(x, 34, z);
    scene.add(cone);
    const spot = new THREE.SpotLight(color, 18, 90, 0.5, 0.55, 1);
    spot.position.set(x, 38, z);
    spot.target.position.set(x * 0.15, 0, z);
    scene.add(spot);
    scene.add(spot.target);
  }
}

function woodTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#c4894b";
  g.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 28) {
    g.fillStyle = x % 56 === 0 ? "#b47d3c" : "#d09a55";
    g.fillRect(x, 0, 26, 512);
    g.strokeStyle = "rgba(80, 40, 16, 0.13)";
    g.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(x + 4, i * 86);
      g.bezierCurveTo(x + 18, i * 86 + 30, x + 6, i * 86 + 50, x + 16, i * 86 + 86);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function hdPlateTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 80;
  const g = c.getContext("2d");
  g.fillStyle = "#0c3e46";
  g.fillRect(0, 0, 128, 80);
  g.strokeStyle = "#e8c56a";
  g.lineWidth = 6;
  g.strokeRect(6, 6, 116, 68);
  g.fillStyle = "#f4efe2";
  g.font = "900 42px Arial Black, Impact, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("HD", 64, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function logoTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = "#0c3e46";
  g.beginPath();
  g.arc(128, 128, 118, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#e8c56a";
  g.lineWidth = 10;
  g.beginPath();
  g.arc(128, 128, 100, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "#f4efe2";
  g.lineWidth = 8;
  g.beginPath();
  g.arc(128, 150, 46, Math.PI * 1.15, Math.PI * 1.85);
  g.stroke();
  g.fillStyle = "#e8c56a";
  g.fillRect(122, 78, 12, 28);
  g.font = "900 54px Arial Black, Impact, sans-serif";
  g.fillStyle = "#f6f1e4";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("HD", 128, 168);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addLine(scene, mat, x1, z1, x2, z2, width = 0.16) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  if (length < 0.02) return;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.02, length), mat);
  mesh.position.set((x1 + x2) / 2, 0.035, (z1 + z2) / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function addPolyline(scene, mat, pts, width) {
  for (let i = 0; i < pts.length - 1; i++) addLine(scene, mat, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z, width);
}

function addArc(scene, mat, cx, cz, r, a0, a1, width, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = a0 + ((a1 - a0) * i) / steps;
    pts.push({ x: cx + Math.cos(t) * r, z: cz + Math.sin(t) * r });
  }
  addPolyline(scene, mat, pts, width);
}

function buildHoop(scene, hoop, materials) {
  const group = new THREE.Group();
  const boardZ = hoop.z - hoop.dir * 1.22;
  const poleZ = hoop.z - hoop.dir * 3.5;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 12.2, 10), materials.pole);
  pole.position.set(0, 6.1, poleZ);
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, Math.abs(boardZ - poleZ)), materials.pole);
  arm.position.set(0, 11.6, (boardZ + poleZ) / 2);
  group.add(arm);

  const board = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 0.12), materials.glass);
  board.position.set(0, 12.05, boardZ);
  group.add(board);

  const frameMat = materials.frame;
  const frame = [
    [6.15, 0.12, 0.16, 0, 13.8],
    [6.15, 0.12, 0.16, 0, 10.3],
    [0.12, 3.5, 0.16, -3, 12.05],
    [0.12, 3.5, 0.16, 3, 12.05],
  ];
  for (const [w, h, d, x, y] of frame) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
    m.position.set(x, y, boardZ + hoop.dir * 0.02);
    group.add(m);
  }
  const square = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.25, 0.04), materials.square);
  square.position.set(0, 11.55, boardZ + hoop.dir * 0.08);
  group.add(square);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.055, 10, 28), materials.rim);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 10, hoop.z);
  rim.castShadow = true;
  group.add(rim);

  const net = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.38, 0.78, 12, 1, true),
    materials.net
  );
  net.position.set(0, 9.55, hoop.z);
  group.add(net);

  const brace = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.9), materials.pole);
  brace.position.set(0, 10.05, (hoop.z + boardZ) / 2);
  group.add(brace);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.7),
    new THREE.MeshBasicMaterial({ map: hdPlateTexture() })
  );
  plate.position.set(0.9, 7.2, poleZ + hoop.dir * 0.22);
  if (hoop.dir < 0) plate.rotation.y = Math.PI;
  group.add(plate);

  scene.add(group);
  return { spec: hoop, group, rim, net, pulse: 0, flash: 0 };
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x04060c, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060c);
  scene.fog = new THREE.Fog(0x04060c, 78, 190);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 380);
  camera.position.set(16, 26, 72);

  const hemi = new THREE.HemisphereLight(0xb7c9dc, 0x3a2418, 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d2, 2.55);
  sun.position.set(28, 46, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 130;
  sun.shadow.camera.left = -36;
  sun.shadow.camera.right = 36;
  sun.shadow.camera.top = 36;
  sun.shadow.camera.bottom = -36;
  sun.shadow.bias = -0.0012;
  scene.add(sun);
  scene.add(sun.target);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 180),
    new THREE.MeshStandardMaterial({ color: 0x24180f, roughness: 0.95 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, -0.04, COURT_L / 2);
  apron.receiveShadow = true;
  scene.add(apron);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT_W, COURT_L),
    new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.34, metalness: 0.18 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, COURT_L / 2);
  floor.receiveShadow = true;
  scene.add(floor);

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.55 });
  const paintMat = new THREE.MeshStandardMaterial({ color: 0x0e6f78, roughness: 0.42, metalness: 0.08 });

  const half = COURT_W / 2;
  addLine(scene, lineMat, -half, 0, half, 0, 0.18);
  addLine(scene, lineMat, -half, COURT_L, half, COURT_L, 0.18);
  addLine(scene, lineMat, -half, 0, -half, COURT_L, 0.18);
  addLine(scene, lineMat, half, 0, half, COURT_L, 0.18);
  addLine(scene, lineMat, -half, COURT_L / 2, half, COURT_L / 2, 0.18);
  addArc(scene, lineMat, 0, COURT_L / 2, 6, 0, Math.PI * 2, 0.14, 28);

  for (const hoop of HOOPS) {
    const ftZ = hoop.baseZ + hoop.dir * 19;
    const paint = new THREE.Mesh(new THREE.BoxGeometry(16, 0.012, 19), paintMat);
    paint.position.set(0, 0.012, (hoop.baseZ + ftZ) / 2);
    paint.receiveShadow = true;
    scene.add(paint);
    addLine(scene, lineMat, -8, hoop.baseZ, -8, ftZ, 0.14);
    addLine(scene, lineMat, 8, hoop.baseZ, 8, ftZ, 0.14);
    addLine(scene, lineMat, -8, ftZ, 8, ftZ, 0.14);
    addArc(scene, lineMat, 0, ftZ, 6, 0, Math.PI * 2, 0.12, 24);

    const joinZ = hoop.z + hoop.dir * Math.sqrt(ARC_R * ARC_R - CORNER * CORNER);
    const arcPts = [];
    for (let i = 0; i <= 36; i++) {
      const x = -CORNER + (CORNER * 2 * i) / 36;
      const dz = Math.sqrt(Math.max(0, ARC_R * ARC_R - x * x));
      arcPts.push({ x, z: hoop.z + hoop.dir * dz });
    }
    addPolyline(scene, lineMat, arcPts, 0.14);
    addLine(scene, lineMat, -CORNER, hoop.baseZ, -CORNER, joinZ, 0.14);
    addLine(scene, lineMat, CORNER, hoop.baseZ, CORNER, joinZ, 0.14);

    const mid = hoop.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    addArc(scene, lineMat, hoop.x, hoop.z, 4, mid - Math.PI / 2, mid + Math.PI / 2, 0.1, 16);
  }

  const logo = new THREE.Mesh(
    new THREE.CircleGeometry(3.3, 32),
    new THREE.MeshBasicMaterial({ map: logoTexture(), transparent: true })
  );
  logo.rotation.x = -Math.PI / 2;
  logo.position.set(0, 0.04, COURT_L / 2);
  scene.add(logo);

  const crowdMat = new THREE.MeshStandardMaterial({ map: crowdTexture(), roughness: 0.9 });
  addCrowd(scene);
  function bleachers(sign) {
    for (let i = 0; i < 6; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.3, 112), crowdMat);
      box.position.set(sign * (31 + i * 5.8), 1.15 + i * 2.05, COURT_L / 2);
      box.castShadow = true;
      box.receiveShadow = true;
      scene.add(box);
    }
  }
  bleachers(1);
  bleachers(-1);
  for (let end = 0; end < 2; end++) {
    const z = end === 0 ? -16 : COURT_L + 16;
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(86, 2.2, 6.2), crowdMat);
      box.position.set(0, 1.1 + i * 1.95, z + (end === 0 ? -1 : 1) * i * 5.4);
      scene.add(box);
    }
  }
  addBeams(scene);

  const materials = {
    pole: new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.55, roughness: 0.35 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xb7e4ff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.05,
      metalness: 0.05,
      emissive: 0x183040,
      emissiveIntensity: 0.25,
    }),
    frame: new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.4 }),
    square: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    rim: new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0x7a2a00,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.2,
    }),
    net: new THREE.MeshStandardMaterial({
      color: 0xf7f7f7,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      roughness: 0.8,
    }),
  };

  const hoops = HOOPS.map((h) => buildHoop(scene, h, materials));
  const board = makeScoreboard(scene);

  const look = new THREE.Vector3(0, 5, 40);
  const world = {
    THREE,
    scene,
    camera,
    renderer,
    hoops,
    sun,
    look,
    camReady: false,
    shakeT: 0,
    shakeAmt: 0,
    resize() {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      const pr = Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    },
    frameCamera(desired, target, dt, snap = false) {
      if (snap || !world.camReady) {
        camera.position.set(desired.x, desired.y, desired.z);
        look.set(target.x, target.y, target.z);
        world.camReady = true;
      } else {
        const k = 1 - Math.exp(-dt * 3.4);
        camera.position.x += (desired.x - camera.position.x) * k;
        camera.position.y += (desired.y - camera.position.y) * k;
        camera.position.z += (desired.z - camera.position.z) * k;
        look.x += (target.x - look.x) * k;
        look.y += (target.y - look.y) * k;
        look.z += (target.z - look.z) * k;
      }
      let sx = 0;
      let sy = 0;
      if (world.shakeT > 0) {
        world.shakeT = Math.max(0, world.shakeT - dt);
        const s = world.shakeAmt * (world.shakeT / 0.18);
        sx = (Math.random() - 0.5) * s;
        sy = (Math.random() - 0.5) * s * 0.6;
      }
      camera.lookAt(look.x, look.y, look.z);
      sun.position.set(look.x + 18, 42, look.z + 10);
      sun.target.position.set(look.x, 0, look.z);
      if (sx || sy) camera.position.x += sx;
      if (sy) camera.position.y += sy;
    },
    setBoard(info) {
      board.paint(info || {});
    },
    shake(amount) {
      world.shakeT = 0.18;
      world.shakeAmt = amount;
    },
    pulseHoop(hoop, kind) {
      const found = hoops.find((h) => h.spec.id === hoop.id) || hoops[0];
      found.pulse = 0.45;
      found.flash = kind === "green" ? 0.28 : 0.16;
      found.rim.material.emissive.set(kind === "green" ? 0x44ff88 : kind === "bank" ? 0xffcc66 : 0xff5533);
    },
    updateHoops(dt) {
      for (const h of hoops) {
        if (h.pulse > 0) {
          h.pulse = Math.max(0, h.pulse - dt);
          const k = h.pulse / 0.45;
          h.net.scale.set(1 - k * 0.18, 1.2 + k * 0.7, 1 - k * 0.18);
        } else {
          const wobble = 1 + Math.sin(performance.now() * 0.004 + h.spec.z) * 0.015;
          h.net.scale.set(1, wobble, 1);
        }
        if (h.flash > 0) {
          h.flash = Math.max(0, h.flash - dt);
          if (h.flash === 0) h.rim.material.emissive.set(0x7a2a00);
        }
      }
    },
    render() {
      renderer.render(scene, camera);
    },
  };

  world.resize();
  window.addEventListener("resize", () => world.resize());
  return world;
}

export function wishFromCamera(camera, moveX, moveY) {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  dir.y = 0;
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
  dir.normalize();
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  return {
    x: right.x * moveX + dir.x * moveY,
    z: right.z * moveX + dir.z * moveY,
  };
}

export { paintMark };
