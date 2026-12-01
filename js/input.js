/** Keyboard, mouse, and touch. Touch and mouse share pointer events. */

const MOVE_KEYS = {
  KeyW: [0, 1],
  KeyS: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const ACTION_KEYS = {
  KeyF: "pump",
  KeyC: "cross",
  KeyB: "block",
  KeyE: "steal",
  KeyQ: "pass",
  Tab: "switch",
  Escape: "pause",
  KeyP: "pause",
};

export function createInput(canvas) {
  const keys = new Set();
  const pointers = new Map();
  const state = {
    moveX: 0,
    moveY: 0,
    shootHeld: false,
    shootPressed: false,
    shootReleased: false,
    sprint: false,
    actions: {},
    allowCourtShoot: true,
  };

  let keyShoot = false;
  let joy = null;

  function recomputeMove() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const m = MOVE_KEYS[code];
      if (!m) continue;
      x += m[0];
      y += m[1];
    }
    if (joy) {
      x += joy.x;
      y += joy.y;
    }
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    state.moveX = x;
    state.moveY = y;
    state.sprint = keys.has("ShiftLeft") || keys.has("ShiftRight") || (joy && Math.hypot(joy.x, joy.y) > 0.92);
  }

  function recomputeShoot() {
    const buttonShoot = [...pointers.values()].some((p) => p.kind === "shoot");
    const court = [...pointers.values()].some((p) => p.kind === "court");
    const next = keyShoot || buttonShoot || court;
    if (next && !state.shootHeld) state.shootPressed = true;
    if (!next && state.shootHeld) state.shootReleased = true;
    state.shootHeld = next;
  }

  function pressAction(name) {
    state.actions[name] = true;
  }

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (MOVE_KEYS[e.code] || e.code === "Space" || ACTION_KEYS[e.code] || e.code.startsWith("Shift")) {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.code === "Space") keyShoot = true;
    if (ACTION_KEYS[e.code]) pressAction(ACTION_KEYS[e.code]);
    recomputeMove();
    recomputeShoot();
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (e.code === "Space") keyShoot = false;
    recomputeMove();
    recomputeShoot();
  });

  window.addEventListener("blur", () => {
    keys.clear();
    pointers.clear();
    keyShoot = false;
    joy = null;
    state.shootHeld = false;
    recomputeMove();
  });

  const touchRoot = () => document.getElementById("touch");

  function onPointerDown(e) {
    const btn = e.target.closest?.("[data-btn]");
    const zone = e.target.closest?.("#joy");
    if (btn) {
      e.preventDefault();
      btn.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { kind: btn.dataset.btn });
      btn.classList.add("held");
      if (btn.dataset.btn !== "shoot") pressAction(btn.dataset.btn);
      recomputeShoot();
      return;
    }
    if (zone) {
      e.preventDefault();
      zone.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { kind: "joy" });
      moveJoy(e, zone);
    }
  }

  function moveJoy(e, zone) {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const max = rect.width * 0.36;
    const mag = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(mag, max);
    dx = (dx / mag) * clamped;
    dy = (dy / mag) * clamped;
    joy = { x: dx / max, y: -dy / max };
    const knob = zone.querySelector(".knob");
    if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
    recomputeMove();
  }

  function onPointerMove(e) {
    const info = pointers.get(e.pointerId);
    if (!info || info.kind !== "joy") return;
    const zone = document.getElementById("joy");
    if (zone) moveJoy(e, zone);
  }

  function onPointerUp(e) {
    const info = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (info?.kind === "joy") {
      joy = null;
      const knob = document.querySelector("#joy .knob");
      if (knob) knob.style.transform = "translate(0px, 0px)";
      recomputeMove();
    }
    document.querySelectorAll("[data-btn].held").forEach((el) => {
      const still = [...pointers.values()].some((p) => p.kind === el.dataset.btn);
      if (!still) el.classList.remove("held");
    });
    recomputeShoot();
  }

  const root = touchRoot();
  root.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  canvas.addEventListener("pointerdown", (e) => {
    if (!state.allowCourtShoot) return;
    if (e.pointerType === "touch") return;
    if (e.button !== 0) return;
    pointers.set(e.pointerId, { kind: "court" });
    recomputeShoot();
  });
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  window.addEventListener(
    "touchmove",
    (e) => {
      if (pointers.size) e.preventDefault();
    },
    { passive: false }
  );

  document.addEventListener("contextmenu", (e) => e.preventDefault());

  return {
    state,
    endFrame() {
      state.shootPressed = false;
      state.shootReleased = false;
      state.actions = {};
    },
  };
}
