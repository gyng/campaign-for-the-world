// Aircraft on the jobs you gave your wings: they take off behind the front, circle over the place, and go home.
// In most campaigns the sim only counts wings, so these are for the eye. In one with airfields they fly from those that the sim has
// them on, go for the targets that the bombers have, and stand beside the town of their field. Aircraft over a battle seen
// close up are in raid.ts.
import { quirksOf } from "../data/quirks.ts";
import { isWild } from "../data/wild.ts";
import * as THREE from "three";
import type { Heard } from "../audio/sound.ts";
import { STREAMS } from "../data/heard.ts";
import type { Noise } from "../data/sound.ts";
import { magnify } from "./magnify.ts";
import { calm } from "./spring.ts";
import type { Point } from "./trails.ts";
import type { ModelName } from "./models.ts";
import { Grid } from "../sim/hex.ts";
import { forceOf } from "../data/forces.ts";
import { PAINT } from "../data/look.ts";
import { today } from "../data/words.ts";
import { type Airfield, WATCHER, type Session } from "../sim/session.ts";
import type { Convoys } from "./convoys.ts";
import { Crowd } from "./crowd.ts";
import { Dogfight, type Plane, type Pose, type Spot, glide, wrap } from "./dogfight.ts";
import { airOf } from "./forces.ts";
import type { Fx } from "./fx.ts";
import type { Ground } from "./ground.ts";
import { scorches } from "./combat.ts";
import { townReach } from "./land/bake.ts";
import { dice } from "./noise.ts";

export const JOBS = ["cover", "strike", "roads", "ports", "sea", "recon"] as const;
/** Transports with supplies for a drop zone are no job of the player's wings. */
type Job = (typeof JOBS)[number] | "drop";
/** Seconds between two points of a trail, and how many it has. */
const [STEP, POINTS] = [0.07, 16];
/** A dump that is filled from the air: a row of `BASES`. */
const DROPPED = 5;
/** Hexes a second at which a parachute comes down. */
const FALL = 0.32;
/** Half the span, in metres. */
export const TIP: Partial<Record<ModelName, number>> = {
  stuka: 6.6,
  stukaEast: 6.6,
  hurricane: 6,
  hurricaneEast: 6,
  bf109: 4.8,
  bf109East: 4.8,
  cr42: 4.8,
  fw190: 5.2,
  typhoon: 6.3,
  buffalo: 5.3,
  p40: 5.6,
  ki43: 5.6,
  a5m: 5.4,
  i16: 4.4,
  polikarpov: 4.4,
  il2: 7,
  corsair: 6.2,
  ki84: 5.6,
  vengeance: 7.3,
  ki21: 11.2,
  blenheim: 8.6,
  vildebeest: 7.5,
  b25: 10.3,
  ki67: 11.2,
  shooting: 5.9,
  thunderbolt: 6.2,
  mustang: 5.6,
  me262: 6.3,
  yak9: 4.9,
  il10: 6.7,
  superfortress: 21.5,
  p12: 4.5,
  keystone: 11.3,
  siskin: 5,
  atlas: 6,
  skyraider: 7.6,
  dragonfly: 5.4,
  phantom: 5.8,
  mig21: 3.6,
  stratofortress: 28.2,
  fokker: 5.4,
  blenheimBare: 8.6,
  sb2: 10.1,
  harrier: 3.8,
  skyhawk: 4.2,
  dagger: 4.1,
  pucara: 7.2,
  warthog: 8.7,
  strikeEagle: 6.5,
  greyFortress: 28.2,
  phantomF: 5.8,
  frogfoot: 7.2,
  b17: 15.8,
  corsair2: 5.9,
  hercules: 20.2,
};
type Flight = Spot & {
  way: number;
  bank: number;
  size: number;
  planes: Wing[];
  /** Hit, and on their own way home. */
  lost: number;
  /** Seconds until it looks for a fight again. */
  shy: number;
  side: number;
  job: Job;
  /** On the ground until this runs out. */
  rest: number;
  goal: Spot | null;
  home: Spot;
  /** Seconds left over the place. */
  stay: number;
  bombs: number;
  /** Seconds until it comes past again, for whoever listens. */
  hum: number;
};
/** An aircraft, and how far it still is from its place in the formation after a fight. */
type Wing = Plane & { loose: Omit<Pose, "size"> | null; model: ModelName };
/** Hexes a second, and radians a second in a turn. */
const SPEED = 1.7;
const TURN = 0.75;
/** Under the clouds. */
const HIGH = 2.3;
/** Hexes for a metre, before it grows with distance. */
const METRE = 0.042;
const CIRCLE = 1.6;
/** Hexes at which two sides see each other, and the seconds they leave each other alone afterwards. */
const [MEET, SHY] = [3, 30];
/** Seconds that a damaged aircraft stays in sight. */
const LIMP = 7;
/** Seconds between two times that a flight is heard: about once round the place. */
const HUM = 9;
/** Aircraft that stand for all on a field, and how many of those each of them is. Nobody sees them from further off than this. */
const [PARKED, EACH, PARKS] = [6, 25, 34];
/** Beside houses they are smaller than in the air. */
const SMALLER = 0.36;
/** Hexes beyond the edge of the map where aircraft from a field out there come into sight. */
const BEYOND = 2;
/** Craters on a field that is hardly fit to use, and on all fields together. */
const [CRATERS, MOST] = [9, 240];
const pick = <T>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
const off = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export class Flights {
  readonly group: THREE.Group;
  /** Where aircraft stand, by the rows of the airfields. */
  private stands = new Map<number, [number, number] | null>();
  private crowd = new Crowd(90, [
    ...(Object.keys(TIP) as ModelName[]),
    "dakota",
    "dakotaEast",
    "ju52",
    "chute",
  ]);
  /** Drawn from how fit each field is, so they are there after a save is loaded and go as they are filled in. */
  private craters = scorches(MOST);
  private dug = "";
  /** Told where an aircraft came down on land. */
  crashed: (x: number, z: number) => void = () => {};
  private chutes: { x: number; y: number; z: number }[] = [];
  private flights: Flight[] = [];
  private at = new THREE.Object3D();
  private session: Session;
  private ground: Ground;
  private fx: Fx;
  private convoys: Convoys;
  private grid: Grid;
  private own: number;
  private tick = 0;
  private age = 0;
  private fight: { a: Flight; b: Flight; air: Dogfight } | null = null;
  /** Told of each aircraft that comes past, of its bombs and of its guns. */
  heard: Heard = () => {};
  /** Heavy bombers, which are heard all the time. */
  get noises(): Noise[] {
    return this.flights.flatMap((f) => {
      const bed = f.goal && f.planes[0] && STREAMS[f.planes[0].model];
      return bed ? [{ bed, x: f.x, z: f.z }] : [];
    });
  }
  /** `falls` is one that does not get home. */
  private limping: {
    plane: Wing;
    side: number;
    home: Spot;
    left: number;
    puff: number;
    falls: boolean;
  }[] = [];

  /** Where aircraft are fighting now. */
  get dogfight(): Spot | null {
    return this.fight?.air.at ?? null;
  }

  /** Those in the air now. */
  get aloft() {
    const { session } = this;
    return this.flights
      .filter((f) => f.goal && f.size > 0.5 && f.job !== "drop")
      .map((f) => ({
        x: f.x,
        z: f.z,
        high: HIGH,
        job: f.job as (typeof JOBS)[number],
        home: f.home,
        goal: f.goal as Spot,
        own: session.watching || f.side === session.side,
      }));
  }
  hex({ x, z }: Spot) {
    return this.grid.at(x, z);
  }

  constructor(session: Session, ground: Ground, fx: Fx, convoys: Convoys) {
    [this.session, this.ground, this.fx, this.convoys] = [session, ground, fx, convoys];
    this.grid = new Grid(session.catalog);
    this.group = this.crowd.group;
    this.group.add(this.craters);
    this.at.rotation.order = "YZX";
    this.own = this.ours();
    this.reset();
  }
  private ours() {
    return this.session.side === WATCHER ? 0 : this.session.side;
  }
  /** Everybody is on the ground. */
  private reset() {
    const { own } = this;
    this.flights = [];
    this.limping = [];
    this.fight = null;
    for (const job of JOBS) this.flights.push(grounded(own, job));
    // How the enemy uses their wings is hidden, so only their strikes on what we hold show.
    if (quirksOf(this.session).grounded !== 1 - own) this.flights.push(grounded(1 - own, "strike"));
    this.chutes = [];
    for (const side of [0, 1])
      if (side === own || this.session.watching) this.flights.push(grounded(side, "drop"));
  }

  private place({ side, job }: Flight): Spot | undefined {
    const { session, convoys } = this;
    const units = [...session.units.values()];
    if (job === "drop")
      return pick([...session.dumps.values()].filter((d) => d.base === DROPPED && d.side === side));
    const theirs = session.towns.filter((t) => t.side !== side);
    // Cover goes for the enemy's aircraft, when there are any.
    if (job === "cover") {
      const foe = this.flights.find((f) => f.side !== side && f.goal && f.stay > 0);
      return foe?.goal ?? pick(units.filter((u) => u.side === side));
    }
    if (job === "strike" && side === this.own && session.hud.target >= 0 && Math.random() < 0.7)
      return session.units.get(session.hud.target) ?? pick(session.battles);
    if (job === "strike" && side === this.own && session.targets.length && Math.random() < 0.7)
      return pick(session.targets);
    if (job === "strike")
      return pick(session.battles) ?? pick(units.filter((u) => u.side !== side && u.seen));
    if (job === "sea") {
      const lane = pick([...convoys.lanes.values()].filter((l) => l.long > 4));
      return lane && { x: lane.x + lane.dx * lane.long * 0.5, z: lane.z + lane.dz * lane.long * 0.5 };
    }
    if (job === "ports") return pick(session.towns.filter((t, i) => t.side !== side && convoys.lanes.has(i)));
    return pick(theirs);
  }
  /** Where aircraft of a kind are based nearest to a place. One beyond the map shows from its edge on. */
  private base(side: number, goal: Spot, kind: "fighters" | "bombers"): Spot | null {
    const { airfields } = this.session;
    const used = airfields.filter((f) => f.side === side && f[kind] >= 5 && off(f, goal) > 2);
    const [from] = used.sort((a, b) => off(a, goal) - off(b, goal));
    if (!from) return null;
    const { width, depth } = this.ground;
    const out = (p: Spot) => p.x < -BEYOND || p.z < -BEYOND || p.x > width + BEYOND || p.z > depth + BEYOND;
    if (!out(from)) return { x: from.x, z: from.z };
    let at = { x: from.x, z: from.z };
    for (let t = 0; t < 1 && out(at); t += 0.02)
      at = { x: from.x + (goal.x - from.x) * t, z: from.z + (goal.z - from.z) * t };
    return at;
  }
  /** The nearest own town that lies well back, or else the edge of the map. */
  private field(side: number, goal: Spot, job: Job): Spot {
    const based = this.base(side, goal, job === "cover" || job === "recon" ? "fighters" : "bombers");
    if (based) return based;
    const back = this.session.towns.filter((t) => t.side === side && off(t, goal) > 9);
    back.sort((a, b) => off(a, goal) - off(b, goal));
    return back[0] ?? { x: side ? this.ground.width : 0, z: goal.z };
  }

  update(dt: number, far: number) {
    const { crowd, session } = this;
    const { hud } = session;
    crowd.clear();
    // Nobody flew against the emus. It was thought of later.
    if (isWild(session)) return;
    // Another war, or the other side.
    if (this.ours() !== this.own || hud.tick < this.tick) {
      this.own = this.ours();
      this.reset();
    }
    this.tick = hud.tick;
    const scale = METRE * magnify(far);
    this.age += dt;
    const mark = this.age > STEP;
    if (mark) this.age = 0;
    for (const f of this.flights) {
      const own = f.side === this.own;
      // Theirs are always two: how many there really are is hidden.
      const wings = f.job === "drop" ? 3 : own ? this.sent(f.job) : 2;
      if (!f.goal) {
        // Storms and rain keep them down.
        if ((f.rest -= dt) > 0 || wings < 1 || hud.sky > 1) continue;
        this.launch(f);
        continue;
      }
      if (this.fight?.a === f || this.fight?.b === f) continue;
      f.shy -= dt;
      if (f.planes[0] && (f.hum -= dt) < 0) {
        f.hum = HUM * (0.7 + Math.random() * 0.6);
        const model = this.modelOf(f.planes[0], f.side, f.job);
        if (!STREAMS[model]) this.heard("pass", f.x, f.z, model);
      }
      this.steer(f, dt, hud.sky > 1);
      if (f.goal) this.form(f, (f.job === "recon" ? 1 : Math.min(wings, 3)) - f.lost, scale, dt);
    }
    if (dt > 0) {
      if (!this.fight) this.meet(far);
      this.brawl(dt, far, scale);
      this.limp(dt);
    }
    this.craters.visible = far < PARKS;
    if (far < PARKS) {
      this.park();
      this.dig();
    }
    for (const f of this.flights)
      if (f.goal) for (const p of f.planes) this.draw(p, f.side, scale, mark, f.job);
    for (const l of this.limping) this.draw(l.plane, l.side, scale, mark);
    this.chutes = this.chutes.filter((c) => (c.y -= FALL * dt) > this.ground.height(c.x, c.z));
    for (const c of this.chutes) crowd.add("chute", c.x, c.y, c.z, c.x * 9, scale * 0.45, "#ffffff");
    crowd.done();
  }
  /** How many wings of ours are on a job. */
  private sent(job: (typeof JOBS)[number]) {
    const { hud } = this.session;
    if (!hud.airfields) return hud[job];
    const wings = hud[`fly${JOBS.indexOf(job)}` as "fly0"];
    return wings < 0.15 ? 0 : Math.ceil(wings);
  }
  /** Where aircraft stand beside a town: the nearest dry and level place past its houses that no road crosses, or else a slope. */
  private rows({ x, z, hex }: Airfield, scale: number): [number, number] | null {
    const { ground, session } = this;
    const town = session.towns.findIndex((t) => t.hex === hex);
    const past = townReach(Math.min(session.catalog.towns[town].size, 4)) * 1.2 + scale * 14;
    /** How uneven the ground is for all six, or nothing where they cannot stand. */
    const slope = (px: number, pz: number) => {
      const spots = [0, 1, 2, 3, 4, 5].map((i) => [
        px + ((i % 3) - 1) * scale * 16,
        pz + (i > 2 ? scale * 15 : 0),
      ]);
      const high = spots.map(([a, b]) => ground.height(a, b));
      const free = spots.every(([a, b]) => ground.land.wayOff(a, b) > scale * 9);
      return free && Math.min(...high) > 0.001 ? Math.max(...high) - Math.min(...high) : Infinity;
    };
    let [best, least]: [[number, number] | null, number] = [null, 9];
    for (let k = 0; k < 48; k++) {
      // Round the town from the south-east on, and then further out.
      const [turn, off] = [0.9 + (k % 16) * 0.393, past + Math.floor(k / 16) * 0.18];
      const at: [number, number] = [x + Math.cos(turn) * off, z + Math.sin(turn) * off];
      const steep = slope(...at);
      if (steep < least) [best, least] = [at, steep];
      if (steep < scale * 4) break;
    }
    return best && [best[0] - scale * 16, best[1]];
  }
  /** Where aircraft stand, for the field in this place of the list. */
  apron(row: number): [number, number] | null {
    const f = this.session.airfields[row];
    if (!f || f.hex < 0) return null;
    let stand = this.stands.get(f.row);
    if (stand === undefined) this.stands.set(f.row, (stand = this.rows(f, METRE * SMALLER)));
    return stand;
  }
  /** How aircraft `i` stands there: three in a row, one row behind the other. */
  parked(row: number, i: number): THREE.Matrix4 | null {
    const stand = this.apron(row);
    return stand && this.berth(stand, i).clone();
  }
  private berth([sx, sz]: [number, number], i: number) {
    const { at, ground } = this;
    const scale = METRE * SMALLER;
    const [x, z] = [sx + (i % 3) * scale * 16, sz + Math.floor(i / 3) * scale * 15];
    at.position.set(x, ground.height(x, z) + scale * 1.2, z);
    at.rotation.set(0, 1.2, 0);
    at.scale.setScalar(scale);
    at.updateMatrix();
    return at.matrix;
  }
  /** Craters on the fields that were bombed. */
  private dig() {
    const { session, ground, craters, at } = this;
    const many = session.airfields.map((f) => (f.hex < 0 ? 0 : Math.round((1 - f.fit) * CRATERS)));
    const key = many.join();
    if (key === this.dug) return;
    this.dug = key;
    let n = 0;
    many.forEach((count, row) => {
      const stand = count > 0 && this.apron(row);
      if (!stand) return;
      // The same ones each time, so that only the last go or come.
      const roll = dice(row + 40);
      const scale = METRE * SMALLER;
      for (let i = 0; i < count && n < MOST; i++) {
        const [x, z] = [stand[0] + (roll() * 3 - 0.5) * scale * 16, stand[1] + (roll() * 3 - 1) * scale * 15];
        at.position.set(x, ground.height(x, z) + 0.006, z);
        at.rotation.set(0, 0, 0);
        at.scale.set(0.05 + roll() * 0.04, 1, 0.05 + roll() * 0.03);
        at.updateMatrix();
        craters.setMatrixAt(n++, at.matrix);
      }
    });
    craters.count = n;
    craters.instanceMatrix.needsUpdate = true;
  }
  /** Some of those on each field, in two rows beside its town. */
  private park() {
    const { session, crowd } = this;
    const { theatre } = session;
    for (const [n, f] of session.airfields.entries()) {
      const stand = this.apron(n);
      if (!stand) continue;
      const kinds = airOf(theatre.nations[f.side], theatre, today(session));
      const row = [
        ...Array<ModelName>(Math.min(Math.ceil(f.fighters / EACH), PARKED / 2)).fill(kinds.fighter),
        ...Array<ModelName>(Math.min(Math.ceil(f.bombers / EACH), PARKED / 2)).fill(kinds.bomber),
      ];
      row.forEach((model, i) => crowd.put(model, this.berth(stand, i), PAINT[theatre.nations[f.side]]));
    }
  }
  private launch(f: Flight) {
    f.rest = 4;
    const goal = this.place(f);
    if (!goal) return;
    // Transports come from far behind, and pass over once.
    const far = { x: goal.x + (f.side ? -20 : 20), z: goal.z + 9 };
    const home = f.job === "drop" ? far : this.field(f.side, goal, f.job);
    const way = Math.atan2(home.z - goal.z, goal.x - home.x);
    Object.assign(f, {
      goal: { x: goal.x, z: goal.z },
      home: { x: home.x, z: home.z },
      x: home.x,
      z: home.z,
    });
    Object.assign(f, {
      planes: [],
      lost: 0,
      shy: 0,
      way,
      size: 0.01,
      bank: 0,
      bombs: 0,
      hum: 2,
      stay: f.job === "drop" ? 2.6 : f.job === "recon" ? 8 : 15,
    });
    if (f.job === "strike" || f.job === "roads" || f.job === "ports") f.bombs = 4;
    if (f.job === "drop") f.bombs = 9;
  }
  private steer(f: Flight, dt: number, down: boolean) {
    if (!f.goal || !dt) return;
    const near = off(f, f.goal);
    if (down) f.stay = 0;
    if (near < CIRCLE * 1.5) f.stay -= dt;
    const back = f.stay <= 0;
    const to = back ? f.home : f.goal;
    let want = Math.atan2(f.z - to.z, to.x - f.x);
    // Round the place, a little inwards when too far out.
    if (!back && near < CIRCLE * 1.8)
      want += Math.PI / 2 - THREE.MathUtils.clamp((near - CIRCLE) * 0.9, -0.6, 1);
    const wrong = Math.atan2(Math.sin(want - f.way), Math.cos(want - f.way));
    const turn = THREE.MathUtils.clamp(wrong * 2, -TURN, TURN);
    f.way += turn * dt * (SPEED / CIRCLE);
    f.bank += (-turn * 0.8 - f.bank) * (1 - Math.exp(-dt * 3));
    f.x += Math.cos(f.way) * SPEED * dt;
    f.z -= Math.sin(f.way) * SPEED * dt;
    if (f.job === "drop") {
      if (f.bombs > 0 && near < CIRCLE * 1.2 && Math.random() < dt * 7) {
        f.bombs--;
        const [x, z] = [f.x + (Math.random() - 0.5) * 0.8, f.z + (Math.random() - 0.5) * 0.8];
        this.chutes.push({ x, y: HIGH, z });
      }
    } else if (f.bombs > 0 && near < CIRCLE * 1.2 && Math.random() < dt * 0.7) this.bomb(f, f.goal);
    const landing = back && off(f, f.home) < 2;
    f.size = THREE.MathUtils.clamp(f.size + (landing ? -dt : dt) * 0.9, 0, 1);
    if (landing && f.size === 0) [f.goal, f.rest] = [null, 6 + Math.random() * 14];
  }
  private bomb(f: Flight, goal: Spot) {
    f.bombs--;
    const [x, z] = [goal.x + (Math.random() - 0.5) * 0.9, goal.z + (Math.random() - 0.5) * 0.9];
    const y = this.ground.height(x, z);
    this.heard("bombs", x, z, "");
    this.fx.add("flash", x, y + 0.08, z, 1.3);
    this.fx.add(y > 0.001 ? "earth" : "splash", x, y + 0.05, z, 1.5);
    for (let i = 0; i < 3; i++) this.fx.add("smoke", x, y + 0.1, z, 1.4);
  }
  /** What flies in place `i`. Fighters guard and scout, and one goes along with the bombers. */
  private kind({ side, job }: Flight, i: number, count: number) {
    const { theatre } = this.session;
    const { fighter, bomber } = airOf(theatre.nations[side], theatre, today(this.session));
    const guards = job === "cover" || job === "recon" || (i > 0 && i === count - 1);
    // The big bombers went for bridges, rail yards and towns.
    const big = forceOf(theatre.key, theatre.nations[side], today(this.session)).heavy;
    if (big && (job === "roads" || job === "ports")) return { model: i ? fighter : big, hunts: i > 0 };
    const model = guards ? fighter : bomber;
    return { model, hunts: guards || fighter === bomber };
  }
  /** Puts everybody in their place behind the leader. */
  private form(f: Flight, count: number, scale: number, dt: number) {
    if (count < 1) {
      [f.goal, f.rest] = [null, 6 + Math.random() * 14];
      return;
    }
    f.planes.length = Math.min(f.planes.length, count);
    for (let i = 0; i < count; i++) {
      const y = HIGH * (0.35 + 0.65 * f.size);
      const slot: Pose = {
        ...place(f, i, scale, f.planes[0]?.model),
        y,
        way: f.way,
        bank: f.bank,
        pitch: 0,
        size: f.size,
      };
      const p = (f.planes[i] ??= { ...slot, past: [], loose: null, ...this.kind(f, i, count) });
      Object.assign(p, slot);
      if (!p.loose) continue;
      let most = 0;
      for (const k of ["x", "y", "z", "way", "bank", "pitch"] as const) {
        p.loose[k] *= Math.exp(-dt * 0.9);
        p[k] += p.loose[k];
        most = Math.max(most, Math.abs(p.loose[k]));
      }
      if (most < 0.005) p.loose = null;
    }
  }
  /** Starts a fight between two flights that see each other, where the player sees them too. */
  private meet(far: number) {
    if (calm.matches) return;
    const ready = this.flights.filter(
      (f) => f.job !== "drop" && f.goal && f.stay > 0 && f.shy <= 0 && f.size === 1,
    );
    const near = MEET * spread(far);
    for (const a of ready)
      for (const b of ready) {
        if (a.side !== 0 || b.side !== 1 || off(a, b) > near) continue;
        if (!a.planes.length || !b.planes.length || !this.session.sight[this.hex(a)]) continue;
        // The side that has more wings on cover comes off better. Of the enemy's we know nothing.
        const { hud, airfields } = this.session;
        const luck = airfields.length ? hud.skyShare : Math.min(0.35 + hud.cover * 0.08, 0.8);
        const odds = this.own === 0 ? 1 - luck : luck;
        const air = new Dogfight([a.planes, b.planes], HIGH, odds, this.fx, (p, side) => {
          const f = side ? b : a;
          f.lost++;
          f.planes = f.planes.filter((o) => o !== p);
          this.limping.push({
            plane: p as Wing,
            side,
            home: f.home,
            left: LIMP,
            puff: 0,
            falls: airfields.length > 0,
          });
        });
        air.heard = this.heard;
        this.fight = { a, b, air };
        return;
      }
  }
  private brawl(dt: number, far: number, scale: number) {
    if (!this.fight) return;
    const { a, b, air } = this.fight;
    air.update(dt, spread(far), (leader, i) => place(leader, i, scale));
    for (const f of [a, b]) {
      const [leader] = f.planes;
      if (!leader) continue;
      Object.assign(f, { x: leader.x, z: leader.z, way: leader.way, bank: leader.bank });
    }
    if (!air.over) return;
    this.fight = null;
    // Back to the job, from wherever each of them is.
    for (const f of [a, b]) {
      f.shy = SHY;
      f.planes.forEach((p, i) => {
        const slot = place(f, i, scale, f.planes[0]?.model);
        p.loose = {
          x: p.x - slot.x,
          y: p.y - HIGH,
          z: p.z - slot.z,
          way: wrap(p.way - f.way),
          bank: p.bank - f.bank,
          pitch: p.pitch,
        };
      });
    }
  }
  /** Home on a smoking engine, lower and lower. */
  private limp(dt: number) {
    for (const l of this.limping) {
      const { plane: p } = l;
      l.left -= dt;
      p.size = l.falls ? 1 : THREE.MathUtils.clamp(l.left / 1.5, 0, 1);
      const low = l.falls ? -1 : HIGH * 0.45;
      glide(p, Math.atan2(p.z - l.home.z, l.home.x - p.x), low, 0.8, SPEED * 0.9, dt);
      const ground = this.ground.height(p.x, p.z);
      if (l.falls && p.y < ground + 0.06) {
        l.left = 0;
        this.fx.add("flash", p.x, ground + 0.08, p.z, 1.2);
        this.fx.add(ground > 0.001 ? "earth" : "splash", p.x, ground + 0.05, p.z, 1.3);
        for (let i = 0; i < 4; i++) this.fx.add("smoke", p.x, ground + 0.1, p.z, 1.5);
        this.crashed(p.x, p.z);
        continue;
      }
      if ((l.puff -= dt) > 0) continue;
      l.puff = 0.06;
      this.fx.add("soot", p.x, p.y, p.z, 0.8 * p.size);
      if (Math.random() < 0.4) this.fx.add("fire", p.x, p.y, p.z, 0.8 * p.size);
    }
    this.limping = this.limping.filter((l) => l.left > 0);
  }
  private modelOf(p: Wing, side: number, job?: Job): ModelName {
    const { key, nations } = this.session.theatre;
    return job === "drop" ? (forceOf(key, nations[side], today(this.session)).drop ?? "dakota") : p.model;
  }
  private draw(p: Wing, side: number, scale: number, mark: boolean, job?: Job) {
    const { at, crowd } = this;
    if (mark) {
      const { x, y, z, way, bank, pitch, size } = p;
      p.past.unshift({ x, y, z, way, bank, pitch, size });
      p.past.length = Math.min(p.past.length, POINTS);
    }
    at.position.set(p.x, p.y, p.z);
    at.rotation.set(p.bank, p.way, p.pitch);
    at.scale.setScalar(scale * p.size);
    at.updateMatrix();
    crowd.put(this.modelOf(p, side, job), at.matrix, PAINT[this.session.theatre.nations[side]]);
    if (job === "drop") return;
    const span = TIP[p.model] ?? 6;
    // The air twists off the tips, the more so in a turn.
    const poses = [p, ...p.past];
    for (const out of [-span, span])
      this.fx.trails.add(
        poses.map((o) => tip(o, out * scale)),
        scale * 0.22,
        (0.28 + Math.min(Math.abs(p.bank), 0.5) * 0.8) * p.size,
      );
  }
}
/** How much wider a fight is, as aircraft are drawn bigger from far away. */
const spread = (far: number) => 1 + (magnify(far) - 1) * 0.7;
/** Where plane `i` of an arrowhead flies. */
function place(p: Spot & { way: number }, i: number, scale: number, leader?: ModelName): Spot {
  if (!i) return { x: p.x, z: p.z };
  const [c, s] = [Math.cos(p.way), -Math.sin(p.way)];
  // Bombers need more room for their wings.
  const gap = scale * Math.max(15, ((leader && TIP[leader]) || 0) * 1.8);
  const side = i % 2 ? gap : -gap;
  return { x: p.x - c * gap - s * side, z: p.z - s * gap + c * side };
}
/** A point `far` out on the wing. */
function tip(p: Pose, far: number): Point {
  const [c, s] = [Math.cos(p.way), -Math.sin(p.way)];
  const out = far * p.size;
  const side = out * Math.cos(p.bank);
  return [p.x - s * side, p.y - out * Math.sin(p.bank), p.z + c * side];
}
function grounded(side: number, job: Job): Flight {
  const spot = { x: 0, z: 0 };
  const rest = 1 + Math.random() * 8;
  return {
    planes: [],
    lost: 0,
    shy: 0,
    side,
    job,
    rest,
    goal: null,
    home: spot,
    x: 0,
    z: 0,
    way: 0,
    bank: 0,
    stay: 0,
    bombs: 0,
    hum: 0,
    size: 0,
  };
}
