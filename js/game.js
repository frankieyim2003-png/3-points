import { createWorld } from "./world.js";
import { createInput } from "./input.js";
import { createUI } from "./ui.js";
import { createAudio } from "./audio.js";
import { createBall } from "./ball.js";
import { createMeter } from "./rating.js";
import { MenuMode } from "./menu.js";

export function startGame(canvas) {
  const world = createWorld(canvas);
  const input = createInput(canvas);
  const ui = createUI();
  const audio = createAudio();
  const ball = createBall(world);
  const meter = createMeter();

  const game = {
    world,
    input,
    ui,
    audio,
    ball,
    meter,
    mode: null,
    paused: false,
    setMode(mode) {
      this.paused = false;
      this.ui.hideOverlay();
      this.ui.resetFx();
      if (this.mode && this.mode.exit) this.mode.exit();
      this.world.camReady = false;
      this.mode = mode;
      mode.enter(this);
    },
    goMenu() {
      this.setMode(new MenuMode());
    },
  };

  const unlock = () => {
    audio.unlock();
    audio.startCrowd();
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("touchstart", unlock, { passive: true });
  window.addEventListener("keydown", unlock);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000 || 0);
    last = now;
    if (input.state.actions.pause && game.mode && game.mode.togglePause) game.mode.togglePause();
    if (!game.paused && game.mode) game.mode.update(dt);
    world.updateHoops(dt);
    world.render();
    ui.tick(dt);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  game.setMode(new MenuMode());
  world.resize();
  requestAnimationFrame(frame);
  return game;
}
