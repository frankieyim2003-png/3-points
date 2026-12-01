import { FULL_BOUNDS, attackHoop, basketPoints } from "./courtgeom.js";
import { roster, teamById } from "./data.js";
import { markURL } from "./marks.js";
import { spawnActor, updateActorVisual } from "./actors.js";
import { arcPoints } from "./shots.js";
import { dist2 } from "./math.js";
import { LOADOUT_MAX, applyLoadoutToggle, celeName, loadLoadout, loadoutCanStart, offenseButtons, pressedOffense, saveLoadout, skillKeyLegend, startCele, tryDunk, trySkill } from "./moves.js";
import { outcomeLabel, tickMeter } from "./rating.js";
import { clockString } from "./ui.js";
import { wishFromCamera } from "./world.js";
import {
  applyMove,
  beginGather,
  cancelGather,
  clampCourt,
  faceToward,
  fireShot,
  moveToward,
  openness,
  separate,
  setLocomotion,
  tickBody,
  tryBlock,
  trySteal,
} from "./actions.js";

const DUNK_IN = 5.4;
const QUARTER = 45;
const OT = 30;
const SHOT = 18;

function slots(hoop) {
  const z = (dz) => hoop.z + hoop.dir * dz;
  return [
    { x: 0, z: z(32) },
    { x: 15, z: z(22) },
    { x: -15, z: z(22) },
    { x: 11, z: z(13) },
    { x: -6, z: z(9) },
  ];
}

export class MatchMode {
  enter(game) {
    this.game = game;
    this.phase = "select";
    this.homeId = "lanterns";
    this.awayId = "sparks";
    this.players = [];
    this.scores = { home: 0, away: 0 };
    this.quarter = 1;
    this.ot = 0;
    this.qClock = QUARTER;
    this.sClock = SHOT;
    this.control = 0;
    this.banner = "";
    this.bannerT = 0;
    this.time = 0;
    this.think = 0;
    game.input.state.allowCourtShoot = false;
    game.ui.hideMeter();
    game.ui.clearHud();
    game.ui.mountTouch("none");
    this.showSelect();
  }

  exit() {
    for (const a of this.players) this.game.world.scene.remove(a.mesh);
    this.players = [];
    this.game.ui.hideMeter();
    this.game.ui.clearHud();
    this.game.ui.mountTouch("none");
    this.game.ui.clearMenu();
    this.game.meter.active = false;
    this.game.meter.grade = null;
  }

  showSelect() {
    this.game.ui.showMatchSelect({
      teams: ["lanterns", "wolves", "sparks", "forge"].map(teamById),
      homeId: this.homeId,
      awayId: this.awayId,
      onHome: (id) => {
        if (id === this.awayId) this.awayId = this.homeId;
        this.homeId = id;
        this.showSelect();
      },
      onAway: (id) => {
        if (id === this.homeId) this.homeId = this.awayId;
        this.awayId = id;
        this.showSelect();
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
          ? "None equipped. You can still dunk, shoot, pass, switch, steal, and block."
          : count >= LOADOUT_MAX
            ? "Bag is full. Tap an equipped move to free a slot."
            : "Tap a move to add or remove it. Fewer than 4 is fine.";
    this.game.ui.showLoadout({
      confirmLabel: "Jump ball",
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

  begin() {
    const game = this.game;
    game.ui.clearMenu();
    const homeTeam = teamById(this.homeId);
    const awayTeam = teamById(this.awayId);
    const hoop = attackHoop("home");
    const spot = slots(hoop);
    this.home = roster(homeTeam).map((p, i) => {
      const a = spawnActor(game.world, p, homeTeam, spot[i], { isHuman: i === 0, side: "home", role: i });
      a.isHuman = true;
      a.side = "home";
      return a;
    });
    const dHoop = hoop;
    this.away = roster(awayTeam).map((p, i) => {
      const s = spot[i];
      const pos = {
        x: s.x + (dHoop.x - s.x) * 0.2,
        z: s.z + (dHoop.z - s.z) * 0.2,
      };
      const a = spawnActor(game.world, p, awayTeam, pos, { isHuman: false, side: "away", role: i });
      a.isHuman = false;
      a.side = "away";
      return a;
    });
    this.players = [...this.home, ...this.away];
    this.scores = { home: 0, away: 0 };
    this.quarter = 1;
    this.ot = 0;
    this.qClock = QUARTER;
    this.control = 0;
    this.userPoints = 0;
    game.ui.mountMatchHud(() => this.togglePause());
    game.ui.mountTouch("match");
    game.input.state.allowCourtShoot = true;
    this.inbound("home");
    this.phase = "banner";
    this.banner = "QUARTER 1";
    this.bannerT = 1.1;
    game.audio.whistle();
    this._camSnap = true;
  }

  get controlled() {
    return this.home[this.control];
  }

  sideOf(actor) {
    return actor.side;
  }

  mates(actor) {
    return actor.side === "home" ? this.home : this.away;
  }

  foes(actor) {
    return actor.side === "home" ? this.away : this.home;
  }

  togglePause() {
    if (this.phase === "select" || this.phase === "loadout" || this.phase === "over") return;
    const game = this.game;
    game.paused = !game.paused;
    if (game.paused) {
      game.ui.showOverlay(
        `<h2>Paused</h2>
         <p>${teamById(this.homeId).short} ${this.scores.home} · ${teamById(this.awayId).short} ${this.scores.away}</p>
         <p>Hold Shoot, release in the green. Q passes. Tab switches the player you control. ${skillKeyLegend() ? skillKeyLegend() + ". " : ""}E steals, B blocks, N dunks in close.</p>
         <div class="row-btns"><button type="button" class="text-btn gold" id="resume">Resume</button>
         <button type="button" class="text-btn ghost" id="quit">Menu</button></div>`,
        (root) => {
          root.querySelector("#resume").onclick = () => this.togglePause();
          root.querySelector("#quit").onclick = () => game.goMenu();
        }
      );
    } else game.ui.hideOverlay();
  }

  inbound(side) {
    const hoop = attackHoop(side);
    const spot = slots(hoop);
    const team = side === "home" ? this.home : this.away;
    const other = side === "home" ? this.away : this.home;
    team.forEach((a, i) => {
      a.pos.x = spot[i].x;
      a.pos.z = spot[i].z;
      a.facing = Math.atan2(hoop.x - a.pos.x, hoop.z - a.pos.z);
      a.gathering = false;
      a.frozen = 0;
      a.stumble = 0;
    });
    other.forEach((a, i) => {
      const s = spot[i];
      a.pos.x = s.x + (hoop.x - s.x) * 0.22;
      a.pos.z = s.z + (hoop.z - s.z) * 0.22;
      a.facing = Math.atan2(team[i].pos.x - a.pos.x, team[i].pos.z - a.pos.z);
      a.gathering = false;
    });
    this.offense = side;
    this.sClock = SHOT;
    if (side === "home") this.control = 0;
    this.game.meter.active = false;
    this.game.meter.grade = null;
    this.game.ball.setMoney(false);
    this.game.ball.give(team[0]);
    team[0].holdT = 0;
  }

  update(dt) {
    this.time += dt;
    if (this.phase === "select" || this.phase === "loadout") {
      this.game.world.frameCamera({ x: 22, y: 28, z: 78 }, { x: 0, y: 4, z: 47 }, dt, false);
      return;
    }
    if (this.phase === "over") {
      this.decorate(dt);
      return;
    }

    if (this.phase === "banner") {
      this.bannerT -= dt;
      if (this.bannerT <= 0) {
        this.banner = "";
        this.phase = "play";
      }
    } else if (this.phase === "play" || this.phase === "pass" || this.phase === "flight") {
      this.qClock -= dt;
      if (this.phase !== "flight") this.sClock -= dt;
      if (this.qClock <= 0 && this.phase === "play") {
        this.endQuarter();
      } else if (this.sClock <= 0 && this.phase === "play") {
        this.game.ui.callout("SHOT CLOCK", "bad");
        this.game.audio.buzzer();
        this.inbound(this.offense === "home" ? "away" : "home");
      } else if (this.phase === "play") this.play(dt);
    }

    this.decorate(dt);
    this.syncHud();
    this.syncMeter();
  }

  decorate(dt) {
    for (const a of this.players) {
      if (this.phase !== "over") tickBody(a, dt);
      const holder = this.game.ball.holder;
      setLocomotion(a, holder === a);
      updateActorVisual(a, dt);
      a.ring.visible = a === this.controlled;
    }
    this.game.ball.update(dt);
    this.frame(dt);
  }

  play(dt) {
    const game = this.game;
    const input = game.input.state;
    const ball = game.ball;
    const holder = ball.holder;
    if (!holder || ball.flying) return;
    const offense = this.mates(holder);
    const defense = this.foes(holder);
    const hoop = attackHoop(holder.side);
    for (const a of this.players) openness(a, a.side === "home" ? this.away : this.home);

    for (const mate of this.home) mate.isHuman = mate === this.controlled;
    const user = this.controlled;
    const wish = wishFromCamera(game.world.camera, input.moveX, input.moveY);

    if (input.actions.switch) this.control = (this.control + 1) % this.home.length;

    if (holder === user) {
      if (!user.gathering) applyMove(user, wish.x, wish.z, dt, input.sprint);
      if (user.gathering) faceToward(user, hoop.x, hoop.z, dt, 10);
      else if (user.moving) faceToward(user, user.pos.x + wish.x, user.pos.z + wish.z, dt, 10);
      else faceToward(user, hoop.x, hoop.z, dt, 6);
      if ((input.shootPressed || input.shootHeld) && !game.meter.active && !user.gathering) beginGather(user, game.meter, defense, hoop);
      if (input.shootReleased && game.meter.active && game.meter.shooter === user) {
        if (game.meter.age < 0.11) {
          cancelGather(user, game.meter);
          game.ui.callout("HOLD IT", "info");
        } else this.launch(user, hoop);
      }
      if (input.actions.pass) this.pass(user, wish);
      const nearestD = defense.slice().sort((a, b) => dist2(a.pos, user.pos) - dist2(b.pos, user.pos))[0];
      const extra = offenseButtons(user, nearestD, input, hoop);
      if (extra?.call) game.ui.callout(extra.call, extra.kind || "info");
      if (extra?.dunk) this.launchDunk(user, extra.dunk, hoop);
      user.holdT += dt;
    } else if (user.side === holder.side) {
      applyMove(user, wish.x, wish.z, dt, input.sprint);
      if (input.actions.pass) this.pass(holder, null, user);
    } else {
      applyMove(user, wish.x, wish.z, dt, input.sprint);
      faceToward(user, holder.pos.x, holder.pos.z, dt, 8);
      if (input.actions.steal) {
        const r = trySteal(user, holder, ball.pos);
        if (r === "stolen") this.liveBall(user, "STOLEN");
      }
      if (input.actions.block && (holder.gathering || holder.state === "dunk")) {
        const r = tryBlock(user, holder, game.meter);
        if (r === "blocked") game.ui.callout("HANDS UP", "info");
      }
      if (pressedOffense(input)) game.ui.callout("NEED THE BALL", "info");
    }

    const spot = slots(hoop);
    offense.forEach((a, i) => {
      if (a === holder || a === user) return;
      moveToward(a, spot[i], dt, false);
      faceToward(a, hoop.x, hoop.z, dt, 4);
    });
    defense.forEach((a, i) => {
      if (a === user) return;
      const man = offense[i] || holder;
      const dx = hoop.x - man.pos.x;
      const dz = hoop.z - man.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      const gap = man === holder ? 2.05 : 3.1;
      const target = { x: man.pos.x + (dx / len) * gap, z: man.pos.z + (dz / len) * gap };
      if (a.frozen <= 0 && a.state !== "block" && a.state !== "steal") moveToward(a, target, dt, dist2(a.pos, man.pos) > 8);
      faceToward(a, man.pos.x, man.pos.z, dt, 6);
    });

    if (holder !== user) this.cpuBall(holder, hoop, dt);
    this.cpuDefense(holder, dt);

    if (game.meter.active) {
      const ev = tickMeter(game.meter, dt);
      if (ev === "cpu-release" && game.meter.shooter) this.launch(game.meter.shooter, attackHoop(game.meter.shooter.side));
    }

    separate(this.players);
    for (const a of this.players) clampCourt(a, FULL_BOUNDS);
  }

  cpuBall(holder, hoop, dt) {
    if (holder.gathering) {
      faceToward(holder, hoop.x, hoop.z, dt, 10);
      return;
    }
    if (holder.frozen > 0) return;
    holder.holdT += dt;
    const user = holder.side === "home" ? this.controlled : null;
    const d = Math.hypot(holder.pos.x - hoop.x, holder.pos.z - hoop.z);
    const open = holder.open;
    const rating = holder.data.shoot;
    const front = hoop.dir < 0 ? holder.pos.z > 50 : holder.pos.z < 44;
    if (!front) {
      moveToward(holder, { x: 0, z: hoop.z + hoop.dir * 30 }, dt, true);
      faceToward(holder, hoop.x, hoop.z, dt, 6);
      return;
    }
    if (user && user !== holder && user.open > 6 && holder.holdT > 0.85 && holder.cooldowns.pass <= 0) {
      this.pass(holder, null, user);
      return;
    }
    const urgent = this.sClock < 3.4;
    const want3 = rating >= 84 && d > 20.5 && d < 26.5 && open > 6.5;
    const wantMid = d > 9 && d < 18 && open > 5.5 && rating >= 68;
    const wantLay = d < 6.2 && open > 2.2;
    if (d < DUNK_IN && open > 2.2 && Math.random() < 0.018) {
      const rimDef = this.foes(holder)
        .slice()
        .sort((a, b) => dist2(a.pos, holder.pos) - dist2(b.pos, holder.pos))[0];
      const attempt = tryDunk(holder, hoop, rimDef);
      if (attempt.ok) {
        this.launchDunk(holder, attempt.info, hoop);
        return;
      }
    }
    if (want3 || wantMid || wantLay || (urgent && open > 3.5 && d < 28)) {
      beginGather(holder, this.game.meter, this.foes(holder), hoop);
      return;
    }
    if (open < 4.4 && (holder.cooldowns.skill || 0) <= 0 && Math.random() < 0.012) {
      trySkill(holder, this.foes(holder)[0], ["cross", "hesi", "spin", "step"][Math.floor(Math.random() * 4)]);
    }
    if ((open < 4.2 || urgent) && holder.cooldowns.pass <= 0) {
      const mate = this.bestMate(holder, null);
      if (mate && mate.open > open + 1) {
        this.pass(holder, null, mate);
        return;
      }
    }
    const target = rating >= 86 ? { x: Math.sin(this.time + holder.role) * 8, z: hoop.z + hoop.dir * 24 } : { x: hoop.x, z: hoop.z + hoop.dir * 8 };
    moveToward(holder, target, dt, open < 6);
    faceToward(holder, hoop.x, hoop.z, dt, 6);
  }

  cpuDefense(holder, dt) {
    let nearest = null;
    let best = 99;
    for (const d of this.foes(holder)) {
      if (d === this.controlled && holder.side === "away") continue;
      const dist = dist2(d.pos, holder.pos);
      if (dist < best) {
        best = dist;
        nearest = d;
      }
    }
    if (!nearest || nearest === this.controlled) return;
    holder.hounded = best < 2.6;
    nearest.commitBlock = best < 5;
    const liveShot = this.game.meter.active && this.game.meter.shooter === holder;
    if ((liveShot || holder.state === "dunk") && best < 5.1 && nearest.cooldowns.block <= 0 && nearest.frozen <= 0) {
      const react = Math.max(0.24, 0.52 - nearest.data.defense * 0.003);
      if (!liveShot || (this.game.meter.cursor > react && this.game.meter.age > 0.15)) tryBlock(nearest, holder, this.game.meter);
    } else if (!holder.gathering && holder.beatSteal <= 0 && best < 3.6 && nearest.cooldowns.steal <= 0 && nearest.frozen <= 0 && Math.random() < dt * 1.8) {
      const r = trySteal(nearest, holder, this.game.ball.pos);
      if (r === "stolen") this.liveBall(nearest, "STOLEN");
    }
  }

  bestMate(from, wish) {
    let best = null;
    let score = -1e9;
    for (const m of this.mates(from)) {
      if (m === from) continue;
      const dx = m.pos.x - from.pos.x;
      const dz = m.pos.z - from.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 5 || d > 48) continue;
      let s = (m.open || 0) * 1.5 - d * 0.05;
      if (m === this.controlled && from.side === "home") s += 4;
      if (wish && (wish.x || wish.z)) s += ((dx * wish.x + dz * wish.z) / d) * 6;
      if (s > score) {
        score = s;
        best = m;
      }
    }
    return best;
  }

  pass(from, wish, forced = null) {
    if (!from || from.cooldowns.pass > 0) return;
    const to = forced || this.bestMate(from, wish);
    if (!to) return;
    from.cooldowns.pass = 0.45;
    from.holdT = 0;
    if (this.game.meter.active && this.game.meter.shooter === from) cancelGather(from, this.game.meter);
    const start = { ...this.game.ball.pos };
    const end = { x: to.pos.x, y: 4.3, z: to.pos.z };
    const keys = arcPoints(start, end, 1.15, 6);
    let thief = null;
    const mid = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
    for (const d of this.foes(from)) {
      if (dist2(d.pos, mid) < 2.15 && Math.random() < 0.28) {
        thief = d;
        break;
      }
    }
    this.phase = "pass";
    this.game.ball.launch(
      { keys, duration: 0.24 + dist2(start, end) / 75, outcome: "pass", rimT: null },
      () => {
        const who = thief || to;
        this.game.ball.give(who);
        this.offense = who.side;
        who.holdT = 0;
        if (this.phase === "pass") this.phase = "play";
        if (thief) {
          this.sClock = SHOT;
          this.game.ui.callout("PICKED OFF", "bad");
        }
      }
    );
  }

  launchDunk(actor, info, hoop) {
    if (this.phase !== "play" || !actor) return;
    this.phase = "flight";
    this.game.ui.callout(info.made ? "SLAM" : "REJECTED", info.made ? "gold" : "bad");
    if (info.made) {
      this.game.ui.flash("gold");
      this.game.audio.green();
      this.game.world.shake(0.75);
    }
    info.side = actor.side;
    this.game.ball.launch(
      info.flight,
      () => this.finishShot(actor, info, hoop),
      (outcome) => {
        if (outcome === "dunk") {
          this.game.audio.swish();
          this.game.audio.swell();
          this.game.world.pulseHoop(hoop, "green");
        }
      }
    );
  }

  launch(actor, hoop) {
    if (this.phase !== "play" || !actor) return;
    const info = fireShot(actor, this.game.meter, hoop);
    info.feet = { x: actor.pos.x, z: actor.pos.z };
    info.side = actor.side;
    this.phase = "flight";
    if (info.grade === "green") {
      this.game.ui.flash("green");
      this.game.audio.green();
    } else if (!info.made) this.game.ui.flash("bad");
    this.game.ui.callout(
      outcomeLabel(info.outcome, info.grade),
      info.grade === "green" ? "green" : info.made ? "info" : "bad"
    );
    this.game.ball.launch(
      info.flight,
      () => this.finishShot(actor, info, hoop),
      (outcome) => {
        if (outcome === "swish" || outcome === "rim-in") {
          this.game.audio.swish();
          this.game.audio.swell();
          this.game.world.pulseHoop(hoop, info.grade === "green" ? "green" : "make");
        } else if (outcome === "bank") {
          this.game.audio.bank();
          this.game.world.pulseHoop(hoop, "bank");
        } else if (outcome !== "blocked" && !String(outcome).startsWith("air")) {
          this.game.audio.rim();
          this.game.world.shake(0.22);
        }
      }
    );
  }

  finishShot(actor, info, hoop) {
    if (this.phase === "over") return;
    this.game.audio.bounce();
    if (info.outcome === "blocked") {
      const defs = this.foes(actor);
      defs.sort((a, b) => dist2(a.pos, actor.pos) - dist2(b.pos, actor.pos));
      this.liveBall(defs[0], "BLOCKED");
      return;
    }
    if (info.made) {
      const pts = info.outcome === "dunk" ? 2 : basketPoints(info.feet, hoop);
      this.scores[info.side] += pts;
      const humanMake = actor.side === "home" && actor === this.controlled;
      if (humanMake) {
        this.userPoints += pts;
        startCele(actor);
      }
      actor.points += pts;
      this.game.ui.callout(humanMake ? celeName() : info.outcome === "dunk" ? "SLAM" : "+" + pts, "gold");
      if (this.ot >= 2) {
        this.finish();
        return;
      }
      this.phase = "banner";
      this.banner = "+" + pts;
      this.bannerT = 0.55;
      this.inbound(info.side === "home" ? "away" : "home");
      return;
    }
    let nearest = this.players[0];
    let best = 1e9;
    for (const a of this.players) {
      const d = dist2(a.pos, this.game.ball.pos);
      if (d < best) {
        best = d;
        nearest = a;
      }
    }
    this.game.ball.give(nearest);
    this.offense = nearest.side;
    this.sClock = SHOT;
    nearest.holdT = 0;
    this.phase = "play";
  }

  liveBall(who, text) {
    if (this.game.meter.active && this.game.meter.shooter) cancelGather(this.game.meter.shooter, this.game.meter);
    this.game.ball.give(who);
    this.offense = who.side;
    this.sClock = SHOT;
    who.holdT = 0;
    this.phase = "play";
    if (text) this.game.ui.callout(text, who.side === "home" ? "gold" : "bad");
  }

  endQuarter() {
    this.game.audio.buzzer();
    const tied = this.scores.home === this.scores.away;
    if (this.quarter < 4) {
      this.quarter += 1;
      this.qClock = QUARTER;
      this.banner = "QUARTER " + this.quarter;
      this.bannerT = 1.15;
      this.phase = "banner";
      this.inbound(this.quarter % 2 ? "home" : "away");
      return;
    }
    if (tied && this.ot < 1) {
      this.ot = 1;
      this.quarter = 5;
      this.qClock = OT;
      this.banner = "OVERTIME";
      this.bannerT = 1.2;
      this.phase = "banner";
      this.inbound("home");
      return;
    }
    if (tied && this.ot === 1) {
      this.ot = 2;
      this.qClock = OT;
      this.banner = "NEXT BASKET";
      this.bannerT = 1.1;
      this.phase = "banner";
      this.inbound(this.offense === "home" ? "away" : "home");
      return;
    }
    this.finish();
  }

  finish() {
    this.phase = "over";
    this.banner = "";
    const home = teamById(this.homeId);
    const away = teamById(this.awayId);
    const you = this.scores.home > this.scores.away;
    const tie = this.scores.home === this.scores.away;
    const top = [...this.home, ...this.away].sort((a, b) => b.points - a.points).slice(0, 4);
    this.game.ui.hideMeter();
    this.game.ui.showOverlay(
      `<h2>${tie ? "Draw" : you ? home.short + " win" : away.short + " win"}</h2>
       <p>${home.name} ${this.scores.home} · ${away.name} ${this.scores.away}</p>
       <table class="board">${top
         .map((p) => `<tr class="${p.side === "home" ? "me" : ""}"><td>${p.data.name}</td><td>${p.team.short}</td><td>${p.points}</td></tr>`)
         .join("")}</table>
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
    if (this.phase === "select" || !this.home) return;
    const home = teamById(this.homeId);
    const away = teamById(this.awayId);
    const q = this.quarter >= 5 ? "OT" : "Q" + this.quarter;
    const user = this.controlled;
    this.game.ui.updateMatchHud({
      home: this.scores.home,
      away: this.scores.away,
      homeName: home.short,
      awayName: away.short,
      homeMark: markURL(home, 64),
      awayMark: markURL(away, 64),
      quarter: q,
      clock: clockString(this.qClock),
      shot: Math.max(0, Math.ceil(this.sClock)),
      control: user ? `${user.data.name} · SHOT ${user.data.shoot} · STA ${Math.round(user.stamina)}` : "",
      poss: this.game.ball.holder ? (this.game.ball.holder.side === "home" ? "YOUR BALL" : "THEIR BALL") : "",
      banner: this.banner,
    });
    this.game.world.setBoard?.({
      left: home.short,
      leftScore: this.scores.home,
      right: away.short,
      rightScore: this.scores.away,
      mid: q,
      clock: clockString(this.qClock),
      sub: "SHOT " + Math.max(0, Math.ceil(this.sClock)),
    });
  }

  syncMeter() {
    const meter = this.game.meter;
    if (!meter?.active && !meter?.grade) {
      this.game.ui.hideMeter();
      return;
    }
    if (this.phase === "over" || this.phase === "select") {
      this.game.ui.hideMeter();
      return;
    }
    const shooter = meter.shooter;
    this.game.ui.setMeter({
      show: true,
      name: shooter?.data?.name || "",
      rating: shooter?.data?.shoot || 0,
      half: meter.half || 0.08,
      cursor: meter.cursor,
      grade: meter.active ? null : meter.grade,
      hint: meter.active ? (shooter?.side === "home" && shooter === this.controlled ? "RELEASE IN THE GREEN" : "WATCH THE RELEASE") : "",
    });
  }

  frame(dt) {
    const ball = this.game.ball.pos;
    const holder = this.game.ball.holder;
    const side = holder?.side || this.offense || "home";
    const hoop = attackHoop(side);
    let bx = ball.x - hoop.x;
    let bz = ball.z - hoop.z;
    let bl = Math.hypot(bx, bz);
    if (bl < 8) {
      bx = 0;
      bz = hoop.dir;
      bl = 1;
    }
    bx /= bl;
    bz /= bl;
    this.game.world.frameCamera(
      { x: ball.x + bx * 30, y: 24, z: ball.z + bz * 30 },
      { x: (ball.x + hoop.x) * 0.45, y: 6, z: (ball.z * 0.4 + hoop.z * 0.6) },
      dt,
      this._camSnap
    );
    this._camSnap = false;
  }
}
