import * as THREE from "three";
import { dribblePoint, gatherPoint } from "./actors.js";
import { sampleFlight } from "./shots.js";

function ballTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#e25a16";
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = "#1a120e";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, 64);
  g.lineTo(256, 64);
  g.stroke();
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(128, 128);
  g.stroke();
  g.beginPath();
  g.arc(64, 64, 42, 0.4, Math.PI - 0.4);
  g.stroke();
  g.beginPath();
  g.arc(192, 64, 42, Math.PI + 0.4, Math.PI * 2 - 0.4);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBall(world) {
  const tex = ballTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.04 });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf0c14a,
    roughness: 0.32,
    metalness: 0.35,
    emissive: 0x8a6410,
    emissiveIntensity: 0.45,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.39, 28, 18), mat);
  mesh.castShadow = true;
  world.scene.add(mesh);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.045;
  world.scene.add(shadow);

  const ball = {
    mesh,
    pos: { x: 0, y: 1, z: 30 },
    holder: null,
    flight: null,
    onDone: null,
    onRim: null,
    money: false,
    spin: 0,
    time: 0,
    setMoney(v) {
      ball.money = v;
      mesh.material = v ? gold : mat;
    },
    give(actor) {
      ball.holder = actor;
      ball.flight = null;
      ball.onDone = null;
      ball.onRim = null;
    },
    drop() {
      ball.holder = null;
    },
    launch(flight, onDone, onRim) {
      ball.holder = null;
      ball.flight = { ...flight, t: 0, rimPlayed: false };
      ball.onDone = onDone || null;
      ball.onRim = onRim || null;
    },
    get flying() {
      return !!ball.flight;
    },
    update(dt) {
      ball.time += dt;
      if (ball.holder) {
        const p = ball.holder.gathering ? gatherPoint(ball.holder) : dribblePoint(ball.holder, ball.time);
        ball.pos.x = p.x;
        ball.pos.y = p.y;
        ball.pos.z = p.z;
        if (!ball.holder.gathering && Math.sin(ball.time * 7.2) > 0.97) {
          ball._bounceTick = (ball._bounceTick || 0) + 1;
        }
      } else if (ball.flight) {
        const f = ball.flight;
        const prev = f.t;
        f.t += dt / f.duration;
        if (f.rimT != null && !f.rimPlayed && prev < f.rimT && f.t >= f.rimT) {
          f.rimPlayed = true;
          if (ball.onRim) ball.onRim(f.outcome);
        }
        if (f.t >= 1) {
          ball.pos = sampleFlight(f, 1);
          const cb = ball.onDone;
          const outcome = f.outcome;
          ball.flight = null;
          ball.onDone = null;
          ball.onRim = null;
          if (cb) cb(outcome);
        } else {
          ball.pos = sampleFlight(f, f.t);
        }
      }
      mesh.position.set(ball.pos.x, ball.pos.y, ball.pos.z);
      ball.spin += dt * (ball.flight ? 11 : 7);
      mesh.rotation.x = ball.spin;
      mesh.rotation.z = ball.spin * 0.55;
      shadow.position.x = ball.pos.x;
      shadow.position.z = ball.pos.z;
      const lift = Math.min(1, Math.max(0, ball.pos.y / 12));
      shadow.scale.setScalar(1 + lift * 0.8);
      shadow.material.opacity = 0.33 * (1 - lift * 0.55);
    },
  };
  return ball;
}
