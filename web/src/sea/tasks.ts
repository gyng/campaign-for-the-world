import { BATTLES, number } from "../data/battles.ts";
import { bearing } from "../data/narrows.ts";
import type { Day, Ship, Point } from "./day.ts";

export const escort = (day: Day, s: Ship) => day.catalog.classes[day.catalog.ships[s.id].class].screen;
export function available(day: Day, s: Ship) {
  const group = (q: Ship) => (day.groups[q.group].joined ? day.lead.id : q.group);
  return day.ships.some(
    (q) =>
      q !== s && group(q) === group(s) && escort(day, q) && q.fate === "sails" && q.hunts < 0 && q.beside < 0,
  );
}
export function nearest(day: Day, s: Ship) {
  if (!s || escort(day, s) || !(s.fate === "sails" || s.fate === "behind")) return;
  const far = (f: { x: number; y: number }) => Math.hypot(f.x - s.x, f.y - s.y);
  return day.fish
    .filter(
      (f) => f.side !== s.side && f.left > 0 && far(f) <= 6.5 && (s.x - f.x) * f.wx + (s.y - f.y) * f.wy > 0,
    )
    .sort((a, b) => far(a) - far(b))[0];
}
export function water(day: Day, id: number) {
  const { water, until } = day.crew(id);
  return number(water) + " in water · " + Math.max(0, Math.ceil((until - day.hud.tick) / 60)) + " min left";
}
export function aim(day: Day) {
  const { catalog, hud, lead: g } = day;
  let left = 0,
    x = g.x,
    y = g.y;
  for (const [px, py] of g.course) {
    left += Math.hypot(px - x, py - y);
    x = px;
    y = py;
  }
  const cargo = BATTLES[day.battle].cargo;
  const all = catalog.ships.reduce((n, s) => n + (cargo ? s.cargo : s.crew), 0);
  const sailing = day.ships.filter((s) => s.fate === "sails" || s.fate === "behind");
  const men = (ships: Ship[]) =>
    ships.reduce((n, s) => n + catalog.ships[s.id].crew + day.crew(s.id).aboard, 0);
  const behind = cargo ? hud.behind : men(sailing.filter((s) => s.fate === "behind"));
  const safe = cargo ? hud.sails + hud.through : men(sailing) + day.passage[2] - behind;
  const lost = all - safe - behind;
  const label = cargo ? number(safe) + " t" : number(men(sailing)) + " men · " + sailing.length + " ships";
  return { safe, behind, lost, label, km: number(left) + " km to go" };
}

export type Task = {
  id: string;
  title: string;
  op: "choice" | "signal" | "helm" | "turn" | "star" | "hunt" | "ship" | "raid" | "screen";
  who: number;
  way?: Point;
  urgent?: boolean;
  done?: number;
};
export function tasks(day: Day, answered: ReadonlySet<string> = new Set()) {
  const { ships, lead: g, hud, catalog, contacts } = day;
  const battle = BATTLES[day.battle];
  const out: Task[] = [];
  if (battle.individual) {
    for (const s of ships) {
      if (nearest(day, s) && day.crew(s.id).helm <= hud.tick)
        out.push({
          id: "helm" + s.id,
          title: "Turn " + catalog.ships[s.id].name.replace(/^HMS /, "") + " along tracks",
          op: "helm",
          who: s.id,
          urgent: true,
        });
    }
  } else if (g.comb && !(g.turn && g.tx * g.comb[0] + g.ty * g.comb[1] > 0.94))
    out.push({ id: "turn", title: "Turn along the torpedoes", op: "turn", who: g.id, urgent: true });
  const far = (c: { x: number; y: number }) => Math.hypot(c.x - g.mx, c.y - g.my);
  const near = contacts.filter((c) => !c.harmless).sort((a, b) => far(a) - far(b));
  if (
    battle.night &&
    hud.gloom &&
    hud.shells &&
    !hud.star &&
    near.some((c) => c.sort === "boat" && far(c) < 12)
  )
    out.push({ id: "star", title: battle.says.star, op: "star", who: 0, urgent: true });
  for (const s of ships
    .filter((s) => !s.side && s.asks > 0)
    .sort((a, b) => day.cargo(b.id) - day.cargo(a.id)))
    out.push({ id: "slow" + s.id, title: battle.says.asks(catalog.ships[s.id].name), op: "ship", who: s.id });
  for (const s of ships)
    if (day.crew(s.id).water && !ships.some((q) => q.beside === s.id) && available(day, s))
      out.push({
        id: "rescue" + s.id,
        title: "Pick up survivors · " + catalog.ships[s.id].name.replace(/^H(MA|M)S /, ""),
        op: "ship",
        who: s.id,
      });
  const sub = near.find((c) => c.sort === "submarine" && far(c) < 30 && !ships.some((s) => s.hunts === c.id));
  if (sub && g.seats) out.push({ id: "sub" + sub.id, title: battle.says.hunt, op: "hunt", who: sub.id });
  const flights = day.flights.filter(
    (f) => !f.side && (f.stand === "ready" || f.stand === "air") && f.task !== "home" && f.rounds > 0,
  );
  const raids = near.filter((c) => c.sort === "raid" && (c.x - g.mx) * c.wx + (c.y - g.my) * c.wy <= 0);
  const raid = raids.find((c) => !day.flights.some((f) => !f.side && f.task === "raid" && f.a === c.of));
  if (battle.carriers && raid && flights.some((f) => f.task !== "raid")) {
    const name = raid.level > 2 ? catalog.aircraft[raid.row].name + ", " + raid.count : "raid";
    out.push({ id: "raid" + raid.id, title: "Send fighters at " + name, op: "raid", who: raid.id });
  }
  const danger = near.find((c) => c.sort === "boat" || (raids.includes(c) && c.level > 1 && c.high < 1));
  if (danger && g.seats && far(danger) > 0) {
    const dx = (danger.x - g.mx) / far(danger),
      dy = (danger.y - g.my) / far(danger);
    if (g.tight < 0.6 || g.sx * dx + g.sy * dy < 0.85)
      out.push({
        id: "screen" + danger.id,
        title: "Destroyers to the " + bearing(dx, dy),
        op: "screen",
        who: danger.id,
        way: [dx, dy],
      });
  }
  const choice = battle.choices.find((c) => day.passage[c.flag] && !answered.has(c.op));
  if (choice) out.push({ id: choice.op, title: choice.todo, op: "choice", who: 0 });
  const { signal } = battle;
  if (
    signal &&
    !day.passage[7] &&
    !day.groups[signal.group].through &&
    hud.minutes >= signal.window[0] &&
    hud.minutes < signal.window[1]
  )
    out.push({ id: "signal", title: "Call for air cover", op: "signal", who: signal.group });
  return out;
}
// A lower priority job merely pushed out of view has not been done.
export function lines(now: Task[], before: Task[], clock: number) {
  const past = before
    .filter((t) => !now.some((n) => n.id === t.id) && (t.done === undefined || clock - t.done < 4))
    .map((t) => ({ ...t, done: t.done ?? clock }));
  return [...now, ...past].slice(0, 3);
}
