import { hulls } from "../data/tracks.ts";
import type { Face } from "../render/face.ts";
import { squadronFace } from "../ui/faces.ts";
import type { Bridge } from "./bridge.ts";
import type { Ship } from "./day.ts";
import { level, limitOf, report, shortShip } from "./damage.ts";

export function shipCounter(
  { day, settings, harm, trends, battle }: Bridge,
  s: Ship,
  screen?: { ready: number; all: number },
) {
  const { catalog } = day;
  const { name, key, class: index } = catalog.ships[s.id];
  const kind = catalog.classes[index].key;
  const nation = catalog.flags[s.side] as Face["nation"];
  const ships = hulls[nation];
  const face = squadronFace(
    nation,
    screen ? "DD" : (battle.short[key] ?? shortShip(name)),
    screen ? screen.ready / screen.all : 1,
    {
      symbol: "ships",
      craft: ships[key] ?? ships[kind],
    },
  );
  face.signs = settings.signs;
  if (screen) {
    face.mark = String(screen.ready);
    return { face, lines: ["Destroyer screen, " + screen.ready] };
  }
  const helper = day.ships.find((d) => d.beside === s.id);
  const tow = helper && catalog.ships[helper.id].name;
  face.strength = -1;
  face.sunk = s.fate === "sunk";
  face.water = face.sunk ? 1 : level(s.flood);
  face.limit = limitOf(harm, s.coast, !!helper);
  face.trend = face.sunk || !face.water ? 0 : (trends[s.id] ?? 0);
  face.fire = face.sunk ? 0 : Math.ceil(Math.min(1, s.fire) * 3);
  face.hurt = face.fire ? 2 : 0;
  const lines = report(s, name, kind, tow, face.trend);
  if (s.rain) {
    face.mark = "☂";
    lines.push("In rain");
  }
  if (s.beside >= 0)
    lines.push((day.crew(s.beside).water ? "Rescuing from " : "Standing by ") + catalog.ships[s.beside].name);
  if (day.crew(s.id).aboard) lines.push(day.crew(s.id).aboard + " survivors aboard");
  return { face, lines };
}
