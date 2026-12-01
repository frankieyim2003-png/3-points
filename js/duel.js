import { HALF_BOUNDS, HOOPS, basketPoints, duelOver } from "./courtgeom.js";
import { playerById, playersByShot } from "./data.js";
import { spawnActor, updateActorVisual } from "./actors.js";
import { teamOf } from "./data.js";
import {
  applyMove,
  beginGather,
  cancelGather,
  clampCourt,
  faceToward,
  fireShot,
  moveToward,
  separate,
  setLocomotion,
  tickBody,
  tryBlock,
  trySteal,
} from "./actions.js";
import { tickMeter } from "./rating.js";
import { wishFromCamera } from "./world.js";
import { outcomeLabel } from "./rating.js";
import { LOADOUT_MAX, applyLoadoutToggle, celeName, loadLoadout, loadoutCanStart, offenseButtons, pressedOffense, saveLoadout, skillKeyLegend, startCele, trySkill } from "./moves.js";

const HOOP = HOOPS[0];

export class DuelMode {
  enter(game) {
    this.game = game;
    this.phase = "select";
    this.preview = 0;
    this.youId = "leo";
    this.cpuId = "malik";
    this.focus = playerById(this.youId);
    this.players = [];
    this.scores = [0, 0];
    this.offense = 0;
    this.wait = 0;
    this.time = 0;
    this.think = 0;
    game.input.state.allowCourtShoot = false;
    game.ui.hideMeter();
    game.ui.clearHud();
    game.ui.mountTouch("none");
    this.showSelect();
    this.poseSelect();
  }

  exit() {
    for (const a of this.players) this.game.world.scene.remove(a.mesh);
    this.players = [];
    if (this.previewActor) this.game.world.scene.remove(this.previewActor.mesh);
    this.previewActor = null;
    this.game.ui.hideMeter();
    this.game.ui.clearHud();
    this.game.ui.mountTouch("none");
    this.game.ui.clearMenu();
    this.game.meter.active = false;
    this.game.meter.grade = null;
  }

  showSelect() {
    const players = playersByShot();
    this.game.ui.showDuelSelect({
      players,
      youId: this.youId,
      cpuId: this.cpuId,
      focus: this.focus,
      onYou: (id) => {
        if (id === this.cpuId) this.cpuId = this.youId;
        this.youId = id;
        this.focus = playerById(id);
        this.showSelect();
        this.poseSelect();
      },
      onCpu: (id) => {
        if (id === this.youId) this.youId = this.cpuId;
        this.cpuId = id;
        this.focus = playerById(id);
        this.showSelect();
        this.poseSelect();
      },
      onStart: () => this.openLoadout(),
      onBack: () => this.game.goMenu(),
    });
  }

  openLoadout() {
    this.phase = "loadout";
    if (!this.loadout) this.loadout = loadLoadout();
    this.paintLoadout();
  }

  paintLoadout(warn = false) {
    const count = this.loadout.length;
    const note =
      count > LOADOUT_MAX
        ? "Pick at most 4 skill moves."
        : count === 0
          ? "None equipped. You can still dunk, shoot, steal, and block."
          : count >= LOADOUT_MAX
            ? "Bag is full. Tap an equipped move to free a slot."
            : "Tap a move to add or remove it. Fewer than 4 is fine.";
    this.game.ui.showLoadout({
      confirmLabel: "Tip off",
      selected: this.loadout,
      note,
      warn: warn || count > LOADOUT_MAX,
      onToggle: (id) => {
        const result = applyLoadoutToggle(this.loadout, id);
        this.loadout = result.ids;
        this.paintLoadout(result.rejected);
      },
      onConfirm: () => {
        if (!loadoutCanStart(this.loadout)) {
          this.paintLoadout(true);
          return;
        }
        saveLoadout(this.loadout);
        this.begin();
      },
      onBack: () => {
        this.phase = "select";
        this.showSelect();
      },
    });
  }

  poseSelect() {
    if (this.previewActor) this.game.world.scene.remove(this.previewActor.mesh);
    const p = this.focus;
    const spot = { x: 0, z: HOOP.z + 24 };
    this.previewActor = spawnActor(this.game.world, p, teamOf(p), spot, { isHuman: true });
    this.previewActor.facing = Math.atan2(HOOP.x - spot.x, HOOP.z - spot.z);
    this.previewActor.state = "dribble";
    this.previewActor.moving = 1;
    this.game.ball.give(this.previewActor);
  }

  begin() {
    if (this.previewActor) {
      this.game.world.scene.remove(this.previewActor.mesh);
      this.previewActor = null;
    }
    const you = playerById(this.youId);
    const cpu = playerById(this.cpuId);
    const human = spawnActor(this.game.world, you, teamOf(you), { x: 0, z: HOOP.z + 30 }, { isHuman: true });
    const bot = spawnActor(this.game.world, cpu, teamOf(cpu), { x: 0, z: HOOP.z + 20 }, { isHuman: false });
    human.isHuman = true;
    bot.isHuman = false;
    this.players = [human, bot];
    this.scores = [0, 0];
    this.offense = 0;
    this.phase = "check";
    this.wait = 0.8;
    this.game.ui.clearMenu();
    this.game.ui.mountDuelHud(() => this.togglePause());
    this.game.ui.mountTouch("duel");
    this.game.input.state.allowCourtShoot = true;
    this.game.audio.whistle();
    this.resetSpots();
    this.game.ui.callout("CHECK BALL", "info");
  }

  togglePause() {
    if (this.phase === "select" || this.phase === "loadout" || this.phase === "over") return;
    const game = this.game;
    game.paused = !game.paused;
    if (game.paused) {
      game.ui.showOverlay(
        `<h2>Paused</h2><p>${this.scores[0]} – ${this.scores[1]} · first to 11, win by 2.</p>
         <div class="row-btns"><button type="button" class="text-btn gold" id="resume">Resume</button>
         <button type="button" class="text-btn ghost" id="quit">Menu</button></div>
         <p>Hold Shoot and release in the green. ${skillKeyLegend() ? skillKeyLegend() + ". " : ""}E steals, B blocks, N dunks in close.</p>`,
        (root) => {
          root.querySelector("#resume").onclick = () => this.togglePause();
          root.querySelector("#quit").onclick = () => game.goMenu();
        }
      );
    } else game.ui.hideOverlay();
  }

  resetSpots() {
    const off = this.players[this.offense];
    const def = this.players[1 - this.offense];
    off.pos.x = 0;
    off.pos.z = HOOP.z + 30;
    def.pos.x = 0;
    def.pos.z = HOOP.z + 18;
    off.facing = Math.atan2(0, HOOP.z - off.pos.z);
    def.facing = Math.atan2(0, off.pos.z - def.pos.z);
    off.frozen = 0;
    def.frozen = 0;
    off.stumble = 0;
    def.stumble = 0;
    off.gathering = false;
    def.gathering = false;
    this.game.meter.active = false;
    this.game.meter.grade = null;
    this.game.ball.setMoney(false);
    this.game.ball.give(off);
  }

  update(dt) {
    this.time += dt;
    if (this.phase === "select" || this.phase === "loadout") {
      this.preview += dt / 0.95;
      const loop = this.preview % 2;
      const cursor = loop < 1 ? loop : 2 - loop;
      this.game.ui.paintSheet(this.focus, cursor);
      if (this.previewActor) {
        this.previewActor.stateT += dt;
        updateActorVisual(this.previewActor, dt);
        this.game.ball.update(dt);
        this.frameSelect();
      }
      return;
    }

    const [human, cpu] = this.players;
    tickBody(human, dt);
    tickBody(cpu, dt);

    if (this.phase === "check") {
      this.wait -= dt;
      if (this.wait <= 0) this.phase = "play";
    } else if (this.phase === "play") {
      this.play(dt);
    }

    separate(this.players);
    clampCourt(human, HALF_BOUNDS);
    clampCourt(cpu, HALF_BOUNDS);
    const holder = this.game.ball.holder;
    setLocomotion(human, holder === human);
    setLocomotion(cpu, holder === cpu);
    updateActorVisual(human, dt);
    updateActorVisual(cpu, dt);
    human.ring.visible = true;
    cpu.ring.visible = false;
    this.game.ball.update(dt);
    this.framePlay(dt);
    this.syncHud();
    this.syncMeter();
  }

  play(dt) {
    const game = this.game;
    const input = game.input.state;
    const ball = game.ball;
    if (ball.flying || !ball.holder) return;
    const holder = ball.holder;
    const other = this.players[holder === this.players[0] ? 1 : 0];
    const human = this.players[0];
    const cpu = this.players[1];

    if (holder.isHuman) {
      const wish = wishFromCamera(game.world.camera, input.moveX, input.moveY);
      if (!holder.gathering) applyMove(holder, wish.x, wish.z, dt, input.sprint);
      if (holder.gathering) faceToward(holder, HOOP.x, HOOP.z, dt, 10);
      else if (holder.moving) faceToward(holder, holder.pos.x + wish.x, holder.pos.z + wish.z, dt, 10);
      else faceToward(holder, HOOP.x, HOOP.z, dt, 6);
      if ((input.shootPressed || input.shootHeld) && !game.meter.active && !holder.gathering) beginGather(holder, game.meter, [other], HOOP);
      if (input.shootReleased && game.meter.active && game.meter.shooter === holder) {
        if (game.meter.age < 0.11) {
          cancelGather(holder, game.meter);
          game.ui.callout("HOLD IT", "info");
        } else this.launch(holder);
      }
      const extra = offenseButtons(holder, other, input, HOOP);
      if (extra?.call) game.ui.callout(extra.call, extra.kind || "info");
      if (extra?.dunk) this.launchDunk(holder, extra.dunk);
    } else {
      this.cpuOffense(cpu, human, dt);
    }

    if (!other.isHuman) this.cpuDefense(other, holder, dt);
    if (other.isHuman) {
      const wish = wishFromCamera(game.world.camera, input.moveX, input.moveY);
      applyMove(other, wish.x, wish.z, dt, input.sprint);
      faceToward(other, holder.pos.x, holder.pos.z, dt, 9);
      if (input.actions.steal) {
        const r = trySteal(other, holder, ball.pos);
        if (r === "stolen") this.turnover(other, "STOLEN");
        else if (r === "whiff") game.ui.callout("REACH", "bad");
      }
      if (input.actions.block && (holder.gathering || holder.state === "shoot" || holder.state === "dunk")) {
        const r = tryBlock(other, holder, game.meter);
        if (r === "blocked") game.ui.callout("HANDS UP", "info");
      }
      if (pressedOffense(input)) game.ui.callout("NEED THE BALL", "info");
    }

    if (game.meter.active) {
      const ev = tickMeter(game.meter, dt);
      if (ev === "cpu-release") this.launch(game.meter.shooter);
    }
  }

  cpuOffense(cpu, human, dt) {
    if (cpu.gathering) {
      faceToward(cpu, HOOP.x, HOOP.z, dt, 10);
      return;
    }
    if (cpu.frozen > 0) return;
    const d = Math.hypot(cpu.pos.x - HOOP.x, cpu.pos.z - HOOP.z);
    const open = Math.hypot(cpu.pos.x - human.pos.x, cpu.pos.z - human.pos.z);
    const rating = cpu.data.shoot;
    const want3 = rating >= 86 && d > 21 && d < 26.5 && open > 7.2;
    const wantMid = rating >= 70 && d > 10 && d < 18 && open > 6.2;
    const wantLay = d < 6.4 && open > 2.3;
    if (want3 || wantMid || wantLay) {
      beginGather(cpu, this.game.meter, [human], HOOP);
      faceToward(cpu, HOOP.x, HOOP.z, dt, 12);
      return;
    }
    let target;
    if (rating >= 88 && d < 27) target = { x: Math.sin(this.time * 0.55) * 6, z: HOOP.z + 24.2 };
    else target = { x: Math.sin(this.time * 0.8) * 2.2, z: HOOP.z + 5.2 };
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.7;
      if (open < 5.4) {
        const mix = ["cross", "hesi", "spin", "step", "pump"];
        const r = trySkill(cpu, human, mix[Math.floor(Math.random() * mix.length)]);
        if (r.broke) this.game.ui.callout(r.broke, "bad");
      }
    }
    if (cpu.state !== "cross" && cpu.state !== "fake") moveToward(cpu, target, dt, open < 7);
    faceToward(cpu, HOOP.x, HOOP.z, dt, 7);
  }

  cpuDefense(cpu, holder, dt) {
    const dist = Math.hypot(cpu.pos.x - holder.pos.x, cpu.pos.z - holder.pos.z);
    const dx = HOOP.x - holder.pos.x;
    const dz = HOOP.z - holder.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    const gap = holder.gathering || holder.state === "dunk" ? 1.7 : 2.25;
    const tx = holder.pos.x + (dx / len) * gap;
    const tz = holder.pos.z + (dz / len) * gap;
    holder.hounded = dist < 2.55;
    if (cpu.frozen <= 0 && cpu.state !== "block" && cpu.state !== "steal" && cpu.stumble <= 0) {
      moveToward(cpu, { x: tx, z: tz }, dt, dist > 4.2);
    }
    faceToward(cpu, holder.pos.x, holder.pos.z, dt, 11);
    cpu.commitBlock = dist < 5.2;
    const liveShot = this.game.meter.active && this.game.meter.shooter === holder;
    if ((liveShot || holder.state === "dunk") && dist < 5.2 && cpu.cooldowns.block <= 0 && cpu.frozen <= 0) {
      const react = Math.max(0.22, 0.5 - cpu.data.defense * 0.003);
      if (!liveShot || (this.game.meter.cursor > react && this.game.meter.age > 0.16)) tryBlock(cpu, holder, this.game.meter);
    } else if (!holder.gathering && holder.beatSteal <= 0 && dist < 3.7 && cpu.cooldowns.steal <= 0 && cpu.frozen <= 0 && Math.random() < 0.045 + cpu.data.defense * 0.0004) {
      const r = trySteal(cpu, holder, this.game.ball.pos);
      if (r === "stolen") this.turnover(cpu, "STOLEN");
    }
  }

  launchDunk(actor, info) {
    if (!actor || this.phase !== "play") return;
    this.phase = "flight";
    this.game.ui.callout(info.made ? "SLAM" : "REJECTED", info.made ? "gold" : "bad");
    if (info.made) {
      this.game.ui.flash("gold");
      this.game.audio.green();
      this.game.world.shake(0.75);
    }
    this.game.ball.launch(
      info.flight,
      () => this.finishShot(actor, info),
      (outcome) => {
        if (outcome === "dunk") {
          this.game.audio.swish();
          this.game.audio.swell();
          this.game.world.pulseHoop(HOOP, "green");
        }
      }
    );
  }

  launch(actor) {
    if (!actor || this.phase !== "play") return;
    const info = fireShot(actor, this.game.meter, HOOP);
    info.feet = { x: actor.pos.x, z: actor.pos.z };
    this.phase = "flight";
    const money = false;
    if (info.grade === "green" || info.outcome === "dunk") {
      this.game.ui.flash(info.outcome === "dunk" ? "gold" : "green");
      this.game.audio.green();
      this.game.world.shake(info.outcome === "dunk" ? 0.7 : 0.4);
    } else if (!info.made) this.game.ui.flash("bad");
    this.game.ui.callout(outcomeLabel(info.outcome, info.grade, money), info.grade === "green" ? "green" : info.made ? "info" : "bad");
    this.game.ball.launch(
      info.flight,
      () => this.finishShot(actor, info),
      (outcome) => {
        if (outcome === "swish" || outcome === "rim-in") {
          this.game.audio.swish();
          this.game.audio.swell();
          this.game.world.pulseHoop(HOOP, info.grade === "green" ? "green" : "make");
        } else if (outcome === "bank") {
          this.game.audio.bank();
          this.game.world.pulseHoop(HOOP, "bank");
        } else if (outcome !== "blocked" && !String(outcome).startsWith("air")) {
          this.game.audio.rim();
          this.game.world.shake(0.3);
        }
      }
    );
  }

  finishShot(actor, info) {
    if (this.phase === "over") return;
    this.game.audio.bounce();
    const other = this.players[actor === this.players[0] ? 1 : 0];
    if (info.outcome === "blocked" || actor.swatted) {
      this.game.ui.callout("BLOCKED", "bad");
      this.game.ball.give(other);
      this.phase = "play";
      return;
    }
    if (info.made) {
      const pts = info.outcome === "dunk" ? 2 : basketPoints(info.feet, HOOP);
      const idx = actor === this.players[0] ? 0 : 1;
      this.scores[idx] += pts;
      if (actor.isHuman) startCele(actor);
      this.game.ui.callout(actor.isHuman ? celeName() : "+" + pts, "gold");
      if (duelOver(this.scores[0], this.scores[1])) {
        this.finish();
        return;
      }
      this.offense = 1 - idx;
      this.phase = "check";
      this.wait = 0.75;
      this.resetSpots();
      this.game.ui.callout("CHECK", "info");
      return;
    }
    const ball = this.game.ball;
    const dh = Math.hypot(this.players[0].pos.x - ball.pos.x, this.players[0].pos.z - ball.pos.z);
    const dc = Math.hypot(this.players[1].pos.x - ball.pos.x, this.players[1].pos.z - ball.pos.z);
    const who = dh <= dc ? this.players[0] : this.players[1];
    this.game.ball.give(who);
    this.phase = "play";
  }

  turnover(who, text) {
    if (this.game.meter.active) cancelGather(this.game.meter.shooter, this.game.meter);
    this.game.ball.give(who);
    this.game.ui.callout(text, who.isHuman ? "gold" : "bad");
    this.phase = "play";
  }

  finish() {
    this.phase = "over";
    const youWin = this.scores[0] > this.scores[1];
    this.game.audio.buzzer();
    this.game.ui.hideMeter();
    this.game.ui.showOverlay(
      `<h2>${youWin ? "You got the game" : "CPU takes it"}</h2>
       <p>${this.players[0].data.name} ${this.scores[0]} · ${this.players[1].data.name} ${this.scores[1]}</p>
       <p>First to 11, win by 2.</p>
       <div class="row-btns">
         <button type="button" class="text-btn gold" id="again">Rematch</button>
         <button type="button" class="text-btn ghost" id="menu">Menu</button>
       </div>`,
      (root) => {
        root.querySelector("#again").onclick = () => {
          this.game.ui.hideOverlay();
          for (const a of this.players) this.game.world.scene.remove(a.mesh);
          this.players = [];
          this.begin();
        };
        root.querySelector("#menu").onclick = () => this.game.goMenu();
      }
    );
  }

  syncHud() {
    if (this.phase === "select") return;
    const note = duelOver(this.scores[0], this.scores[1])
      ? "FINAL"
      : Math.max(this.scores[0], this.scores[1]) >= 10
        ? "WIN BY 2"
        : "FIRST TO 11";
    this.game.ui.updateDuelHud({
      youName: this.players[0].data.name,
      cpuName: this.players[1].data.name,
      you: this.scores[0],
      cpu: this.scores[1],
      youStam: Math.round(this.players[0].stamina),
      cpuStam: Math.round(this.players[1].stamina),
      note,
    });
    const you = this.players[0].data.name.split(" ")[0];
    const cpu = this.players[1].data.name.split(" ")[0];
    this.game.world.setBoard?.({
      left: you,
      leftScore: this.scores[0],
      right: cpu,
      rightScore: this.scores[1],
      mid: "1v1",
      clock: note,
      sub: "HOOP DISTRICT",
    });
  }

  syncMeter() {
    const meter = this.game.meter;
    if (!meter || this.phase === "select" || this.phase === "over") {
      if (this.phase !== "select") this.game.ui.hideMeter();
      return;
    }
    if (!meter.active && !meter.grade) {
      this.game.ui.hideMeter();
      return;
    }
    const shooter = meter.shooter;
    this.game.ui.setMeter({
      show: true,
      name: shooter?.data?.name || "",
      rating: shooter?.data?.shoot || meter.rating,
      half: meter.half,
      cursor: meter.cursor,
      grade: meter.active ? null : meter.grade,
      hint: meter.active ? (shooter?.isHuman ? "RELEASE IN THE GREEN" : "CPU IS TIMING IT") : "",
    });
  }

  frameSelect() {
    const s = this.previewActor.pos;
    this.game.world.frameCamera(
      { x: s.x + 8, y: 9, z: s.z + 12 },
      { x: HOOP.x, y: 8, z: HOOP.z },
      0.016,
      false
    );
  }

  framePlay() {
    const ball = this.game.ball.pos;
    this.game.world.frameCamera(
      { x: ball.x * 0.12 + 2, y: 11, z: ball.z + 16 },
      { x: ball.x * 0.15, y: 4.2, z: ball.z - 8 },
      0.016,
      false
    );
  }
}
