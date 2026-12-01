import { HOOPS, contestRacks } from "./courtgeom.js";
import { playerById, teamOf } from "./data.js";
import { spawnActor, updateActorVisual, releasePoint } from "./actors.js";
import {
  contestCpuOffset,
  greenHalfWidth,
  isMake,
  judgeTiming,
  outcomeLabel,
  resolveOutcome,
  startMeter,
  tickMeter,
} from "./rating.js";
import { buildFlight } from "./shots.js";
import { clamp } from "./math.js";
import { ContestMode } from "./contest.js";
import { DuelMode } from "./duel.js";
import { MatchMode } from "./match.js";

const HOOP = HOOPS[0];
const SPOT = contestRacks(HOOP)[2];

export class MenuMode {
  enter(game) {
    this.game = game;
    this.ids = ["soren", "yuri"];
    this.which = 0;
    this.phase = "wait";
    this.wait = 0.9;
    this.preview = 0;
    this.actor = null;
    game.input.state.allowCourtShoot = false;
    game.ui.hideMeter();
    game.ui.clearHud();
    game.ui.mountTouch("none");
    game.ui.hideOverlay();
    game.ui.showHome((mode) => this.pick(mode));
    this.spawn();
    game.world.frameCamera({ x: SPOT.x + 7.2, y: 5.5, z: SPOT.z - 9 }, { x: SPOT.x, y: 4.6, z: SPOT.z }, 1, true);
  }

  exit() {
    if (this.actor) this.game.world.scene.remove(this.actor.mesh);
    this.actor = null;
    this.game.ball.flight = null;
    this.game.ball.onDone = null;
    this.game.ball.give(null);
    this.game.meter.active = false;
    this.game.meter.grade = null;
    this.game.ui.clearMenu();
  }

  pick(mode) {
    this.game.audio.click();
    if (mode === "contest") this.game.setMode(new ContestMode());
    else if (mode === "duel") this.game.setMode(new DuelMode());
    else this.game.setMode(new MatchMode());
  }

  togglePause() {}

  spawn() {
    if (this.actor) this.game.world.scene.remove(this.actor.mesh);
    const player = playerById(this.ids[this.which]);
    this.actor = spawnActor(this.game.world, player, teamOf(player), { x: SPOT.x, z: SPOT.z }, { isHuman: false });
    this.actor.isHuman = false;
    this.actor.facing = Math.atan2(HOOP.x - SPOT.x, HOOP.z - SPOT.z);
    this.actor.state = "dribble";
    this.actor.moving = 1;
    this.game.ball.setMoney(false);
    this.game.ball.give(this.actor);
  }

  update(dt) {
    const game = this.game;
    const player = this.actor?.data;
    if (!player) return;
    this.preview += dt / 0.95;
    const loop = this.preview % 2;
    const cursor = game.meter.active ? game.meter.cursor : loop < 1 ? loop : 2 - loop;
    const shown = game.meter.active || game.meter.grade ? game.meter.cursor : cursor;
    game.ui.paintDemo(player, game.meter.active ? game.meter.cursor : shown);

    if (this.phase === "wait") {
      this.wait -= dt;
      if (this.wait <= 0) {
        const half = greenHalfWidth(player.shoot);
        const target = clamp(0.5 + contestCpuOffset(player.shoot, false), 0.03, 0.97);
        startMeter(game.meter, this.actor, half, 1, target);
        this.actor.gathering = true;
        this.actor.state = "gather";
        this.actor.stateT = 0;
        this.phase = "aim";
      }
    } else if (this.phase === "aim") {
      const ev = tickMeter(game.meter, dt);
      this.actor.state = "gather";
      this.actor.gathering = true;
      if (ev === "cpu-release") {
        const cursorNow = game.meter.cursor;
        const grade = judgeTiming(cursorNow, game.meter.half);
        const outcome = resolveOutcome(grade, cursorNow - 0.5, 24);
        game.meter.grade = grade;
        game.meter.active = false;
        this.actor.gathering = false;
        this.actor.state = "shoot";
        this.actor.stateT = 0;
        const flight = buildFlight(releasePoint(this.actor), HOOP, outcome, player.style, cursorNow >= 0.5 ? 1 : -1);
        this.pending = { grade, outcome, made: isMake(outcome) };
        if (grade === "green") {
          game.ui.flash("green");
          game.audio.green();
        }
        game.ui.callout(outcomeLabel(outcome, grade), grade === "green" ? "green" : this.pending.made ? "info" : "bad");
        game.ball.launch(
          flight,
          () => {
            game.audio.bounce();
            this.which = (this.which + 1) % this.ids.length;
            this.spawn();
            this.phase = "wait";
            this.wait = 0.7;
            game.meter.grade = null;
          },
          (o) => {
            if (o === "swish" || o === "rim-in") {
              game.audio.swish();
              game.world.pulseHoop(HOOP, grade === "green" ? "green" : "make");
            } else if (o === "bank") game.audio.bank();
            else if (!String(o).startsWith("air")) game.audio.rim();
          }
        );
        this.phase = "flight";
      }
    }

    if (this.actor) {
      this.actor.stateT += dt;
      if (this.actor.state === "shoot" && this.actor.stateT > 0.4) this.actor.state = "dribble";
      updateActorVisual(this.actor, dt);
    }
    game.ball.update(dt);
    const s = this.actor.pos;
    game.world.frameCamera(
      { x: s.x + 6.4, y: 5.3, z: s.z - 8.2 },
      { x: s.x - 0.2, y: 4.5, z: s.z + 0.4 },
      dt,
      false
    );
  }
}
