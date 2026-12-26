// What a unit's counter says, and pictures of counters for the strip.
import { fleets } from "../data/tracks.ts";
import type { Track } from "../render/tracks.ts";
import { echelon, shortName } from "../data/words.ts";
import { type Face, PIXELS, draw } from "../render/face.ts";
import type { Arm } from "../render/signs.ts";
import type { Squadron, Unit } from "../sim/session.ts";
import type { Desk } from "./desk.ts";
import { worry } from "./worry.ts";

/** The sign for an arm of service, or for the part a battlegroup was made from. */
export const symbolOf = (u: { arm: number; group: number }): Arm =>
  u.group ? PARTS[u.group - 1] : (ARMS[u.arm] ?? "foot");
const ARMS = ["armour", "motor", "foot", "recon"] as const;
const PARTS = ["armour", "motor", "guns", "recon"] as const;

/** Losses show on the counter itself, and a broken unit looks it. */
const hurt = (strength: number, broken: boolean) =>
  Math.max(broken ? 3 : 0, [0.92, 0.75, 0.55, 0.35].filter((s) => strength < s).length);

/** The counter of a squadron. */
export function shipFace(desk: Desk, s: Squadron): Face {
  const { session, look } = desk;
  const { squadrons, theatres, theatre } = session.catalog;
  const row = squadrons[s.row];
  const craft = fleets[session.catalog.scenarios[row.scenario].key]?.[row.key] ?? "destroyer";
  const known = session.watching || s.side === session.side;
  return {
    ...squadronFace(theatres[theatre].nations[s.side] as Face["nation"], row.short, s.hull, {
      symbol: "ships",
      craft,
    }),
    affiliation: s.side === session.side ? "friendly" : "hostile",
    signs: desk.settings.signs,
    mark: s.fights ? "✦" : "",
    picked: look?.what === "ships" && look.id === s.id && known && !desk.menu,
  };
}

export function squadronFace(nation: Face["nation"], name: string, strength: number, track: Track): Face {
  return {
    nation,
    name,
    signs: "period",
    ...track,
    size: "",
    strength: Math.round(strength * 25) / 25,
    hurt: hurt(strength, false),
    mark: "",
    alarm: false,
    star: false,
    led: false,
    old: false,
    picked: false,
  };
}

export function faceOf(desk: Desk, u: Unit): Face {
  const { session } = desk;
  const { catalog } = session;
  const kind = catalog.units[u.row];
  const known = session.watching || u.side === session.side;
  const fighting = ["attacking", "defending"].includes(catalog.states[u.state]);
  const broken = catalog.states[u.state] === "broken";
  const bad = known ? worry(u, catalog.states, catalog.brokenAt) : null;
  return {
    nation: kind.nation as Face["nation"],
    signs: desk.settings.signs,
    // Half a mob is still a mob.
    symbol: symbolOf(kind.wild ? { ...u, group: 0 } : u),
    size: echelon(kind.name, u.group),
    name: shortName(session, u),
    strength: known ? Math.round(u.strength * 25) / 25 : -1,
    hurt: known ? hurt(u.strength, broken) : 0,
    mark: bad?.mark ?? (fighting ? "✦" : ""),
    alarm: !!bad?.alarm,
    star: u.led > 0,
    led: u.delegated > 0 && !session.watching,
    old: !u.seen && !known,
    picked: desk.picked.includes(u.id) && !desk.menu,
  };
}

const kept = new Map<string, string>();
let pen: CanvasRenderingContext2D | null = null;
/** The same face as an image. The strip shows who is picked by itself. */
export function picture(values: Face) {
  const face = { ...values, picked: false };
  const key = Object.values(face).join() + document.fonts.check("700 50px Geist");
  let url = kept.get(key);
  if (!url) {
    pen ??= Object.assign(document.createElement("canvas"), { width: PIXELS, height: PIXELS }).getContext(
      "2d",
    );
    draw(pen as CanvasRenderingContext2D, face);
    url = (pen as CanvasRenderingContext2D).canvas.toDataURL();
    if (kept.size > 400) kept.clear();
    kept.set(key, url);
  }
  return url;
}
