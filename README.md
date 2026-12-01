# Hoop District

A fictional 3D arcade basketball game. Three modes, one timing bar. Players, clubs, and marks are original. This is not a real league, and it does not use real league names, logos, or player photos.

## Play locally

From this folder:

```bash
python3 -m http.server 8080
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080).

Any static file server works. Opening `index.html` directly will not, because the game loads as ES modules.

## Controls

**Shot meter (every mode):** hold Shoot — Space, the left mouse button on the court, or the Shoot button — and release inside the green window. A higher shooting rating makes that window wider. A perfect release flashes green and is usually a swish. Slightly off rattles or banks. A bad release is short, long, or an airball.

**Desktop:** WASD or arrow keys to move. Hold Space to shoot, release in the green. N dunks, only within a few feet of the rim (otherwise it says TOO FAR). F pump-fake, C crossover, V spin, H hesitation, J step-back, X behind-the-back, U euro, T between-the-legs. E steals. B blocks. Q passes. Tab switches player. Esc pauses.

**Phone:** joystick plus the large buttons. Nothing depends on hover. Hold Shoot (the gold button) and release in the green — the press starts on finger-down. Dunk is the orange button and only works in close. Skill buttons are the grid above Shoot. Pick a celebration on the main menu; it plays after your makes.

**3-point contest CPU:** even the best fictional shooters miss. A higher rating still hits more, including on money balls, but nobody runs a perfect card.

## Modes

- **3-Point Contest** — five racks (corner, wing, top, wing, corner), five balls each. The last ball on a rack is a money ball worth 2. Then three CPU shooters run the same racks, and a scoreboard appears. You can skip their round.
- **1v1** — half court, first to 11, win by 2. You and the CPU use the same shot meter. Stamina drains when you run, fake, cross, steal, or block.
- **Team Match** — 5v5, four quarters of 45 seconds (about three to four minutes, plus overtime if it's tied). Arcade pace, not a simulation.

## GitHub Pages

This is a static site. `index.html` is at the root, and `.nojekyll` is included so Pages will not run Jekyll.

After this pull request is merged, Pages can be turned on by the repo owner: Settings → Pages → Deploy from branch → `main` → `/` (root). This project does not enable Pages itself.

## Credits

3D rendering uses [Three.js](https://threejs.org/) (MIT), vendored in `vendor/three.module.js`.
