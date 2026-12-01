import * as THREE from "three";
import { HOOPS, contestPoints, contestRacks } from "./courtgeom.js";
import { playerById, playersByShot, teamOf } from "./data.js";
import {
  contestCpuOffset,
  greenHalfWidth,
  hideMeter,
  isMake,
  judgeTiming,
  outcomeLabel,
  resolveOutcome,
  startMeter,
  tickMeter,
} from "./rating.js";
import { buildFlight } from "./shots.js";
import { releasePoint, spawnActor, updateActorVisual } from "./actors.js";
import { clamp } from "./math.js";
import { startCele, celeName } from "./moves.js";

const HOOP = HOOPS[0];
const RACKS = contestRacks(HOOP);

function readBest() {
  try {
    return Number(localStorage.getItem("hoop-district-best") || 0) || 0;
  } catch {
    return 0;
  }
}

function writeBest(n) {
  try {
    localStorage.setItem("hoop-district-best", String(n));
  } catch {
    /* private mode */
  }
}

function pickField(humanId) {
  const sorted = playersByShot();
  const high = sorted.find((p) => p.id !== humanId && p.shoot >= 90);
  const mid = sorted.find((p) => p.id !== humanId && p.shoot >= 72 && p.shoot <= 86);
  const low = [...sorted].reverse().find((p) => p.id !== humanId && p.shoot <= 64);
  return [high, mid, low].filter(Boolean);
}

export class ContestMode {
  enter(game) {
    this.game = game;
    this.phase = "select";
    this.preview = 0;
    this.selected = playersByShot()[0];
    this.actor = null;
    this.score = 0;
    this.rack = 0;
    this.ballIndex = 0;
    this.makes = [null, null, null, null, null];
    this.sheet = [];
    this.cpus = [];
    this.cpuScores = [];
    this.cpuLines = [];
    this.cpu = 0;
    this.wait = 0;
    this.best = readBest();
    this.cpuTurn = false;
    this.rackMeshes = [];
    game.input.state.allowCourtShoot = false;
    game.ui.hideMeter();
    game.ui.clearHud();
    game.ui.mountTouch("none");
    this.showSelect();
    this.pose(this.selected, RACKS[2], true);
  }

  exit() {
    this.clearActor();
    this.clearRackProps();
    hideMeter({});
    this.game.ui.hideMeter();
    this.game.ui.clearHud();
    this.game.ui.mountTouch("none");
    this.game.ui.clearMenu();
    this.game.ball.give(null);
  }

  togglePause() {
    if (this.phase === "select" || this.phase === "results") return;
    const game = this.game;
    game.paused = !game.paused;
    if (game.paused) {
      game.ui.showOverlay(
        `<h2>Paused</h2><p>${this.selected.name} · ${this.score} points</p>
         <div class="row-btns"><button type="button" class="text-btn gold" id="resume">Resume</button>
         <button type="button" class="text-btn ghost" id="quit">Menu</button></div>`,
        (root) => {
          root.querySelector("#resume").onclick = () => this.togglePause();
          root.querySelector("#quit").onclick = () => game.goMenu();
        }
      );
    } else game.ui.hideOverlay();
  }

  showSelect() {
    const game = this.game;
    game.ui.showContestSelect({
      players: playersByShot(),
      selectedId: this.selected.id,
      best: this.best,
      onPick: (id) => {
        this.selected = playerById(id);
        this.pose(this.selected, RACKS[2], true);
        this.showSelect();
      },
      onStart: () => this.begin(),
      onBack: () => game.goMenu(),
    });
  }

  begin() {
    const game = this.game;
    this.cpuTurn = false;
    this._framed = false;
    this.cpus = pickField(this.selected.id);
    this.cpuScores = this.cpus.map(() => 0);
    this.cpuLines = this.cpus.map(() => []);
    this.score = 0;
    this.rack = 0;
    this.ballIndex = 0;
    this.sheet = [];
    this.phase = "intro";
    this.wait = 0.7;
    game.ui.clearMenu();
    game.ui.mountContestHud((action) => this.onUi(action));
    game.ui.mountTouch("contest");
    game.input.state.allowCourtShoot = true;
    game.audio.click();
    this.pose(this.selected, RACKS[0], true);
    this.buildRackProps();
    this.syncHud();
    game.ui.callout(RACKS[0].name.toUpperCase(), "info");
  }

  onUi(action) {
    if (action === "pause") this.togglePause();
    if (action === "skip") this.skipField();
  }

  pose(player, spot, human) {
    this.clearActor();
    const team = teamOf(player);
    this.actor = spawnActor(this.game.world, player, team, { x: spot.x, y: 0, z: spot.z }, { isHuman: human, facing: 0 });
    this.actor.isHuman = human;
    this.actor.data = player;
    const dx = HOOP.x - spot.x;
    const dz = HOOP.z - spot.z;
    this.actor.facing = Math.atan2(dx, dz);
    this.actor.state = "dribble";
    this.actor.moving = 1;
    this.game.ball.setMoney(false);
    this.game.ball.give(this.actor);
    this.placeRack(spot);
  }

  buildRackProps() {
    this.clearRackProps();
    const gold = new THREE.MeshStandardMaterial({ color: 0xf0c14a, roughness: 0.35, metalness: 0.3, emissive: 0x8a6410, emissiveIntensity: 0.35 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xe25a16, roughness: 0.45 });
    this.rackGroup = new THREE.Group();
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.7), new THREE.MeshStandardMaterial({ color: 0x8d97a3, metalness: 0.4, roughness: 0.4 }));
    rail.position.y = 0.55;
    this.rackGroup.add(rail);
    this.rackMeshes = [];
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), i === 4 ? gold : orange);
      mesh.position.set(-1.6 + i * 0.8, 0.95, 0);
      mesh.castShadow = true;
      this.rackGroup.add(mesh);
      this.rackMeshes.push(mesh);
    }
    this.game.world.scene.add(this.rackGroup);
  }

  placeRack(spot) {
    if (!this.rackGroup) return;
    const dx = HOOP.x - spot.x;
    const dz = HOOP.z - spot.z;
    const len = Math.hypot(dx, dz) || 1;
    const rx = -dz / len;
    const rz = dx / len;
    this.rackGroup.position.set(spot.x + rx * 2.3, 0, spot.z + rz * 2.3);
    this.rackGroup.lookAt(spot.x, 0, spot.z);
  }

  refreshRackBalls() {
    this.rackMeshes.forEach((mesh, i) => {
      mesh.visible = i > this.ballIndex;
    });
  }

  clearRackProps() {
    if (this.rackGroup) this.game.world.scene.remove(this.rackGroup);
    this.rackGroup = null;
    this.rackMeshes = [];
  }

  clearActor() {
    if (this.actor) {
      this.game.world.scene.remove(this.actor.mesh);
      this.actor = null;
    }
  }

  update(dt) {
    const game = this.game;
    if (this.phase === "select") {
      this.preview += dt / 0.95;
      const loop = this.preview % 2;
      const cursor = loop < 1 ? loop : 2 - loop;
      game.ui.paintSheet(this.selected, cursor);
      this.stepActor(dt);
      this.game.ball.update(dt);
      this.frame(true);
      return;
    }

    const fast = this.phase.startsWith("cpu") && this.phase !== "cpu-intro";
    const step = fast ? dt * 3.15 : dt;

    if (this.phase === "intro") {
      this.wait -= dt;
      if (this.wait <= 0) this.phase = "ready";
    } else if (this.phase === "gap") {
      this.wait -= step;
      if (this.wait <= 0) this.phase = this.cpuTurn ? "cpu-ready" : "ready";
    } else if (this.phase === "move") {
      this.moveT += step;
      const t = Math.min(1, this.moveT / 0.7);
      const a = this.moveFrom;
      const b = this.moveTo;
      this.actor.pos.x = a.x + (b.x - a.x) * t;
      this.actor.pos.z = a.z + (b.z - a.z) * t;
      this.actor.facing = Math.atan2(HOOP.x - this.actor.pos.x, HOOP.z - this.actor.pos.z);
      this.placeRack(this.actor.pos);
      if (t >= 1) {
        this.phase = this.cpuTurn ? "cpu-ready" : "intro";
        this.wait = this.cpuTurn ? 0.15 : 0.45;
        if (!this.cpuTurn) game.ui.callout(RACKS[this.rack].name.toUpperCase(), "info");
      }
    } else if (this.phase === "ready" || this.phase === "aim" || this.phase === "cpu-ready" || this.phase === "cpu-aim") {
      this.aim(step);
    } else if (this.phase === "flight" || this.phase === "cpu-flight") {
      /* ball callback advances */
    } else if (this.phase === "cpu-intro") {
      this.wait -= dt;
      if (this.wait <= 0) this.startCpuRack(true);
    }

    this.stepActor(fast ? step : dt);
    game.ball.update(fast ? step : dt);
    this.refreshRackBalls();
    this.frame(false);
    if (this.phase !== "results") this.syncHud();
    this.syncMeter();
  }

  aim(dt) {
    const game = this.game;
    const input = game.input.state;
    const aiming = this.phase === "aim" || this.phase === "cpu-aim";
    const ready = this.phase === "ready" || this.phase === "cpu-ready";
    if (ready) {
      const auto = this.cpuTurn;
      if (auto || input.shootPressed || input.shootHeld) {
        const half = greenHalfWidth(this.actor.data.shoot);
        const speed = this.ballIndex === 4 ? 1.15 : 1;
        const cpuTarget = auto
          ? clamp(0.5 + contestCpuOffset(this.actor.data.shoot, this.ballIndex === 4), 0.03, 0.97)
          : null;
        startMeter(game.meter, this.actor, half, speed, cpuTarget);
        game.meter.name = this.actor.data.name;
        game.meter.rating = this.actor.data.shoot;
        this.actor.gathering = true;
        this.actor.state = "gather";
        this.actor.stateT = 0;
        this.phase = auto ? "cpu-aim" : "aim";
        game.ball.setMoney(this.ballIndex === 4);
      }
    }
    if (this.phase === "aim" || this.phase === "cpu-aim") {
      const ev = tickMeter(game.meter, dt);
      this.actor.state = "gather";
      this.actor.gathering = true;
      const release = ev === "cpu-release" || (this.phase === "aim" && input.shootReleased);
      if (release) {
        if (this.phase === "aim" && game.meter.age < 0.11) {
          game.meter.active = false;
          this.actor.gathering = false;
          this.actor.state = "dribble";
          this.phase = "ready";
          game.ui.callout("HOLD IT", "info");
          return;
        }
        this.release();
      }
    }
    if (!aiming && ready) {
      /* idle */
    }
  }

  release() {
    const game = this.game;
    const meter = game.meter;
    const cursor = meter.cursor;
    const timing = cursor - 0.5;
    const grade = judgeTiming(cursor, meter.half);
    const outcome = resolveOutcome(grade, timing, 24);
    meter.grade = grade;
    meter.active = false;
    this.actor.gathering = false;
    this.actor.state = "shoot";
    this.actor.stateT = 0;
    const money = this.ballIndex === 4;
    const flight = buildFlight(releasePoint(this.actor), HOOP, outcome, this.actor.data.style, timing >= 0 ? 1 : -1);
    const made = isMake(outcome);
    this.pending = { grade, outcome, made, money };
    if (grade === "green") {
      game.ui.flash(money ? "gold" : "green");
      game.audio.green();
    } else if (!made) game.ui.flash("bad");
    game.ui.callout(outcomeLabel(outcome, grade, money), grade === "green" ? (money ? "gold" : "green") : made ? "info" : "bad");
    if (!this.cpuTurn && grade === "green") {
      startCele(this.actor);
      game.world.shake(0.45);
    }
    game.ball.setMoney(money);
    game.ball.launch(
      flight,
      () => this.finishShot(),
      (o) => this.onRim(o)
    );
    this.phase = this.cpuTurn ? "cpu-flight" : "flight";
  }

  onRim(outcome) {
    const game = this.game;
    if (outcome === "swish" || outcome === "rim-in") {
      game.audio.swish();
      game.audio.swell();
      game.world.pulseHoop(HOOP, this.pending.grade === "green" ? "green" : "make");
    } else if (outcome === "bank") {
      game.audio.bank();
      game.world.pulseHoop(HOOP, "bank");
    } else if (outcome === "rim-out" || outcome === "short" || outcome === "long") {
      game.audio.rim();
      game.world.shake(0.25);
    }
  }

  finishShot() {
    if (this.phase === "results" || this.phase === "select") return;
    const game = this.game;
    game.audio.bounce();
    const pts = contestPoints(this.ballIndex, this.pending.made);
    if (!this.cpuTurn) {
      this.score += pts;
      this.makes[this.ballIndex] = pts > 0;
    } else {
      this.cpuScores[this.cpu] += pts;
      this.cpuLines[this.cpu].push(pts);
    }
    this.ballIndex += 1;
    if (this.ballIndex >= 5) {
      if (!this.cpuTurn) this.sheet.push(this.makes.slice());
      this.ballIndex = 0;
      this.makes = [null, null, null, null, null];
      this.rack += 1;
      if (this.rack >= 5) {
        if (!this.cpuTurn) this.startField();
        else this.nextCpu();
        return;
      }
      this.gotoRack();
      return;
    }
    this.phase = "gap";
    this.wait = this.cpuTurn ? 0.12 : 0.38;
    this.actor.state = "dribble";
    game.ball.setMoney(false);
    game.ball.give(this.actor);
  }

  gotoRack() {
    const spot = RACKS[this.rack];
    this.moveFrom = { x: this.actor.pos.x, z: this.actor.pos.z };
    this.moveTo = { x: spot.x, z: spot.z };
    this.moveT = 0;
    this.phase = "move";
    this.actor.gathering = false;
    this.game.ball.give(this.actor);
  }

  startField() {
    this.cpuTurn = true;
    this.cpu = 0;
    this.phase = "cpu-intro";
    this.wait = 0.9;
    this.game.ui.callout(this.cpus[0].name.toUpperCase(), "info");
    this.game.input.state.allowCourtShoot = false;
  }

  startCpuRack(resetRack) {
    if (resetRack) {
      this.rack = 0;
      this.ballIndex = 0;
    }
    this.pose(this.cpus[this.cpu], RACKS[this.rack], false);
    this.phase = "cpu-ready";
  }

  nextCpu() {
    this.cpu += 1;
    if (this.cpu >= this.cpus.length) {
      this.results();
      return;
    }
    this.phase = "cpu-intro";
    this.wait = 0.7;
    this.game.ui.callout(this.cpus[this.cpu].name.toUpperCase(), "info");
  }

  skipField() {
    if (!this.cpuTurn || this.phase === "results") return;
    const ball = this.game.ball;
    ball.flight = null;
    ball.onDone = null;
    ball.onRim = null;
    this.game.meter.active = false;
    for (let i = this.cpu; i < this.cpus.length; i++) {
      const fromRack = i === this.cpu ? this.rack : 0;
      const fromBall = i === this.cpu ? this.ballIndex : 0;
      if (this.phase === "cpu-flight" && i === this.cpu) {
        /* current shot already pending; ignore and resim from next ball to avoid double count — drop pending by not adding */
      }
      let score = i === this.cpu ? this.cpuScores[i] : 0;
      const lines = i === this.cpu ? this.cpuLines[i].slice() : [];
      for (let r = fromRack; r < 5; r++) {
        const startB = r === fromRack ? fromBall : 0;
        for (let b = startB; b < 5; b++) {
          const cursor = clamp(0.5 + contestCpuOffset(this.cpus[i].shoot, b === 4), 0.02, 0.98);
          const grade = judgeTiming(cursor, greenHalfWidth(this.cpus[i].shoot));
          const outcome = resolveOutcome(grade, cursor - 0.5, 24);
          const pts = contestPoints(b, isMake(outcome));
          score += pts;
          lines.push(pts);
        }
      }
      this.cpuScores[i] = score;
      this.cpuLines[i] = lines;
    }
    this.results();
  }

  results() {
    this.phase = "results";
    this.cpuTurn = false;
    const game = this.game;
    game.ui.hideMeter();
    game.ui.mountTouch("none");
    if (this.score > this.best) {
      this.best = this.score;
      writeBest(this.score);
    }
    const rows = [
      { name: this.selected.name, score: this.score, me: true, shoot: this.selected.shoot },
      ...this.cpus.map((p, i) => ({ name: p.name, score: this.cpuScores[i], me: false, shoot: p.shoot })),
    ].sort((a, b) => b.score - a.score);
    const rackDots = this.sheet
      .map((row, i) => `<span>${RACKS[i].name.split(" ")[0]} ${row.map((n) => (n ? "●" : "○")).join("")}</span>`)
      .join("");
    game.ui.showOverlay(
      `<h2>${rows[0].me ? "You take the rack" : rows[0].name + " leads"}</h2>
       <p>Money balls were worth 2. Best saved on this device: ${this.best}.</p>
       <table class="board">${rows
         .map(
           (r) =>
             `<tr class="${r.me ? "me" : ""}"><td>${r.name}</td><td>SHOT ${r.shoot}</td><td>${r.score}</td></tr>`
         )
         .join("")}</table>
       <div class="racks">${rackDots}</div>
       <div class="row-btns">
         <button type="button" class="text-btn gold" id="again">Same shooter</button>
         <button type="button" class="text-btn ghost" id="menu">Menu</button>
       </div>`,
      (root) => {
        root.querySelector("#again").onclick = () => {
          game.ui.hideOverlay();
          this.begin();
        };
        root.querySelector("#menu").onclick = () => game.goMenu();
      }
    );
    game.audio.buzzer();
  }

  syncHud() {
    if (this.phase === "select" || this.phase === "results") return;
    const rack = Math.min(4, this.rack);
    const names = this.cpus
      .map((p, i) => `<div class="${i === this.cpu && this.cpuTurn ? "me" : ""}"><span>${p.name.split(" ")[0]}</span><span>${this.cpuTurn && i <= this.cpu ? this.cpuScores[i] : "—"}</span></div>`)
      .join("");
    this.game.ui.updateContestHud({
      score: this.score,
      rackLabel: `Rack ${Math.min(5, this.rack + 1)} / 5 · ${RACKS[rack].name}`,
      ball: this.ballIndex,
      makes: this.makes,
      money: this.ballIndex === 4 && this.rack < 5,
      fieldHtml: `<div class="me"><span>You</span><span>${this.score}</span></div>${names}`,
      skip: !!this.cpuTurn,
    });
    this.game.world.setBoard?.({
      left: "YOU",
      leftScore: this.score,
      right: "RACK",
      rightScore: Math.min(5, this.rack + 1),
      mid: "HD",
      clock: RACKS[rack].name.split(" ")[0],
      sub: "HOOP DISTRICT",
    });
  }

  syncMeter() {
    const meter = this.game.meter;
    const show = meter && (meter.active || meter.grade) && this.phase !== "results" && this.phase !== "select";
    if (!show) {
      this.game.ui.hideMeter();
      return;
    }
    this.game.ui.setMeter({
      show: true,
      name: this.actor?.data.name || "",
      rating: this.actor?.data.shoot || 0,
      half: meter.half,
      cursor: meter.cursor,
      grade: meter.active ? null : meter.grade,
      hint: meter.active ? "RELEASE IN THE GREEN" : windowHint(meter.grade),
    });
  }

  stepActor(dt) {
    if (!this.actor) return;
    this.actor.stateT += dt;
    if (this.actor.state === "shoot" && this.actor.stateT > 0.45) {
      this.actor.state = "dribble";
      this.actor.moving = 1;
    }
    updateActorVisual(this.actor, dt);
  }

  frame() {
    if (!this.actor) return;
    const s = this.actor.pos;
    const dx = s.x - HOOP.x;
    const dz = s.z - HOOP.z;
    const len = Math.hypot(dx, dz) || 1;
    const bx = dx / len;
    const bz = dz / len;
    const rx = -bz;
    const rz = bx;
    this.game.world.frameCamera(
      { x: s.x + bx * 12 + rx * 2.4, y: 7.4, z: s.z + bz * 12 + rz * 2.4 },
      { x: HOOP.x, y: 9.5, z: HOOP.z },
      0.016,
      !this._framed
    );
    this._framed = true;
  }
}

function windowHint(grade) {
  if (grade === "green") return "PERFECT RELEASE";
  if (grade === "near") return "CLOSE";
  if (grade === "off") return "OFF THE WINDOW";
  if (grade === "bad") return "MISTIMED";
  return "HOLD, THEN RELEASE IN THE GREEN";
}
