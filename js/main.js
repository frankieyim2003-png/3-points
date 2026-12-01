import { startGame } from "./game.js";

const canvas = document.getElementById("view");

try {
  startGame(canvas);
} catch (err) {
  console.error(err);
  const menu = document.getElementById("menu");
  menu.innerHTML = `<div class="sheet"><h2>Couldn't start the court</h2><p>${String(err && err.message ? err.message : err)}</p></div>`;
}
