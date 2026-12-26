import { BATTLES } from "../data/battles.ts";
// Who speaks up at sea, and when: the lookout on the bridge and the fighter pilots. One voice at a time, warnings first, and
// only words that are true at that moment. The recordings are played as they are.
import { CALLS, PILOTS } from "../data/sound.ts";
import type { Contact, Day, SeaEvent } from "./day.ts";

/** Seconds before the same words may come again, and of silence after somebody has spoken. */
const STALE = { call: 24, pilot: 50, idle: 400 };
const PAUSE = 0.7;
/** Seconds of quiet before a pilot talks of something else. */
const BORED = [45, 100];
/** A warning that waits longer than this is no longer one. */
const LATE = 3;

type Line = { file: string; gain: number; rank: number };
type Pilot = (typeof PILOTS)[number];

/** Where something is, in degrees from the bow of the convoy, left below zero. */
export function bearing(way: { fx: number; fy: number; mx: number; my: number }, x: number, y: number) {
  const [dx, dy] = [x - way.mx, y - way.my];
  // South is down in the numbers, so right is positive.
  return (Math.atan2(way.fx * dy - way.fy * dx, way.fx * dx + way.fy * dy) * 180) / Math.PI;
}

export class Talk {
  private readonly day: Day;
  private readonly speak: (file: string, gain: number) => Promise<number>;
  private clock = 0;
  private free = 0;
  private busy = false;
  private queue: (Line & { at: number })[] = [];
  private said = new Map<string, number>();
  private next = 30;
  private dived = new Set<number>();
  private fought = new Set<number>();

  /** `speak` plays a file and says how many seconds it lasts. */
  constructor(day: Day, speak: (file: string, gain: number) => Promise<number>) {
    this.day = day;
    this.speak = speak;
  }

  private ask(line: Line, stale: number, late = 0) {
    const last = this.said.get(line.file);
    if (last !== undefined && this.clock - last < stale) return false;
    this.said.set(line.file, this.clock);
    this.queue.push({ ...line, at: this.clock + late });
    return true;
  }
  private call(key: string, from?: Contact) {
    const rules = BATTLES[this.day.battle]?.voices;
    if (rules && !rules.calls.includes(key)) return false;
    const c = CALLS[key];
    if (c.at) {
      if (!from) return false;
      const b = bearing(this.day.lead, from.x, from.y);
      if (b < c.at[0] || b > c.at[1]) return false;
    }
    return this.ask({ file: c.file, gain: 1, rank: 2 }, STALE.call);
  }
  private present() {
    const { day } = this;
    const rules = BATTLES[day.battle]?.voices;
    return day.flights.some(
      (f) =>
        f.side === 0 &&
        f.stand === "air" &&
        (!rules ||
          (day.passage[7] > 0 &&
            f.task !== "home" &&
            Math.hypot(f.x - day.passage[8], f.y - day.passage[9]) < rules.range &&
            (f.task === "raid" || Math.hypot(f.x - day.passage[8], f.y - day.passage[9]) < 7))),
    );
  }
  private pilot(when: string, who?: string, late = 0) {
    const rules = BATTLES[this.day.battle]?.voices;
    if (!this.present() || (rules && !rules.pilots.includes(when))) return false;
    const fits = (p: Pilot) => p.when === when && (!who || p.who === who);
    const list = PILOTS.filter(fits).sort(
      (a, b) => (this.said.get(a.file) ?? -999) - (this.said.get(b.file) ?? -999),
    );
    const idle = when === "idle";
    return list
      .slice(0, 1)
      .some((p) =>
        this.ask(
          { file: p.file, gain: 10 ** (p.db / 20), rank: idle ? 0 : 1 },
          idle ? STALE.idle : STALE.pilot,
          late,
        ),
      );
  }

  hear(e: SeaEvent) {
    const { day } = this;
    if (e.side !== 0) return;
    const c = e.what === "contact" || e.what === "named" ? day.contacts.find((o) => o.id === e.a) : undefined;
    if (c && !c.harmless) {
      if (c.sort === "submarine") this.call("submarine", c);
      else if (c.sort === "boat") this.call("boats", c);
      else if (c.sort === "raid" && e.what === "named") {
        const low = c.level > 1 && c.high < 1;
        const met = day.flights.some((f) => f.side === 0 && f.task === "raid" && f.a === c.of);
        const them = day.catalog.aircraft[c.row];
        if (low && them?.arm === "torpedo" && this.pilot("low")) return;
        if (c.count >= 9 && this.call("raid", c)) return;
        if (met && this.pilot("sight", "p1") && them?.name.includes("88")) this.pilot("sight", "p2", 1.5);
        else this.call(low ? "low" : "high");
      }
    } else if (e.what === "torpedoes") this.call("torpedoes");
    else if (e.what === "behind") this.call("behind");
    else if (e.what === "empty") this.call("dry");
    else if (e.what === "through") this.call("malta");
    else if (e.what === "toll") {
      // Hundreds are aircraft shot down, ones are those that turned back.
      const down = Math.floor(e.b / 100) % 100;
      if (down) this.pilot("fire", "p2");
      else if (e.b % 100) this.pilot("fire", "p3");
    } else if (e.what === "downed" && day.flights.some((f) => f.id === e.a && f.side === 0))
      this.pilot("lost", undefined, 3);
  }

  update(dt: number, still: boolean) {
    if (still) return;
    this.clock += dt;
    const { day, clock } = this;
    const mine = day.flights.filter((f) => f.side === 0 && f.stand === "air");
    for (const f of mine) {
      if (f.dives && !this.dived.has(f.id)) this.pilot("dive");
      this.mark(this.dived, f.id, f.dives);
      const foe =
        f.fights &&
        day.flights.some((o) => o.side !== 0 && o.stand === "air" && Math.hypot(o.x - f.x, o.y - f.y) < 2.5);
      if (foe && !this.fought.has(f.id))
        if (Math.random() < 0.5) this.pilot("cover", "p1");
        else if (this.pilot("cover", "p3")) this.pilot("cover", "p2", 1.6);
      this.mark(this.fought, f.id, foe);
      const prey = f.fights && day.raiders.some((r) => r.away && Math.hypot(r.x - f.x, r.y - f.y) < 2);
      if (prey && Math.random() < dt * 0.05) this.pilot("chase");
    }
    const danger = day.contacts.some((c) => !c.harmless) || day.fish.length > 0;
    if (danger || this.busy || this.queue.length) this.next = clock + BORED[0] + Math.random() * BORED[1];
    else if (clock > this.next) {
      this.next = clock + BORED[0] + Math.random() * BORED[1];
      this.pilot("idle");
    }
    this.queue = this.queue.filter(
      (l) =>
        (l.rank === 2 || !BATTLES[day.battle]?.voices || this.present()) &&
        clock - l.at < LATE + (l.rank === 1 ? 2 : 0),
    );
    if (this.busy || clock < this.free) return;
    const [first] = this.queue.filter((l) => clock >= l.at).sort((a, b) => b.rank - a.rank || a.at - b.at);
    if (!first) return;
    this.queue.splice(this.queue.indexOf(first), 1);
    this.busy = true;
    void this.speak(first.file, first.gain)
      .catch(() => 0)
      .then((long) => {
        this.busy = false;
        this.free = this.clock + long + (long ? PAUSE : 0);
      });
  }
  private mark(set: Set<number>, id: number, on: boolean) {
    if (on) set.add(id);
    else set.delete(id);
  }
}
