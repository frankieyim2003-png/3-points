import { markURL } from "./marks.js";
import { formatHeight } from "./math.js";
import { greenHalfWidth, windowLabel } from "./rating.js";
import { roster, teamOf } from "./data.js";
import { CELEBRATIONS, LOADOUT_MAX, SKILL_MOVES, equippedSkillMoves, loadCele, saveCele, skillKeyLegend } from "./moves.js";

function duelKeyLine() {
  const skills = skillKeyLegend();
  return `Hold SPACE shoot · N dunk${skills ? " · " + skills : ""} · E steal · B block`;
}

function matchKeyLine() {
  const skills = skillKeyLegend();
  return `Hold SPACE shoot · N dunk · Q pass · Tab switch${skills ? " · " + skills : ""} · E steal · B block`;
}

function paintTrack(track, half, cursor, grade) {
  if (!track) return;
  const yellow = track.querySelector(".meter-yellow");
  const green = track.querySelector(".meter-green");
  const needle = track.querySelector(".meter-needle");
  const yHalf = Math.min(0.49, half + 0.04);
  yellow.style.left = (0.5 - yHalf) * 100 + "%";
  yellow.style.width = yHalf * 200 + "%";
  green.style.left = (0.5 - half) * 100 + "%";
  green.style.width = Math.max(1.2, half * 200) + "%";
  green.textContent = half >= 0.09 ? "PERFECT" : "";
  needle.style.left = cursor * 100 + "%";
  needle.style.background = grade === "green" ? "#b8ffd0" : grade === "near" ? "#ffe08a" : grade === "bad" || grade === "off" ? "#ff8d96" : "#fff";
}

function card(player, selected) {
  const team = teamOf(player);
  const half = greenHalfWidth(player.shoot);
  return `<button type="button" class="pcard ${selected ? "on" : ""}" data-id="${player.id}">
    <span class="swatch" style="background:${team.primary}; box-shadow: inset 0 0 0 2px ${team.accent}"></span>
    <span class="nm">${player.name}</span>
    <span class="meta">${player.pos} · ${formatHeight(player.height)} · ${team.short}</span>
    <span class="shot">SHOT ${player.shoot}</span>
    <span class="mini" aria-hidden="true"><i style="left:${(0.5 - half) * 100}%;width:${half * 200}%"></i></span>
    <span class="tag">${windowLabel(half)}</span>
  </button>`;
}

function ballIcon() {
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 16h24M16 4v24M8 8c4 3 6 5 6 8s-2 6-6 8M24 8c-4 3-6 5-6 8s2 6 6 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
}

function hoopIcon() {
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="5" width="20" height="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 19h16M10 19c1 6 4 8 6 8s5-2 6-8" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;
}

function meterBlock(id) {
  return `<div class="meter-track" id="${id}">
    <div class="meter-yellow"></div>
    <div class="meter-green"></div>
    <div class="meter-needle"></div>
  </div>
  <div class="meter-scale"><span>EARLY</span><span>GREEN</span><span>LATE</span></div>`;
}

export function createUI() {
  const menu = document.getElementById("menu");
  const hud = document.getElementById("hud");
  const touch = document.getElementById("touch");
  const callout = document.getElementById("callout");
  const flash = document.getElementById("flash");
  const overlay = document.getElementById("overlay");
  const meter = document.getElementById("meter");
  let callLeft = 0;
  let flashTimer = 0;

  const api = {
    showHome(onMode) {
      menu.innerHTML = `<div class="home-ui">
        <div class="brand">
          <div class="brand-mark">HD</div>
          <h1>HOOP<br>DISTRICT</h1>
          <p>A fictional arcade. Original players and clubs — no real leagues.</p>
        </div>
        <div class="demo-card">
          <div class="row"><span id="demo-name">Warming up</span><span class="tag" id="demo-tag">GREEN WINDOW</span></div>
          ${meterBlock("demo-meter")}
        </div>
        <div class="cele-row">
          <div class="section-label">YOUR CELEBRATION</div>
          <div class="cele-picks">${CELEBRATIONS.map((c) => `<button type="button" class="cele ${c.id === loadCele() ? "on" : ""}" data-cele="${c.id}">${c.name}</button>`).join("")}</div>
          <p class="cele-blurb" id="cele-blurb">${CELEBRATIONS.find((c) => c.id === loadCele()).blurb}</p>
        </div>
        <div class="mode-list">
          <button type="button" class="mode-btn" data-mode="contest"><strong>3-Point Contest</strong><span>Five racks. Five balls. Last ball is worth 2. Then the CPU field.</span></button>
          <button type="button" class="mode-btn" data-mode="duel"><strong>1v1 to 11</strong><span>Half court. Win by 2. Pick up to four skill moves, then tip off.</span></button>
          <button type="button" class="mode-btn" data-mode="match"><strong>Team Match</strong><span>5v5, four short quarters. Pick up to four skill moves, then jump ball.</span></button>
        </div>
      </div>`;
      menu.querySelectorAll("[data-mode]").forEach((btn) => {
        btn.addEventListener("click", () => onMode(btn.dataset.mode));
      });
      menu.querySelectorAll("[data-cele]").forEach((btn) => {
        btn.addEventListener("click", () => {
          saveCele(btn.dataset.cele);
          menu.querySelectorAll("[data-cele]").forEach((el) => el.classList.toggle("on", el === btn));
          const cele = CELEBRATIONS.find((c) => c.id === btn.dataset.cele);
          const blurb = document.getElementById("cele-blurb");
          if (blurb && cele) blurb.textContent = cele.blurb;
        });
      });
    },
    paintDemo(player, cursor) {
      const name = document.getElementById("demo-name");
      const tag = document.getElementById("demo-tag");
      const track = document.getElementById("demo-meter");
      if (!name || !track) return;
      const half = greenHalfWidth(player.shoot);
      name.textContent = `${player.name} · SHOT ${player.shoot}`;
      tag.textContent = windowLabel(half);
      paintTrack(track, half, cursor, null);
    },
    showContestSelect({ players, selectedId, best, onPick, onStart, onBack }) {
      menu.innerHTML = `<div class="sheet">
        <div class="sheet-head">
          <h2>3-Point Contest</h2>
          <p>Scroll the list. Higher shooting rating, wider green. Best: ${best}</p>
          ${meterBlock("sheet-meter")}
          <div class="hint" id="sheet-caption"></div>
          <div class="row-btns">
            <button type="button" class="text-btn ghost" id="back">Menu</button>
            <button type="button" class="text-btn gold" id="start">Start contest</button>
          </div>
        </div>
        <div class="cards">${players.map((p) => card(p, p.id === selectedId)).join("")}</div>
      </div>`;
      menu.querySelector("#back").onclick = onBack;
      menu.querySelector("#start").onclick = onStart;
      menu.querySelectorAll(".pcard").forEach((el) => {
        el.onclick = () => onPick(el.dataset.id);
      });
    },
    paintSheet(player, cursor) {
      const track = document.getElementById("sheet-meter");
      const cap = document.getElementById("sheet-caption");
      if (!track || !player) return;
      const half = greenHalfWidth(player.shoot);
      paintTrack(track, half, cursor, null);
      if (cap) cap.textContent = `${player.name} · SHOT ${player.shoot} · ${windowLabel(half)}`;
    },
    showDuelSelect({ players, youId, cpuId, focus, onYou, onCpu, onStart, onBack }) {
      menu.innerHTML = `<div class="sheet">
        <div class="sheet-head">
          <h2>1v1 to 11</h2>
          <p>Pick both shooters. The green bar is the perfect-release window.</p>
          ${meterBlock("sheet-meter")}
          <div class="hint" id="sheet-caption"></div>
          <div class="row-btns">
            <button type="button" class="text-btn ghost" id="back">Menu</button>
            <button type="button" class="text-btn gold" id="start">Choose skills</button>
          </div>
        </div>
        <div class="section-label">YOU</div>
        <div class="cards">${players.map((p) => card(p, p.id === youId)).join("")}</div>
        <div class="section-label">CPU</div>
        <div class="cards" id="cpu-cards">${players.map((p) => card(p, p.id === cpuId)).join("")}</div>
      </div>`;
      menu.querySelector("#back").onclick = onBack;
      menu.querySelector("#start").onclick = onStart;
      const grids = menu.querySelectorAll(".cards");
      grids[0].querySelectorAll(".pcard").forEach((el) => {
        el.onclick = () => onYou(el.dataset.id);
      });
      grids[1].querySelectorAll(".pcard").forEach((el) => {
        el.onclick = () => onCpu(el.dataset.id);
      });
      api._duelFocus = focus;
    },
    showMatchSelect({ teams, homeId, awayId, onHome, onAway, onStart, onBack }) {
      const cardTeam = (team, on) => {
        const players = roster(team);
        const bars = players
          .map((p) => {
            const h = greenHalfWidth(p.shoot);
            return `<span><b style="width:${Math.max(8, h * 200)}%"></b></span>`;
          })
          .join("");
        return `<button type="button" class="tcard ${on ? "on" : ""}" data-id="${team.id}">
          <img alt="" src="${markURL(team)}" />
          <span><strong>${team.name}</strong><em>Avg shot ${Math.round(players.reduce((s, p) => s + p.shoot, 0) / players.length)}</em>
          <span class="tinies">${bars}</span></span>
        </button>`;
      };
      menu.innerHTML = `<div class="sheet">
        <div class="sheet-head">
          <h2>Team Match</h2>
          <p>Four quarters, 45 seconds each. Bars show each player's green window.</p>
          <div class="row-btns">
            <button type="button" class="text-btn ghost" id="back">Menu</button>
            <button type="button" class="text-btn gold" id="start">Choose skills</button>
          </div>
        </div>
        <div class="section-label">YOUR CLUB</div>
        <div class="tgrid" id="home-grid">${teams.map((t) => cardTeam(t, t.id === homeId)).join("")}</div>
        <div class="section-label">OPPONENT</div>
        <div class="tgrid" id="away-grid">${teams.map((t) => cardTeam(t, t.id === awayId)).join("")}</div>
      </div>`;
      menu.querySelector("#back").onclick = onBack;
      menu.querySelector("#start").onclick = onStart;
      menu.querySelectorAll("#home-grid .tcard").forEach((el) => {
        el.onclick = () => onHome(el.dataset.id);
      });
      menu.querySelectorAll("#away-grid .tcard").forEach((el) => {
        el.onclick = () => onAway(el.dataset.id);
      });
    },
    showLoadout({ confirmLabel, selected, note, warn, onToggle, onConfirm, onBack }) {
      const count = selected.length;
      const full = count >= LOADOUT_MAX;
      const blocked = count > LOADOUT_MAX;
      const prior = menu.querySelector(".loadout-sheet");
      const scroll = prior ? prior.scrollTop : 0;
      const cards = SKILL_MOVES.map((move) => {
        const on = selected.includes(move.id);
        const locked = full && !on;
        return `<button type="button" class="skill-card${on ? " on" : ""}${locked ? " locked" : ""}" data-skill="${move.id}" aria-pressed="${on ? "true" : "false"}">
          <span class="skill-top"><span class="skill-key">${move.key}</span><span class="pick-mark">${on ? "EQUIPPED" : locked ? "FULL" : "OPEN"}</span></span>
          <span class="skill-name">${move.name}</span>
          <span class="skill-blurb">${move.blurb}</span>
        </button>`;
      }).join("");
      menu.innerHTML = `<div class="sheet loadout-sheet">
        <div class="sheet-head">
          <h2>Skill loadout</h2>
          <p>Pick up to 4. Dunk, shoot, pass, switch, steal, and block always stay.</p>
          <div class="loadout-count" id="loadout-count">${count} of ${LOADOUT_MAX} selected</div>
          <p class="loadout-note${warn ? " warn" : ""}" id="loadout-note">${note || ""}</p>
          <div class="row-btns">
            <button type="button" class="text-btn ghost" id="back">Back</button>
            <button type="button" class="text-btn gold" id="start"${blocked ? " disabled" : ""}>${confirmLabel}</button>
          </div>
        </div>
        <div class="loadout-grid">${cards}</div>
      </div>`;
      const sheet = menu.querySelector(".loadout-sheet");
      if (sheet) sheet.scrollTop = scroll;
      menu.querySelector("#back").onclick = onBack;
      menu.querySelector("#start").onclick = () => {
        if (selected.length > LOADOUT_MAX) return;
        onConfirm();
      };
      menu.querySelectorAll("[data-skill]").forEach((el) => {
        el.onclick = () => onToggle(el.dataset.skill);
      });
    },
    clearMenu() {
      menu.innerHTML = "";
    },
    mountContestHud(onUi) {
      hud.innerHTML = `<div class="topbar">
        <button type="button" class="icon-btn" data-ui="pause" aria-label="Pause">II</button>
        <div class="scoreblock"><div class="label">SCORE</div><div class="big" id="c-score">0</div></div>
        <div class="rackblock">
          <strong id="c-rack">Rack 1</strong>
          <div class="dots" id="c-dots"></div>
          <div class="money-flag" id="c-money"></div>
        </div>
      </div>
      <div class="fieldboard" id="c-field"></div>
      <div id="c-extra"></div>
      <div class="keys">Hold SPACE or the Shoot button. Release in the green.</div>`;
      hud.onclick = (e) => {
        const b = e.target.closest("[data-ui]");
        if (b) onUi(b.dataset.ui);
      };
    },
    updateContestHud({ score, rackLabel, ball, makes, money, fieldHtml, skip }) {
      const s = document.getElementById("c-score");
      if (!s) return;
      s.textContent = String(score);
      document.getElementById("c-rack").textContent = rackLabel;
      const dots = document.getElementById("c-dots");
      dots.innerHTML = [0, 1, 2, 3, 4]
        .map((i) => {
          const made = makes[i];
          const cls = [
            i === ball ? "now" : "",
            i < ball ? "spent" : "",
            made ? "make" : "",
            i === 4 ? "money" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return `<i class="${cls}"></i>`;
        })
        .join("");
      document.getElementById("c-money").textContent = money ? "MONEY BALL · WORTH 2" : "MAKE = 1";
      document.getElementById("c-field").innerHTML = fieldHtml;
      document.getElementById("c-extra").innerHTML = skip
        ? `<div class="topbar"><button type="button" class="text-btn ghost skip" data-ui="skip">Skip to scoreboard</button></div>`
        : "";
    },
    mountDuelHud(onUi) {
      hud.innerHTML = `<div class="duelbar">
        <button type="button" class="icon-btn" data-ui="pause" aria-label="Pause">II</button>
        <div class="teamchip"><div><div class="nm" id="d-you-name"></div><div class="pts" id="d-you">0</div></div></div>
        <div class="clockbox"><div class="q">TO 11</div><div class="time" id="d-need">WIN BY 2</div></div>
        <div class="teamchip" style="justify-content:flex-end"><div style="text-align:right"><div class="nm" id="d-cpu-name"></div><div class="pts" id="d-cpu">0</div></div></div>
      </div>
      <div class="subhud">
        <div>YOU <span class="stam"><b id="d-stam-you"></b></span></div>
        <div><span class="stam"><b id="d-stam-cpu"></b></span> CPU</div>
      </div>
      <div class="keys">${duelKeyLine()}</div>`;
      hud.onclick = (e) => {
        const b = e.target.closest("[data-ui]");
        if (b) onUi(b.dataset.ui);
      };
    },
    updateDuelHud({ youName, cpuName, you, cpu, youStam, cpuStam, note }) {
      const el = document.getElementById("d-you");
      if (!el) return;
      el.textContent = String(you);
      document.getElementById("d-cpu").textContent = String(cpu);
      document.getElementById("d-you-name").textContent = youName;
      document.getElementById("d-cpu-name").textContent = cpuName;
      document.getElementById("d-stam-you").style.width = youStam + "%";
      document.getElementById("d-stam-cpu").style.width = cpuStam + "%";
      document.getElementById("d-need").textContent = note;
    },
    mountMatchHud(onUi) {
      hud.innerHTML = `<div class="matchbar">
        <button type="button" class="icon-btn" data-ui="pause" aria-label="Pause">II</button>
        <div class="teamchip"><img id="m-home-mark" alt="" /><div><div class="nm" id="m-home-name"></div><div class="pts" id="m-home">0</div></div></div>
        <div class="clockbox"><div class="q" id="m-q">Q1</div><div class="time" id="m-clock">0:45</div><div class="tiny-label" id="m-shot">SHOT 18</div></div>
        <div class="teamchip"><div style="text-align:right;flex:1"><div class="nm" id="m-away-name"></div><div class="pts" id="m-away">0</div></div><img id="m-away-mark" alt="" /></div>
      </div>
      <div class="subhud"><div id="m-ctrl"></div><div id="m-poss"></div></div>
      <div id="m-banner" class="banner" hidden></div>
      <div class="keys">${matchKeyLine()}</div>`;
      hud.onclick = (e) => {
        const b = e.target.closest("[data-ui]");
        if (b) onUi(b.dataset.ui);
      };
    },
    updateMatchHud(data) {
      if (!document.getElementById("m-home")) return;
      document.getElementById("m-home").textContent = String(data.home);
      document.getElementById("m-away").textContent = String(data.away);
      document.getElementById("m-home-name").textContent = data.homeName;
      document.getElementById("m-away-name").textContent = data.awayName;
      document.getElementById("m-home-mark").src = data.homeMark;
      document.getElementById("m-away-mark").src = data.awayMark;
      document.getElementById("m-q").textContent = data.quarter;
      document.getElementById("m-clock").textContent = data.clock;
      document.getElementById("m-shot").textContent = "SHOT " + data.shot;
      document.getElementById("m-ctrl").textContent = data.control;
      document.getElementById("m-poss").textContent = data.poss;
      const banner = document.getElementById("m-banner");
      if (data.banner) {
        banner.hidden = false;
        banner.textContent = data.banner;
      } else banner.hidden = true;
    },
    clearHud() {
      hud.innerHTML = "";
    },
    mountTouch(kind) {
      const equipped = equippedSkillMoves();
      const skills = equipped.length
        ? `<div class="skill-pad">${equipped
            .map((move) => `<button type="button" data-btn="${move.id}">${move.hud}</button>`)
            .join("")}</div>`
        : "";
      if (kind === "contest") {
        touch.innerHTML = `<div class="touch-bar contest-touch"><button type="button" class="btn-shoot" data-btn="shoot"><span class="ico">${ballIcon()}</span>SHOOT</button></div>`;
        return;
      }
      const joy = `<div class="joystick" id="joy"><div class="knob"></div></div>`;
      if (kind === "duel") {
        touch.innerHTML = `<div class="touch-bar">
          ${joy}
          <div class="pad-col">
            ${skills}
            <div class="play-cluster">
              <button type="button" data-btn="steal">STEAL</button>
              <button type="button" data-btn="block">BLOCK</button>
              <button type="button" class="btn-dunk" data-btn="dunk"><span class="ico">${hoopIcon()}</span>DUNK</button>
              <button type="button" class="btn-shoot" data-btn="shoot"><span class="ico">${ballIcon()}</span>SHOOT</button>
            </div>
          </div>
        </div>`;
        return;
      }
      if (kind === "match") {
        touch.innerHTML = `<div class="touch-bar">
          ${joy}
          <div class="pad-col">
            ${skills}
            <div class="play-cluster">
              <button type="button" data-btn="pass">PASS</button>
              <button type="button" data-btn="switch">SWITCH</button>
              <button type="button" data-btn="steal">STEAL</button>
              <button type="button" data-btn="block">BLOCK</button>
              <button type="button" class="btn-dunk" data-btn="dunk"><span class="ico">${hoopIcon()}</span>DUNK</button>
              <button type="button" class="btn-shoot" data-btn="shoot"><span class="ico">${ballIcon()}</span>SHOOT</button>
            </div>
          </div>
        </div>`;
        return;
      }
      touch.innerHTML = "";
    },
    setMeter({ show, name, rating, half, cursor, grade, hint }) {
      meter.hidden = !show;
      if (!show) return;
      meter.querySelector(".who").innerHTML = `<span>${name}</span><span>SHOT ${rating}</span>`;
      paintTrack(meter.querySelector(".meter-track"), half, cursor, grade);
      meter.querySelector(".hint").textContent = hint || "HOLD, THEN RELEASE IN THE GREEN";
    },
    hideMeter() {
      meter.hidden = true;
    },
    callout(text, kind = "info") {
      callout.textContent = text;
      callout.className = "show " + kind;
      callLeft = 0.85;
    },
    tick(dt) {
      if (callLeft > 0) {
        callLeft -= dt;
        if (callLeft <= 0) callout.className = "";
      }
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) flash.className = "";
      }
    },
    flash(kind) {
      flash.className = kind;
      flashTimer = 0.28;
    },
    showOverlay(html, bind) {
      overlay.hidden = false;
      overlay.innerHTML = `<div class="modal">${html}</div>`;
      if (bind) bind(overlay);
    },
    hideOverlay() {
      overlay.hidden = true;
      overlay.innerHTML = "";
    },
    resetFx() {
      callout.className = "";
      callout.textContent = "";
      callLeft = 0;
      flash.className = "";
      flashTimer = 0;
    },
  };
  return api;
}

export function clockString(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
