/** Keyboard, mouse, and touch.

iPhone Safari does not deliver pointerdown on a <button> until the finger lifts,
so a hold-to-release shot meter never starts. Touch controls therefore use
touchstart/touchend, which fire when the finger actually goes down and up.
Mouse and pen keep using pointer events.
*/

import { isSkillId, skillAllowed } from "./moves.js";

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
  KeyV: "spin",
  KeyH: "hesi",
  KeyJ: "step",
  KeyX: "behind",
  KeyU: "euro",
  KeyT: "legs",
  KeyN: "dunk",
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
  const fingers = new Map();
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

  function shootSources() {
    if (keyShoot) return true;
    for (const p of pointers.values()) if (p.kind === "shoot") return true;
    for (const p of fingers.values()) if (p.kind === "shoot") return true;
    return false;
  }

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
    const next = shootSources();
    if (next && !state.shootHeld) state.shootPressed = true;
    if (!next && state.shootHeld) state.shootReleased = true;
    state.shootHeld = next;
  }

  function pressAction(name) {
    state.actions[name] = true;
  }

function controlFromElement(el) {
  if (!el || !el.closest) return null;
  const node = el.nodeType === 1 ? el : el.parentElement;
  if (!node) return null;
  const btn = node.closest("[data-btn]");
  if (btn && document.getElementById("touch")?.contains(btn)) return { kind: btn.dataset.btn, el: btn };
  const zone = node.closest("#joy");
  if (zone) return { kind: "joy", el: zone };
  return null;
}

  function paintHeld() {
    document.querySelectorAll("#touch [data-btn]").forEach((el) => {
      const name = el.dataset.btn;
      const down =
        [...pointers.values()].some((p) => p.kind === name) || [...fingers.values()].some((p) => p.kind === name);
      el.classList.toggle("held", down);
    });
  }

  function applyJoy(clientX, clientY, zone) {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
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

  function clearJoy() {
    joy = null;
    const knob = document.querySelector("#joy .knob");
    if (knob) knob.style.transform = "translate(0px, 0px)";
    recomputeMove();
  }

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (MOVE_KEYS[e.code] || e.code === "Space" || ACTION_KEYS[e.code] || e.code.startsWith("Shift")) {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.code === "Space") keyShoot = true;
    if (ACTION_KEYS[e.code]) {
      const name = ACTION_KEYS[e.code];
      if (!isSkillId(name) || skillAllowed(name)) pressAction(name);
    }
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
    fingers.clear();
    keyShoot = false;
    clearJoy();
    state.shootHeld = false;
    paintHeld();
    recomputeMove();
  });

  function onPointerDown(e) {
    if (e.pointerType === "touch") return;
    const btn = e.target.closest?.("[data-btn]");
    const zone = e.target.closest?.("#joy");
    const inTouch = document.getElementById("touch")?.contains(e.target);
    if (btn && inTouch) {
      e.preventDefault();
      pointers.set(e.pointerId, { kind: btn.dataset.btn });
      try {
        btn.setPointerCapture?.(e.pointerId);
      } catch {
        /* capture is optional; the window pointerup listener still ends the hold */
      }
      if (btn.dataset.btn !== "shoot") pressAction(btn.dataset.btn);
      paintHeld();
      recomputeShoot();
      return;
    }
    if (zone) {
      e.preventDefault();
      pointers.set(e.pointerId, { kind: "joy" });
      try {
        zone.setPointerCapture?.(e.pointerId);
      } catch {
        /* same as above */
      }
      applyJoy(e.clientX, e.clientY, zone);
    }
  }

  function onPointerMove(e) {
    if (e.pointerType === "touch") return;
    const info = pointers.get(e.pointerId);
    if (!info || info.kind !== "joy") return;
    const zone = document.getElementById("joy");
    if (zone) applyJoy(e.clientX, e.clientY, zone);
  }

  function onPointerUp(e) {
    if (e.pointerType === "touch") return;
    const info = pointers.get(e.pointerId);
    if (!info) return;
    pointers.delete(e.pointerId);
    if (info.kind === "joy") clearJoy();
    paintHeld();
    recomputeShoot();
  }

function onTouchStart(e) {
    const direct = controlFromElement(e.target);
    let used = false;
    for (const t of e.changedTouches) {
      const hit =
        controlFromElement(document.elementFromPoint(t.clientX, t.clientY)) || (fingers.size === 0 ? direct : null);
      if (!hit) continue;
      used = true;
      fingers.set(t.identifier, { kind: hit.kind });
      if (hit.kind === "joy") applyJoy(t.clientX, t.clientY, hit.el);
      else if (hit.kind !== "shoot") pressAction(hit.kind);
    }
    if (!used) return;
    e.preventDefault();
    paintHeld();
    recomputeShoot();
  }

  function onTouchMove(e) {
    let used = false;
    for (const t of e.changedTouches) {
      const info = fingers.get(t.identifier);
      if (info?.kind !== "joy") continue;
      const zone = document.getElementById("joy");
      if (!zone) continue;
      used = true;
      applyJoy(t.clientX, t.clientY, zone);
    }
    if (used) e.preventDefault();
  }

  function onTouchEnd(e) {
    let used = false;
    for (const t of e.changedTouches) {
      const info = fingers.get(t.identifier);
      if (!info) continue;
      used = true;
      fingers.delete(t.identifier);
      if (info.kind === "joy" && ![...fingers.values()].some((p) => p.kind === "joy")) clearJoy();
    }
    if (!used) return;
    e.preventDefault();
    paintHeld();
    recomputeShoot();
  }

  const root = document.getElementById("touch");
  root.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  document.addEventListener("touchstart", onTouchStart, { passive: false, capture: true });
  document.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
  document.addEventListener("touchend", onTouchEnd, { passive: false, capture: true });
  document.addEventListener("touchcancel", onTouchEnd, { passive: false, capture: true });

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return;
    if (!state.allowCourtShoot) return;
    if (e.button !== 0) return;
    pointers.set(e.pointerId, { kind: "court" });
    recomputeShoot();
  });
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  document.addEventListener("contextmenu", (e) => {
    if (e.target.closest?.("#touch")) e.preventDefault();
  });

  return {
    state,
    endFrame() {
      state.shootPressed = false;
      state.shootReleased = false;
      state.actions = {};
    },
  };
}
