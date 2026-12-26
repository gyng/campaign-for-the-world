// One day at sea: the sim, its clock, the orders, and a save. The sim counts whole seconds and the picture goes on between
// them, so everything here is where it would be at this very moment.
type Exports = {
  memory: WebAssembly.Memory;
  sea_battle(seed: number, side: number, battle: number): void;
  sea_step(ticks: number): void;
  sea_order(op: number, who: number, a: number, b: number, c: number): number;
  sea_digest(): number;
  sea_refresh(): void;
  sea_ptr(which: number): number;
  sea_len(which: number): number;
  sea_text(): number;
  sea_text_len(): number;
};
export type Point = [x: number, y: number];
export type SeaCatalog = {
  name: string;
  from: string;
  sides: string[];
  flags: string[];
  size: Point;
  corner: [number, number, number, number];
  goal: Point;
  hull: number;
  ring: number;
  start: number;
  classes: { key: string; model: string; length: number; beam: number; screen: boolean }[];
  ships: {
    key: string;
    name: string;
    class: number;
    group: number;
    crew: number;
    cargo: number;
    fuel: boolean;
  }[];
  groups: { name: string; side: number; leaves: number; withdraws: boolean }[];
  decks: { ship: number; side: number }[];
  aircraft: { name: string; model: string; speed: number; arm: "guns" | "bomb" | "torpedo" }[];
  squadrons: { name: string; aircraft: number; deck: number; count: number }[];
  sent: { name: string; sort: "raid" | "submarine" | "boats" }[];
  coasts: { name: string; shoal: boolean; points: Point[] }[];
  places: { name: string; at: Point }[];
};
const VIEWS = [
  "hud",
  "ships",
  "flights",
  "contacts",
  "raiders",
  "fish",
  "groups",
  "course",
  "decks",
  "events",
  "passage",
  "squalls",
] as const;
type View = (typeof VIEWS)[number];

export const FATES = ["sails", "behind", "sunk", "left", "through"] as const;
export type Ship = {
  id: number;
  side: number;
  x: number;
  y: number;
  wx: number;
  wy: number;
  knots: number;
  rain: boolean;
  fire: number;
  flood: number;
  fate: (typeof FATES)[number];
  group: number;
  /** How hard she turns, -1 to 1, to the right above zero. */
  rate: number;
  beside: number;
  /** Seconds that are left for a decision about her. */
  asks: number;
  /** On her way by herself under the coast. */
  coast: boolean;
  /** The contact that she looks for, or -1. */
  hunts: number;
};
export const STANDS = ["fuelling", "arming", "ready", "queued", "air", "gone"] as const;
export const TASKS = ["patrol", "place", "raid", "home", "attack", "escort"] as const;
export type Flight = {
  id: number;
  side: number;
  x: number;
  y: number;
  high: number;
  wx: number;
  wy: number;
  count: number;
  stand: (typeof STANDS)[number];
  /** Seconds until it is ready. */
  wait: number;
  task: (typeof TASKS)[number];
  /** The place it goes to, or the raid and whether it attacks from above. */
  a: number;
  b: number;
  fuel: number;
  rounds: number;
  craft: number;
  raid: number;
  deck: number;
  held: boolean;
  fights: boolean;
  downed: number;
  /** Metres a second. */
  speed: number;
  /** Its guns fire now. */
  fires: boolean;
  /** How much of its order a formation has lost under attack. */
  shaken: number;
  /** Seconds until it turns round after a pass. */
  out: number;
  /** It comes down on something from above. */
  dives: boolean;
  /** How fast it turns, in radians a second, to the right above zero. */
  rate: number;
};
export const SORTS = ["raid", "submarine", "boat", "group"] as const;
export type Contact = {
  id: number;
  sort: (typeof SORTS)[number];
  level: number;
  x: number;
  y: number;
  /** How far off it may be. */
  wide: number;
  count: number;
  high: number;
  wx: number;
  wy: number;
  /** A row of the aircraft, or of what was sent. */
  row: number;
  /** The raid or raider behind it, to find those that fly against it. */
  of: number;
  harmless: boolean;
  age: number;
};
export const CRAFTS = ["bomber", "torpedo", "submarine", "boat"] as const;
export type Raider = {
  id: number;
  side: number;
  craft: (typeof CRAFTS)[number];
  kind: number;
  x: number;
  y: number;
  high: number;
  wx: number;
  wy: number;
  away: boolean;
  prey: number;
};
export type Fish = {
  id: number;
  side: number;
  x: number;
  y: number;
  wx: number;
  wy: number;
  fx: number;
  fy: number;
  left: number;
};
export type Group = {
  id: number;
  side: number;
  x: number;
  y: number;
  wx: number;
  wy: number;
  fx: number;
  fy: number;
  mx: number;
  my: number;
  joined: boolean;
  /** Seconds that the turn together still lasts, and its heading. */
  turn: number;
  tx: number;
  ty: number;
  /** Where the screen points, and how close together it is. */
  sx: number;
  sy: number;
  tight: number;
  seats: number;
  /** The way to steer to comb the torpedoes in sight. */
  comb: Point | null;
  through: boolean;
  course: Point[];
};
export type Deck = { id: number; shut: boolean; busy: number; queue: number; x: number; y: number };
export const WHAT = [
  "contact",
  "named",
  "attack",
  "torpedoes",
  "torpedoed",
  "bombed",
  "miss",
  "sunk",
  "behind",
  "rejoined",
  "towed",
  "left",
  "downed",
  "lost",
  "started",
  "landed",
  "shut",
  "open",
  "parted",
  "driven",
  "turned",
  "through",
  "over",
  "ditched",
  "fires",
  "dropped",
  "toll",
  "broken",
  "empty",
  "hunts",
  "star",
  "smoke",
  "scouts",
  "landing",
  "checked",
  "signal",
  "shadow",
  "rescue",
  "recovered",
  "rain",
  "lostSight",
] as const;
export type SeaEvent = {
  tick: number;
  what: (typeof WHAT)[number];
  side: number;
  a: number;
  b: number;
  x: number;
  y: number;
};
type Hud = {
  tick: number;
  /** Minutes after midnight. */
  minutes: number;
  over: boolean;
  gloom: number;
  sails: number;
  through: number;
  behind: number;
  cloud: number;
  sees: number;
  staff: number;
  score: number;
  /** Star shells and smoke screens that are left. */
  shells: number;
  pots: number;
  star: { left: number; x: number; y: number } | null;
  walls: { from: Point; to: Point; left: number }[];
};
/** See `Order` in the sim. */
export const ORDER = {
  course: 0,
  mark: 1,
  turn: 2,
  resume: 3,
  screen: 4,
  raid: 5,
  place: 6,
  land: 7,
  start: 8,
  free: 9,
  tow: 10,
  coast: 11,
  staff: 13,
  hunt: 14,
  star: 15,
  smoke: 16,
  retire: 17,
  direct: 18,
  signal: 19,
  helm: 20,
  rescue: 21,
} as const;
type Line = [tick: number, op: number, who: number, a: number, b: number, c: number];
export type SeaSave = {
  answered?: string[];
  battle?: number;
  seed: number;
  tick: number;
  digest: number;
  orders: Line[];
};

/** Seconds of the war in a frame at most, so that a slow machine falls behind rather than stops. */
const MOST = 60;
/** How fast the clock may speed up again, as a share a second. */
const GAIN = 0.4;
const KNOT = 0.000514444;
/** Places go to the sim in steps of 10 m, and headings in thousandths. */
const PLACE = 100;
const WAY = 1000;

export class Day {
  catalog!: SeaCatalog;
  hud!: Hud;
  ships: Ship[] = [];
  squalls: { x: number; y: number; radius: number; strength: number; wx: number; wy: number }[] = [];
  flights: Flight[] = [];
  contacts: Contact[] = [];
  raiders: Raider[] = [];
  fish: Fish[] = [];
  groups: Group[] = [];
  decks: Deck[] = [];
  paused = true;
  /** Seconds of the war in one of the player's, and what the player makes of it. */
  pace = 60;
  haste = 1;
  onEvent: (e: SeaEvent) => void = () => {};
  seed = 1;
  private orders: Line[] = [];
  /** The part of a second that has gone by since the last whole one. */
  private over = 0;
  private x: Exports;
  private want = 60;

  passage: number[] = [];
  crew(id: number) {
    const [water = 0, until = 0, aboard = 0, helm = 0] = this.passage.slice(12 + 4 * id, 16 + 4 * id);
    return { water, until, aboard, helm };
  }
  readonly battle: number;
  private constructor(x: Exports, battle: number) {
    this.battle = battle;
    this.x = x;
  }
  static async load(battle = 0) {
    const file = await fetch(`./africa.wasm?${Date.now()}`);
    if (!file.ok) throw new Error(`The sim did not load (${file.status}).`);
    return Day.from(await file.arrayBuffer(), battle);
  }
  static async from(bytes: BufferSource, battle = 0) {
    const { instance } = await WebAssembly.instantiate(bytes);
    return new Day(instance.exports as unknown as Exports, battle);
  }

  begin(seed: number) {
    const { x } = this;
    this.seed = seed >>> 0;
    x.sea_battle(this.seed, 0, this.battle);
    const text = new Uint8Array(x.memory.buffer, x.sea_text(), x.sea_text_len());
    this.catalog = JSON.parse(new TextDecoder().decode(text)) as SeaCatalog;
    this.orders = [];
    this.over = 0;
    this.pace = this.want = 60;
    this.look();
  }
  /** Plays a save again from its orders. False if it comes out another way, as after a change to the rules. */
  resume({ battle = 0, seed, tick, digest, orders }: SeaSave) {
    if (battle !== this.battle) return false;
    this.begin(seed);
    let now = 0;
    for (const [at, op, who, a, b, c] of orders) {
      if (at > now) this.x.sea_step(at - now);
      now = Math.max(now, at);
      this.x.sea_order(op, who, a, b, c);
    }
    if (tick > now) this.x.sea_step(tick - now);
    this.orders = orders.slice();
    this.look(true);
    return this.digest() === digest;
  }
  get save(): SeaSave {
    return {
      ...(this.battle ? { battle: this.battle } : {}),
      seed: this.seed,
      tick: this.hud.tick,
      digest: this.digest(),
      orders: this.orders,
    };
  }
  digest = () => this.x.sea_digest() >>> 0;

  /** One order. It is written down with its tick, which makes it part of the save. */
  order(op: keyof typeof ORDER, who: number, a = 0, b = 0, c = 0) {
    const line = [ORDER[op], who, Math.round(a), Math.round(b), Math.round(c)] as const;
    const taken = this.x.sea_order(...line) > 0;
    if (taken) {
      this.orders.push([this.hud.tick, ...line]);
      this.look();
    }
    return taken;
  }
  place = (op: "place" | "mark", who: number, x: number, y: number) =>
    this.order(op, who, x * PLACE, y * PLACE);
  head = (op: "turn" | "screen" | "smoke", who: number, wx: number, wy: number, tight = 0) =>
    this.order(op, who, wx * WAY, wy * WAY, tight * 100);

  /** Goes on by `dt` seconds of the player's time. */
  advance(dt: number) {
    if (this.paused || this.hud.over) return;
    // It slows down at once and gets faster by and by.
    this.pace = Math.min(this.want, this.pace * (1 + GAIN * dt));
    this.over += this.pace * this.haste * dt;
    const n = Math.min(Math.floor(this.over), MOST);
    if (!n) return;
    this.over = Math.min(this.over - n, 1);
    this.x.sea_step(n);
    this.look();
  }
  /** Seconds of the war that have gone by since the last whole one. */
  get since() {
    return this.hud.over ? 0 : this.over;
  }
  /** Runs on without a picture, for tests. */
  run(ticks: number) {
    this.x.sea_step(ticks);
    this.look();
  }
  private view(name: View) {
    const i = VIEWS.indexOf(name);
    return new Float32Array(this.x.memory.buffer, this.x.sea_ptr(i), this.x.sea_len(i));
  }
  private rows<T>(name: View, wide: number, make: (v: Float32Array, i: number) => T) {
    const v = this.view(name);
    const all: T[] = [];
    for (let i = 0; i < v.length; i += wide) all.push(make(v, i));
    return all;
  }
  private look(quiet = false) {
    this.x.sea_refresh();
    this.passage = Array.from(this.view("passage"));
    const [tick, minutes, over, want, gloom, sails, through, behind, sees, staff, score, ...rest] =
      this.view("hud");
    const [shells, left, sx, sy, pots, cloud, ...smoke] = rest;
    const walls: Hud["walls"] = [];
    for (let i = 0; i < smoke.length; i += 5) {
      const [ax, ay, bx, by, long] = smoke.slice(i, i + 5);
      walls.push({ from: [ax, ay], to: [bx, by], left: long });
    }
    this.hud = {
      tick,
      minutes,
      over: over > 0,
      gloom,
      sails,
      through,
      behind,
      sees,
      cloud,
      staff,
      score,
      shells,
      pots,
      star: left > 0 ? { left, x: sx, y: sy } : null,
      walls,
    };
    this.want = want;
    this.squalls = this.rows("squalls", 6, (v, i) => ({
      x: v[i],
      y: v[i + 1],
      radius: v[i + 2],
      strength: v[i + 3],
      wx: v[i + 4],
      wy: v[i + 5],
    }));
    this.ships = this.rows("ships", 17, (v, i) => ({
      id: v[i],
      side: v[i + 1],
      x: v[i + 2],
      y: v[i + 3],
      wx: v[i + 4],
      wy: v[i + 5],
      knots: v[i + 6],
      fire: v[i + 7],
      flood: v[i + 8],
      fate: FATES[v[i + 9]],
      group: v[i + 10],
      rate: v[i + 11],
      beside: v[i + 12],
      asks: v[i + 13],
      coast: v[i + 14] > 0,
      hunts: v[i + 15],
      rain: v[i + 16] > 0,
    }));
    this.flights = this.rows("flights", 27, (v, i) => ({
      id: v[i],
      side: v[i + 1],
      x: v[i + 2],
      y: v[i + 3],
      high: v[i + 4],
      wx: v[i + 5],
      wy: v[i + 6],
      count: v[i + 7],
      stand: STANDS[v[i + 8]],
      wait: v[i + 9],
      task: TASKS[v[i + 10]],
      a: v[i + 11],
      b: v[i + 12],
      fuel: v[i + 13],
      rounds: v[i + 14],
      craft: v[i + 15],
      raid: v[i + 16],
      deck: v[i + 17],
      held: v[i + 18] > 0,
      fights: v[i + 19] > 0,
      downed: v[i + 20],
      speed: v[i + 21],
      fires: v[i + 22] > 0,
      shaken: v[i + 23],
      out: v[i + 24],
      dives: v[i + 25] > 0,
      rate: v[i + 26],
    }));
    this.contacts = this.rows("contacts", 14, (v, i) => ({
      id: v[i],
      sort: SORTS[v[i + 1]],
      level: v[i + 2],
      x: v[i + 3],
      y: v[i + 4],
      wide: v[i + 5],
      count: v[i + 6],
      high: v[i + 7],
      wx: v[i + 8],
      wy: v[i + 9],
      row: v[i + 10],
      of: v[i + 11],
      harmless: v[i + 12] > 0,
      age: v[i + 13],
    }));
    this.raiders = this.rows("raiders", 11, (v, i) => ({
      id: v[i],
      side: v[i + 1],
      craft: CRAFTS[v[i + 2]],
      kind: v[i + 3],
      x: v[i + 4],
      y: v[i + 5],
      high: v[i + 6],
      wx: v[i + 7],
      wy: v[i + 8],
      away: v[i + 9] > 0,
      prey: v[i + 10],
    }));
    this.fish = this.rows("fish", 9, (v, i) => ({
      id: v[i],
      side: v[i + 1],
      x: v[i + 2],
      y: v[i + 3],
      wx: v[i + 4],
      wy: v[i + 5],
      fx: v[i + 6],
      fy: v[i + 7],
      left: v[i + 8],
    }));
    const course = this.view("course");
    let used = 0;
    this.groups = this.rows("groups", 24, (v, i) => {
      const long = v[i + 21];
      const way: Point[] = [];
      for (let k = 0; k < long; k++, used += 2) way.push([course[used], course[used + 1]]);
      return {
        id: v[i],
        side: v[i + 1],
        x: v[i + 2],
        y: v[i + 3],
        wx: v[i + 4],
        wy: v[i + 5],
        fx: v[i + 6],
        fy: v[i + 7],
        mx: v[i + 8],
        my: v[i + 9],
        joined: v[i + 10] > 0,
        turn: v[i + 11],
        tx: v[i + 12],
        ty: v[i + 13],
        sx: v[i + 14],
        sy: v[i + 15],
        tight: v[i + 16],
        seats: v[i + 17],
        comb: v[i + 18] ? ([v[i + 19], v[i + 20]] as Point) : null,
        through: v[i + 22] > 0,
        course: way,
      };
    });
    this.decks = this.rows("decks", 6, (v, i) => ({
      id: v[i],
      shut: v[i + 1] > 0,
      busy: v[i + 2],
      queue: v[i + 3],
      x: v[i + 4],
      y: v[i + 5],
    }));
    const events = this.rows("events", 7, (v, i) => ({
      tick: v[i],
      what: WHAT[v[i + 1]],
      side: v[i + 2],
      a: v[i + 3],
      b: v[i + 4],
      x: v[i + 5],
      y: v[i + 6],
    }));
    if (!quiet) for (const e of events) this.onEvent(e);
  }

  /** Where something is at this moment, on its way since the last whole second. `speed` is in km a second. */
  now(o: { x: number; y: number; wx: number; wy: number }, speed: number): Point {
    const by = speed * this.since;
    return [o.x + o.wx * by, o.y + o.wy * by];
  }
  shipAt = (s: Ship) => this.now(s, s.fate === "sunk" ? 0 : s.knots * KNOT);
  /** The player's group that steers for itself and has the cargo. */
  get lead() {
    return this.groups.find((g) => g.side === 0 && !g.joined && !g.through) ?? this.groups[0];
  }
  cargo = (id: number) => this.catalog.ships[id].cargo;
}
