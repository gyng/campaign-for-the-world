// What the player holds in his hands: the squadrons he has picked, the pencil, the camera that follows, and the last news.
// The panel and the chart both look here.
import { readSettings } from "../ui/settings.ts";
import { type Harm, trendOf } from "./damage.ts";
import { BATTLES } from "../data/battles.ts";
import { available, nearest, type Task } from "./tasks.ts";
import { type Tone } from "../data/narrows.ts";
import type { Contact, Day, Flight, SeaEvent, Ship } from "./day.ts";
import type { SeaView } from "./view.ts";
import { KM } from "./water.ts";

export type Point = [x: number, y: number];
export type News = { text: string; tone: Tone; at: number; id: number; x: number; y: number };
export type Pencil =
  | { kind: "course"; points: Point[] }
  | { kind: "screen"; way: Point; tight: number }
  | null;

/** Seconds that a line of news stays. */
const STAYS = 7;
/** Km between two marks of a course. */
const MARKS = 1.6;
/** Km round the convoy that the picture shows when nothing is near. */
const [QUIET, BUSY] = [12.5, 44];
/** Seconds after the player moved the map before the camera may follow by itself again. Never, unless he asks. */
const EASE = 1.6;
/** How near the camera goes to a fight in the air, and seconds that it stays after the last shot. */
const [FIGHT, STARES] = [27, 5];

export class Bridge {
  readonly day: Day;
  readonly view: SeaView;
  readonly chosen = new Set<number>();
  above = true;
  follow = true;
  pencil: Pencil = null;
  /** The next tap says on which side the smoke is laid. */
  smoking = false;
  /** The ship whose name was asked for, and until when it shows. */
  asked = { ship: -1, until: 0 };
  news: News[] = [];
  answered = new Set<string>();
  menu = true;
  clock = 0;

  private ids = 0;
  private listeners = new Set<() => void>();
  private version = 0;
  private saved = 0;
  sound: (name: "pick" | "order" | "no" | "good" | "bad" | "won" | "lost") => void = () => {};

  readonly settings = readSettings();
  readonly harm: Harm;
  private sampled = 0;
  private levels: number[] = [];
  trends: number[] = [];
  constructor(day: Day, view: SeaView, harm: Harm) {
    this.harm = harm;
    [this.day, this.view] = [day, view];
    this.frame(true);
  }
  // For React: a number that changes when there is something new to draw.
  watch = (f: () => void) => {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  };
  now = () => this.version;
  touch() {
    this.version++;
    for (const f of this.listeners) f();
  }

  get battle() {
    return BATTLES[this.day.battle];
  }
  get signal() {
    const { signal } = this.battle;
    return signal && !this.day.passage[7] && !this.day.groups[signal.group].through ? signal : null;
  }
  get choice() {
    return this.battle.choices.find((c) => this.day.passage[c.flag] && !this.answered.has(c.op));
  }
  get casualty() {
    const { day, asked } = this;
    const selected = (s: Ship) => Number(s.id === asked.ship && asked.until > this.clock);
    const sorted = day.ships
      .filter((s) => !s.side)
      .sort((a, b) => selected(b) - selected(a) || day.cargo(b.id) - day.cargo(a.id));
    return (
      sorted.find((s) => s.asks > 0) ??
      sorted.find(
        (s) =>
          day.crew(s.id).water &&
          available(day, s) &&
          (selected(s) || !day.ships.some((q) => q.beside === s.id)),
      )
    );
  }
  answer(first: boolean) {
    const { choice, day } = this;
    if (choice) {
      const ok = first !== choice.first || day.order(choice.op, this.battle.signal!.group);
      if (ok) this.answered.add(choice.op);
      this.say(ok);
    } else {
      const s = this.casualty;
      if (!s) return;
      if (s.asks) this.decide(first ? "tow" : "coast", s.id);
      else if (first) {
        this.asked.ship = -1;
        this.say(day.order("rescue", s.id));
      }
    }
  }
  call() {
    if (this.signal) this.say(this.day.order("signal", this.signal.group));
  }
  get helm() {
    const s = this.day.ships[this.asked.ship];
    return this.clock < this.asked.until && this.battle.individual && nearest(this.day, s) ? s : null;
  }
  steer() {
    const s = this.helm;
    if (!s) return;
    const track = nearest(this.day, s);
    if (track) {
      this.asked.ship = -1;
      this.say(this.day.order("helm", s.id, track.id));
    }
  }
  act(t: Task) {
    const { day } = this;
    switch (t.op) {
      case "choice":
      case "signal":
        return document
          .querySelector<HTMLButtonElement>(
            t.op === "choice" ? ".sea-ask button" : ".sea-orders [aria-keyshortcuts=B]",
          )
          ?.focus();
      case "helm":
        return this.showShip(t.who);
      case "ship":
        return this.goToShip(day.ships[t.who]);
      case "screen":
        if (t.way) this.screen(t.way, 0.8);
        return;
      case "star":
        return this.star();
      case "hunt":
        return this.hunt();
      case "turn":
        return this.comb();
      case "raid": {
        const c = day.contacts.find((o) => o.id === t.who);
        const f = this.mine.find(
          (o) =>
            (o.stand === "ready" || o.stand === "air") &&
            o.rounds > 0 &&
            o.task !== "home" &&
            o.task !== "raid",
        );
        if (c && f) {
          if (!this.chosen.size) this.chosen.add(f.id);
          this.against(c);
        }
      }
    }
  }
  begin(seed = (Math.random() * 1e9) | 0) {
    this.day.begin(seed);
    this.fresh();
    this.day.paused = false;
    this.menu = false;
    this.touch();
  }
  /** Goes on with the day that was saved. */
  resume() {
    const save = this.kept();
    if (!save || !this.day.resume(save)) {
      this.forget();
      return this.begin();
    }
    this.fresh();
    this.answered = new Set(save.answered);
    this.menu = false;
    this.day.paused = false;
    this.touch();
  }
  private fresh() {
    this.asked.until = 0;
    this.view.reset();
    this.sampled = this.day.hud.tick;
    this.levels = this.day.ships.map((s) => s.flood);
    this.trends = [];
    this.news = [];
    this.answered.clear();
    this.seen.at = -99;
    this.asked.ship = -1;
    this.chosen.clear();
    this.smoking = false;
    this.follow = true;
    this.frame(true);
  }
  kept() {
    try {
      return JSON.parse(localStorage.getItem(this.battle.save) ?? "null") as ReturnType<
        () => Day["save"]
      > | null;
    } catch {
      return null;
    }
  }
  store() {
    if (this.menu || this.day.hud.over) return;
    try {
      localStorage.setItem(
        this.battle.save,
        JSON.stringify({ ...this.day.save, answered: this.answered.size ? [...this.answered] : undefined }),
      );
    } catch {
      // A full or closed store only costs the save.
    }
  }
  forget() {
    try {
      localStorage.removeItem(this.battle.save);
    } catch {
      // The same.
    }
  }

  update(dt: number) {
    this.clock += dt;
    this.day.advance(dt);
    // Three seconds of play, at least one turn of the pumps.
    const { hud, ships, pace, haste } = this.day;
    if (hud.tick - this.sampled >= Math.max(60, 3 * pace * haste)) {
      this.trends = ships.map((s) => trendOf(this.levels[s.id], s.flood));
      this.levels = ships.map((s) => s.flood);
      this.sampled = hud.tick;
    }
    const { mine } = this;
    for (const f of this.chosen) {
      const q = mine.find((o) => o.id === f);
      if (!q || q.stand === "gone") this.chosen.delete(f);
    }
    if (this.follow) this.frame(false, dt);
    this.saved += dt;
    if (this.saved > 5) {
      this.saved = 0;
      this.store();
    }
  }
  hear(e: SeaEvent) {
    const n = this.battle.news(this.day, e);
    if (e.what === "over") {
      this.forget();
      if (this.battle.win) this.sound(this.battle.win(this.day) ? "won" : "lost");
    }

    if (!n) return;
    const last = this.news[0];
    if (last && last.text === n.text && this.clock - last.at < 6) return;
    this.news.unshift({ ...n, at: this.clock, id: ++this.ids, x: e.x, y: e.y });
    this.news.length = Math.min(this.news.length, 3);
    if (n.tone !== "plain") this.sound(n.tone);
    this.touch();
  }
  get fresher() {
    return this.news.filter((n) => this.clock - n.at < STAYS);
  }
  /** Keeps the convoy in view, with whatever comes near it. */
  private frame(jump: boolean, dt = 0) {
    const { day, view } = this;
    const g = day.lead;
    const { camera } = view;
    let [far, tx, ty] = [QUIET, g.mx + g.fx * 2, g.my + g.fy * 2];
    const all = [
      ...day.contacts.filter((c) => !c.harmless).map((c) => ({ x: c.x, y: c.y })),
      ...day.raiders.filter((r) => !r.away),
    ];
    let near = Infinity;
    for (const o of all) near = Math.min(near, Math.hypot(o.x - g.mx, o.y - g.my));
    if (near < BUSY) {
      // As far out as the nearest of them, and the middle a little that way.
      far = Math.max(12, Math.min(near * 1.25 + 5, BUSY));
      const o = all.find((p) => Math.hypot(p.x - g.mx, p.y - g.my) <= near + 0.01);
      if (o) [tx, ty] = [g.mx + (o.x - g.mx) * 0.34, g.my + (o.y - g.my) * 0.34];
    }
    if (day.fish.length) [far, tx, ty] = [Math.min(far, 11), g.mx, g.my];
    let zoom = far * KM * 1.55;
    if (innerHeight > innerWidth) {
      // Upright there is little room between the bars. The convoy keeps its place there, and what comes may wait at the edge.
      const [top, low] = [100, 150];
      const half = Math.min(innerWidth / 2 - 16, (innerHeight - top - low) / 2);
      const ring = day.catalog.ring * 1.25;
      const [dx, dy] = [tx - g.mx, ty - g.my];
      const off = Math.hypot(dx, dy) || 1;
      const reach = Math.min(near < BUSY ? near * 0.62 + 3 : 0, 22);
      const wide = Math.max(reach, ring + 1.2);
      const by = Math.min(off, wide - ring) / off;
      const unit = (wide * KM) / half;
      zoom = (unit * innerHeight) / (2 * Math.tan((camera.lens.fov * Math.PI) / 360));
      [tx, ty] = [g.mx + dx * by, g.my + dy * by + (((low - top) / 2) * unit) / KM];
    }
    const fight = this.fight(near);
    if (fight) [tx, ty, zoom] = [...fight, innerHeight > innerWidth ? FIGHT * 1.6 : FIGHT];
    const k = jump ? 1 : 1 - Math.exp(-dt * EASE);
    this.eye = jump
      ? [tx, ty, zoom]
      : [mix(this.eye[0], tx, k), mix(this.eye[1], ty, k), mix(this.eye[2], zoom, k)];
    camera.goTo(this.eye[0] * KM, this.eye[1] * KM, this.eye[2]);
    if (jump) camera.jump();
  }
  /** A fight in the air is what there is to see, as long as the ships are in no danger. */
  private fight(near: number): Point | null {
    const { day, seen } = this;
    if (day.fish.length || near < 16) return null;
    // It is there a little before the first shot, to see them come down.
    const close = (o: Flight) => {
      const c = day.contacts.find((q) => q.sort === "raid" && q.of === o.a);
      return !!c && Math.hypot(c.x - o.x, c.y - o.y) < 6;
    };
    const f = day.flights.find((o) => o.side === 0 && o.stand === "air" && o.task === "raid" && close(o));
    if (f) [seen.at, seen.raid] = [this.clock, f.a];
    if (this.clock - seen.at > STARES) return null;
    const c = day.contacts.find((o) => o.sort === "raid" && o.of === seen.raid);
    if (c) [seen.x, seen.y] = [c.x, c.y];
    return [seen.x, seen.y];
  }
  private seen = { x: 0, y: 0, at: -99, raid: -1 };
  private eye: [number, number, number] = [0, 0, 40];
  /** The camera follows again, from where it is. */
  chase() {
    const { target, distance } = this.view.camera;
    this.eye = [target.x / KM, target.z / KM, distance];
    this.follow = true;
    this.touch();
  }

  get mine() {
    const { flights, groups, catalog } = this.day;
    // Whoever sailed home with the carriers takes no more orders.
    return flights.filter((f) => {
      const ship = catalog.decks[f.deck]?.ship ?? -1;
      const g = ship < 0 ? -1 : catalog.ships[ship].group;
      return f.side === 0 && !(g >= 0 && catalog.groups[g].withdraws && !groups[g].joined);
    });
  }
  pick(id: number) {
    if (!this.battle.carriers) return;
    const f = this.day.flights.find((o) => o.id === id);
    if (!f || f.stand === "gone") return this.sound("no");
    if (!this.chosen.delete(id)) this.chosen.add(id);
    this.sound("pick");
    this.touch();
  }
  clear() {
    this.asked.ship = -1;
    this.smoking = false;
    this.chosen.clear();
    this.touch();
  }
  private each(f: (q: Flight) => boolean) {
    let done = false;
    for (const id of this.chosen) {
      const q = this.day.flights.find((o) => o.id === id);
      if (q) done = f(q) || done;
    }
    this.sound(done ? "order" : "no");

    this.chosen.clear();
    this.touch();
  }
  against(c: Contact) {
    if (c.sort !== "raid") return this.to([c.x, c.y]);
    this.each((q) => this.day.order("raid", q.id, c.id, this.above ? 1 : 0));
  }
  to(p: Point) {
    this.each((q) => this.day.place("place", q.id, ...p));
  }
  land = () => this.each((q) => this.day.order("land", q.id));
  start = () => this.each((q) => this.day.order("start", q.id));
  free = () => this.each((q) => this.day.order("free", q.id));

  /** Turns all ships together, by so many degrees to the right. */
  turn(degrees: number) {
    const g = this.day.lead;
    const [wx, wy] = g.turn ? [g.tx, g.ty] : [g.wx, g.wy];
    const a = (degrees * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    this.say(this.day.head("turn", g.id, wx * c - wy * s, wx * s + wy * c));
  }
  comb() {
    const g = this.day.lead;
    if (g.comb) this.say(this.day.head("turn", g.id, ...g.comb));
  }
  resumeCourse = () => this.say(this.day.order("resume", this.day.lead.id));
  screen(way: Point, tight: number) {
    this.say(this.day.head("screen", this.day.lead.id, ...way, tight));
  }
  /** The line that was drawn becomes the course. */
  course(points: Point[]) {
    const { day } = this;
    const g = day.lead;
    let last: Point = [g.x, g.y];
    const marks: Point[] = [];
    points.forEach((p, i) => {
      const far = Math.hypot(p[0] - last[0], p[1] - last[1]);
      if (far < MARKS && i < points.length - 1) return;
      marks.push(p);
      last = p;
    });
    if (!marks.length) return;
    day.order("course", g.id);
    let any = false;
    for (const [x, y] of marks.slice(0, 180)) any = day.place("mark", g.id, x, y) || any;
    this.say(any);
  }
  decide(what: "tow" | "coast", ship: number) {
    this.say(this.day.order(what, ship));
  }
  /** The nearest submarine that nobody looks for yet, and the nearest boat. */
  private nearest(sort: Contact["sort"], reach: number) {
    const { day } = this;
    const g = day.lead;
    const far = (c: Contact) => Math.hypot(c.x - g.mx, c.y - g.my);
    const all = day.contacts.filter((c) => c.sort === sort && far(c) < reach);
    return all.toSorted((a, b) => far(a) - far(b));
  }
  get prey() {
    return this.nearest("submarine", 30).find((c) => !this.day.ships.some((s) => s.hunts === c.id));
  }
  get boat() {
    return this.nearest("boat", 12)[0];
  }
  hunt(c = this.prey) {
    if (c) this.say(this.day.order("hunt", c.id));
  }
  star(c = this.boat) {
    if (c) this.say(this.day.order("star", c.id));
  }
  aimSmoke() {
    this.smoking = !this.smoking;
    this.chosen.clear();
    this.touch();
  }
  smoke([x, y]: Point) {
    const g = this.day.lead;
    const far = Math.hypot(x - g.mx, y - g.my) || 1;
    this.smoking = false;
    this.say(this.day.head("smoke", g.id, (x - g.mx) / far, (y - g.my) / far));
  }
  /** Shows the name of the ship under a finger for a while. */
  ask(x: number, y: number) {
    const ship = this.view.under(x, y);
    if (ship >= 0) this.showShip(ship);
  }
  /** To a place on the small map. */
  goToSea(x: number, y: number) {
    this.follow = false;
    this.view.camera.goTo(x * KM, y * KM);
    this.touch();
  }
  goToShip(s: Ship) {
    if (this.follow && this.battle.individual && nearest(this.day, s)) return this.showShip(s.id);
    this.follow = false;
    const [x, z] = this.view.spot(s);
    this.view.camera.goTo(x, z);
    this.showShip(s.id);
  }
  showShip(ship: number) {
    this.asked = { ship, until: this.clock + (this.battle.individual ? 12 : 5) };
    this.touch();
  }
  fix() {
    this.follow = false;
    this.view.camera.goTo(this.day.passage[8] * KM, this.day.passage[9] * KM);
    this.touch();
  }
  pause() {
    if (this.day.hud.over || this.menu) return;
    this.day.paused = !this.day.paused;
    this.touch();
  }
  private say(done: boolean) {
    this.sound(done ? "order" : "no");
    this.touch();
  }
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
