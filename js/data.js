/** Fictional roster and clubs. Original names, original marks. */

export const TEAMS = [
  {
    id: "lanterns",
    name: "Harbor Lanterns",
    short: "Lanterns",
    primary: "#17356b",
    accent: "#e3b341",
    ink: "#f6f1e4",
    roster: ["leo", "jonah", "casper", "tariq", "hugo"],
  },
  {
    id: "wolves",
    name: "Cedar Wolves",
    short: "Wolves",
    primary: "#1c4a38",
    accent: "#d5dde4",
    ink: "#f4f7f8",
    roster: ["ellis", "nico", "idris", "malik", "andre"],
  },
  {
    id: "sparks",
    name: "Metro Sparks",
    short: "Sparks",
    primary: "#5c2d91",
    accent: "#f2c14e",
    ink: "#f8f3e6",
    roster: ["soren", "roman", "mina", "omar", "petra"],
  },
  {
    id: "forge",
    name: "Ironvale Forge",
    short: "Forge",
    primary: "#8c3030",
    accent: "#d7d7d7",
    ink: "#f7f4f2",
    roster: ["benny", "rhett", "paulina", "dax", "yuri"],
  },
];

export const PLAYERS = [
  { id: "leo", teamId: "lanterns", name: "Leo Marquette", pos: "PG", num: 11, height: 6.25, shoot: 96, speed: 91, handle: 90, defense: 68, stam: 86, build: "lean", style: "quick", skin: "#e0b090", hair: "fade", hairColor: "#2a211c", band: true },
  { id: "jonah", teamId: "lanterns", name: "Jonah Reed", pos: "SF", num: 25, height: 6.58, shoot: 86, speed: 82, handle: 75, defense: 88, stam: 88, build: "athletic", style: "normal", skin: "#8d5a3c", hair: "short", hairColor: "#1a1412" },
  { id: "casper", teamId: "lanterns", name: "Casper Nguyen", pos: "SG", num: 14, height: 6.33, shoot: 94, speed: 74, handle: 72, defense: 63, stam: 80, build: "lean", style: "high-arc", skin: "#f0d0b0", hair: "crop", hairColor: "#3a2a22", band: true },
  { id: "tariq", teamId: "lanterns", name: "Tariq Holm", pos: "PF", num: 41, height: 6.83, shoot: 83, speed: 70, handle: 64, defense: 82, stam: 84, build: "lean", style: "high-arc", skin: "#c48a62", hair: "curls", hairColor: "#241812" },
  { id: "hugo", teamId: "lanterns", name: "Hugo Pell", pos: "C", num: 15, height: 7.0, shoot: 60, speed: 60, handle: 46, defense: 86, stam: 78, build: "massive", style: "soft", skin: "#f2d2b8", hair: "bald", hairColor: "#f2d2b8" },

  { id: "ellis", teamId: "wolves", name: "Ellis Drummond", pos: "PG", num: 2, height: 6.08, shoot: 68, speed: 86, handle: 93, defense: 78, stam: 94, build: "compact", style: "normal", skin: "#e8c4a4", hair: "fade", hairColor: "#3a2c24" },
  { id: "nico", teamId: "wolves", name: "Nico Amaro", pos: "SG", num: 21, height: 6.42, shoot: 80, speed: 89, handle: 84, defense: 77, stam: 90, build: "athletic", style: "normal", skin: "#8a4b2f", hair: "curls", hairColor: "#1a100c" },
  { id: "idris", teamId: "wolves", name: "Idris Cole", pos: "SF", num: 19, height: 6.67, shoot: 93, speed: 79, handle: 76, defense: 81, stam: 87, build: "lean", style: "high-arc", skin: "#6b3a2a", hair: "braids", hairColor: "#140e0c" },
  { id: "malik", teamId: "wolves", name: "Malik Broussard", pos: "PF", num: 44, height: 6.75, shoot: 73, speed: 77, handle: 66, defense: 87, stam: 89, build: "strong", style: "normal", skin: "#4a2c22", hair: "short", hairColor: "#120c0a" },
  { id: "andre", teamId: "wolves", name: "Andre Voss", pos: "C", num: 31, height: 6.92, shoot: 56, speed: 63, handle: 44, defense: 95, stam: 82, build: "massive", style: "soft", skin: "#d7a574", hair: "bald", hairColor: "#d7a574" },

  { id: "soren", teamId: "sparks", name: "Soren Vale", pos: "PG", num: 4, height: 6.17, shoot: 98, speed: 81, handle: 83, defense: 58, stam: 76, build: "slight", style: "high-arc", skin: "#f3d5be", hair: "crop", hairColor: "#c4a574", band: true },
  { id: "roman", teamId: "sparks", name: "Roman Blake", pos: "SG", num: 27, height: 6.5, shoot: 63, speed: 92, handle: 88, defense: 74, stam: 86, build: "athletic", style: "flat", skin: "#7a4a32", hair: "fade", hairColor: "#1c1410" },
  { id: "mina", teamId: "sparks", name: "Mina Solano", pos: "SF", num: 12, height: 6.33, shoot: 90, speed: 84, handle: 79, defense: 76, stam: 88, build: "lean", style: "quick", skin: "#e7b898", hair: "bun", hairColor: "#2a1c16", band: true },
  { id: "omar", teamId: "sparks", name: "Omar Quill", pos: "PF", num: 20, height: 6.67, shoot: 76, speed: 75, handle: 67, defense: 84, stam: 85, build: "strong", style: "normal", skin: "#c68658", hair: "short", hairColor: "#24160f" },
  { id: "petra", teamId: "sparks", name: "Petra Lang", pos: "C", num: 45, height: 6.5, shoot: 84, speed: 72, handle: 60, defense: 80, stam: 83, build: "athletic", style: "high-arc", skin: "#f0c8a8", hair: "braids", hairColor: "#6a4030" },

  { id: "benny", teamId: "forge", name: "Benny Frost", pos: "PG", num: 5, height: 6.0, shoot: 57, speed: 94, handle: 91, defense: 91, stam: 96, build: "compact", style: "flat", skin: "#f6d7c0", hair: "fade", hairColor: "#4a3428" },
  { id: "rhett", teamId: "forge", name: "Rhett Calder", pos: "SG", num: 22, height: 6.42, shoot: 88, speed: 83, handle: 80, defense: 73, stam: 84, build: "athletic", style: "normal", skin: "#e0b090", hair: "crop", hairColor: "#2c211c" },
  { id: "paulina", teamId: "forge", name: "Paulina Varga", pos: "SF", num: 9, height: 6.42, shoot: 85, speed: 81, handle: 74, defense: 83, stam: 89, build: "lean", style: "normal", skin: "#f0d2b4", hair: "bun", hairColor: "#3a241c" },
  { id: "dax", teamId: "forge", name: "Dax Moreau", pos: "PF", num: 40, height: 6.75, shoot: 69, speed: 74, handle: 62, defense: 88, stam: 87, build: "strong", style: "flat", skin: "#8d5e42", hair: "short", hairColor: "#1a120e" },
  { id: "yuri", teamId: "forge", name: "Yuri Petrov", pos: "C", num: 52, height: 7.17, shoot: 51, speed: 54, handle: 40, defense: 93, stam: 76, build: "massive", style: "soft", skin: "#e8cbb8", hair: "bald", hairColor: "#e8cbb8" },
];

const teamMap = new Map(TEAMS.map((t) => [t.id, t]));
const playerMap = new Map(PLAYERS.map((p) => [p.id, p]));

export function teamById(id) {
  return teamMap.get(id);
}

export function playerById(id) {
  return playerMap.get(id);
}

export function teamOf(player) {
  return teamById(player.teamId);
}

export function roster(team) {
  return team.roster.map((id) => playerById(id));
}

export function playersByShot() {
  return [...PLAYERS].sort((a, b) => b.shoot - a.shoot || a.name.localeCompare(b.name));
}
