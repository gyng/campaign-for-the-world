// Units and truck columns as groups of miniatures: who stands where, which way they face, and when they fire.
import * as THREE from "three";
import { unitHas } from "../data/forces.ts";
import { NATION, PAINT, SIDE, UNIFORM, isDesert, season } from "../data/look.ts";
import { Grid } from "../sim/hex.ts";
import type { Session, Unit } from "../sim/session.ts";
import { Combat, type Round, type Spot } from "./combat.ts";
import { today } from "../data/words.ts";
import { BANDED, Crowd, DRY } from "./crowd.ts";
import { type Kind, type Post, block, column, line, manOf, odd, roster, truckOf } from "./forces.ts";
import type { Fx } from "./fx.ts";
import type { Ground } from "./ground.ts";
import { March, type Shown, between } from "./march.ts";
import { FIGHTER_NAMES, MOUNTS, type ModelName, turretOf } from "./models.ts";
import { Mobs } from "./mobs.ts";
import { magnify } from "./magnify.ts";
import type { Roads } from "./roads.ts";

export type { Shown } from "./march.ts";
const [MOVING, ATTACKING, DEFENDING] = [2, 3, 4];
/** Hexes for a metre: a tank is about a quarter of a hex long. Men are a little big for it, as in any set. */
const METRE = 0.045;
const TALL = 1.5;
/** Miniatures are whole up to here, and gone from here on. */
const [NEAR, GONE] = [38, 46];
/** Alone on the map they may grow more, because nothing else marks a unit. */
const ALONE = 4;
/** Half the room that each needs, in hexes, so that nothing stands inside something else. */
const ROOM: Record<Kind, number> = { tank: 0.15, truck: 0.15, car: 0.12, gun: 0.12, at: 0.09, men: 0.035 };
const DRAWS: Partial<Record<Kind, true>> = { tank: true, car: true };

type Item = Spot & {
  post: Post;
  turn: number;
  /** Where the gun points, on the map. */
  aim: number;
  /** 1 just after a shot. */
  kick: number;
  /** 0 to 1 while it comes in or goes. */
  size: number;
  wait: number;
  burst: number;
  moving: number;
  /** Where it should stand, and how far it is pushed aside from there to make room. */
  tx: number;
  tz: number;
  ox: number;
  oz: number;
  /** It has just been put in place. */
  fresh: boolean;
  target: Item | null;
  look: number;
  hull: THREE.Matrix4;
  top: THREE.Matrix4;
};
type Squad = {
  unit: Unit;
  march: March;
  items: Item[];
  key: string;
  jumps: number;
  /** How far it is pushed aside, when big miniatures would stand in each other. */
  ox: number;
  oz: number;
  /** Who it fights, and for how long it has been out of a fight. */
  foes: Squad[];
  calm: number;
  drawn: boolean;
  /** The size for which its miniatures were last put in place, and how many battlegroups its division had. */
  laid: number;
  groups: number;
  colour: THREE.Color;
  cloth: THREE.Color;
};
/** Seconds between shots, spread around the shot, and what is fired. */
const FIRE: Record<Exclude<Kind, "truck">, { wait: number; round: Round; burst: number; power: number }> = {
  tank: { wait: 1.9, round: "shot", burst: 1, power: 1 },
  at: { wait: 1.8, round: "shot", burst: 1, power: 0.9 },
  gun: { wait: 2.6, round: "shell", burst: 1, power: 1.35 },
  car: { wait: 1.8, round: "bullet", burst: 4, power: 0.4 },
  men: { wait: 1.6, round: "bullet", burst: 1, power: 0.22 },
};
/** Launchers. Rockets leave one after the other, and it takes long to load again. */
const LAUNCHERS: Partial<Record<ModelName, (typeof FIRE)["gun"]>> = {
  nebelwerfer: { wait: 6, round: "rocket", burst: 6, power: 0.7 },
  grad: { wait: 7, round: "rocket", burst: 8, power: 0.7 },
  m270: { wait: 7, round: "rocket", burst: 6, power: 0.9 },
  milan: { wait: 4, round: "missile", burst: 1, power: 0.7 },
  humveeTow: { wait: 4, round: "missile", burst: 1, power: 0.7 },
};
/** Seconds between two rockets of a salvo, and between two rounds of a machine gun. */
const [RIPPLE, RATTLE] = [0.22, 0.09];

export class Army {
  readonly crowd = new Crowd(320, FIGHTER_NAMES);
  readonly units = new Map<number, Shown>();
  /** What stands on the map: miniatures, counters or both. */
  pieces: "models" | "counters" | "both" = "both";
  /** A unit that a small view follows. Its miniatures show at any distance. */
  focus: number | null = null;
  private squads = new Map<number, Squad>();
  private columns = new Map<number, { march: March; side: number }>();
  readonly combat: Combat;
  /** Animals, in a campaign that has any. */
  private mobs: Mobs | null = null;
  private grid: Grid;
  private onRoad: Uint8Array;
  private session: Session;
  private ground: Ground;
  private roads: Roads;
  private fx: Fx;
  /** The date in the war, as 1941-03-24. */
  private day = "";
  private grey = new THREE.Color("#8b8578");
  private tint = new THREE.Color();
  private at = new THREE.Object3D();
  private part = new THREE.Matrix4();
  /** Size of everything against normal, and how much of the miniatures shows. */
  private grow = 1;
  private show = 1;

  constructor(session: Session, ground: Ground, roads: Roads, fx: Fx) {
    [this.session, this.ground, this.roads, this.fx] = [session, ground, roads, fx];
    this.grid = new Grid(session.catalog);
    DRY.value = Number(isDesert(session.theatre.look));
    this.onRoad = session.core.layer("road").slice();
    this.combat = new Combat(session, ground, fx);
    this.crowd.group.add(this.combat.group);
    if (session.catalog.units.some((u) => u.wild)) {
      this.mobs = new Mobs(ground, fx);
      this.crowd.group.add(this.mobs.mesh);
    }
    this.at.rotation.order = "YZX";
  }
  reset() {
    this.units.clear();
    this.squads.clear();
    this.columns.clear();
    this.combat.reset();
    this.mobs?.reset();
  }
  /** How big miniatures are drawn against normal. */
  get scale() {
    return this.grow;
  }
  /** Whether miniatures are what one sees, and not only counters. */
  get close() {
    return this.show > 0.5;
  }
  /** The middle of a unit's miniatures. In a column that is far behind its head. */
  middle(id: number): { x: number; z: number } | undefined {
    const items = this.squads.get(id)?.items.filter((i) => i.size > 0.3) ?? [];
    if (!items.length) return this.units.get(id);
    const sum = items.reduce((s, i) => ({ x: s.x + i.x, z: s.z + i.z }), { x: 0, z: 0 });
    return { x: sum.x / items.length, z: sum.z / items.length };
  }
  /** The vehicle or man nearest to the middle of a unit. The middle itself may be empty ground. */
  sitter(id: number): { x: number; z: number } | undefined {
    const mid = this.middle(id);
    if (!mid) return undefined;
    const off = (i: { x: number; z: number }) => Math.hypot(i.x - mid.x, i.z - mid.z);
    const items = this.squads.get(id)?.items.filter((i) => i.size > 0.3) ?? [];
    return items.toSorted((a, b) => off(a) - off(b))[0] ?? mid;
  }
  level(x: number, z: number) {
    return this.ground.height(x, z);
  }
  private sees = (x: number, z: number) => {
    const { session } = this;
    return session.demo || !!session.sight[this.grid.at(x, z)];
  };

  update(dt: number, far: number, running: boolean, view: Spot = { x: 0, y: 0, z: 0 }) {
    const { session, crowd, combat } = this;
    const models = this.pieces === "models";
    this.grow = magnify(far, models ? ALONE : undefined);
    this.show = models ? 1 : this.pieces === "counters" ? 0 : 1 - THREE.MathUtils.smoothstep(far, NEAR, GONE);
    combat.size = this.show > 0.5 ? this.grow : 1;
    const haste = Math.sqrt(session.speed || 1);
    // Everything here stands still in a pause, only the way to the right place goes on.
    const step = running ? dt * haste : 0;
    crowd.clear();
    this.mobs?.clear();
    this.day = today(session);
    BANDED.value = Number(this.day < "1942");
    season(session.theatre.key, this.day);
    this.place(dt, haste);
    this.spread(dt);
    const { show } = this;
    const focus = this.pieces === "counters" ? null : this.focus;
    this.crowded.length = 0;
    if (show > 0 || focus !== null) {
      this.meet(step);
      const reach = far * 0.72 + 2.5;
      for (const s of this.squads.values()) {
        const followed = s.unit.id === focus;
        this.show = followed ? 1 : show;
        const near = Math.abs(s.march.x - view.x) < reach && Math.abs(s.march.z - view.z) < reach * 0.8;
        const inView = followed || (show > 0 && near);
        // Those that come into view are put in place at once.
        // So are all in a pause, when the zoom has changed their size. They do not drive then.
        const resized = step <= 0 && Math.abs(this.grow / s.laid - 1) > 0.04;
        if (inView) this.squad(s, step, !s.drawn || resized);
        s.drawn = inView;
      }
      this.show = show;
      this.settle(step);
    } else for (const s of this.squads.values()) s.drawn = false;
    this.lorries(dt, far, running, haste);
    combat.update(step, far, this.show, crowd, view, this.sees);
    this.mobs?.done(step, this.grow, this.show);
    crowd.done();
  }

  /** Before a look from elsewhere. Call what it gives back after it, or all in the main view would be put in place anew. */
  glance() {
    const spot = ({ x, z, tx, tz, ox, oz, turn, aim, size, moving }: Item) => {
      return { x, z, tx, tz, ox, oz, turn, aim, size, moving };
    };
    const were = [...this.squads.values()].map((s) => {
      return { s, drawn: s.drawn, laid: s.laid, items: s.items.map((i) => [i, spot(i)] as const) };
    });
    return () => {
      for (const { s, drawn, laid, items } of were) {
        Object.assign(s, { drawn, laid });
        for (const [i, was] of items) Object.assign(i, was);
      }
    };
  }

  /** Everybody in view, for `jostle`. */
  private crowded: Item[] = [];
  /** Makes room between vehicles, also those of different units. It moves their places, and they drive there. */
  private settle(dt: number) {
    const fresh = this.crowded.some((i) => i.fresh);
    if (dt <= 0 && !fresh) return;
    // Those that have just come into view should not be seen making room.
    for (let k = fresh ? 24 : 1; k > 0; k--) this.jostle(fresh ? 0.6 : 1 - Math.exp(-dt * 6));
    for (const i of this.crowded) {
      if (i.fresh) [i.x, i.z] = [i.tx, i.tz];
      i.fresh = false;
    }
  }
  private jostle(share: number) {
    const { grow, crowded } = this;
    const cell = 0.32 * grow;
    const cells = new Map<number, Item[]>();
    const key = (cx: number, cz: number) => cx * 4096 + cz;
    for (const i of crowded) {
      const k = key(Math.floor(i.tx / cell), Math.floor(i.tz / cell));
      const here = cells.get(k);
      if (here) here.push(i);
      else cells.set(k, [i]);
    }
    for (const a of crowded) {
      const [cx, cz] = [Math.floor(a.tx / cell), Math.floor(a.tz / cell)];
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++)
          for (const b of cells.get(key(cx + u, cz + v)) ?? []) {
            if (a === b) continue;
            const room = (ROOM[a.post.kind] + ROOM[b.post.kind]) * grow;
            const [dx, dz] = [a.tx - b.tx, a.tz - b.tz];
            const far = Math.hypot(dx, dz);
            if (far >= room) continue;
            const by = ((room - far) / 2) * share;
            // Two on the very same spot go opposite ways.
            const way = far > 0.001 ? [dx / far, dz / far] : [a.post.n > b.post.n ? 1 : -1, 0];
            const [mx, mz] = [way[0] * by, way[1] * by];
            if (this.ground.height(a.tx + mx, a.tz + mz) < 0.014) continue;
            a.ox += mx;
            a.oz += mz;
            a.tx += mx;
            a.tz += mz;
          }
    }
  }

  /** Brings the middle of every unit closer to where the sim has it. */
  private place(dt: number, haste: number) {
    const { session, squads, units } = this;
    const stacks = new Map<number, number>();
    for (const u of session.units.values()) stacks.set(u.hex, (stacks.get(u.hex) ?? 0) + 1);
    const seat = new Map<number, number>();
    for (const u of session.units.values()) {
      const n = stacks.get(u.hex) ?? 1;
      const i = seat.get(u.hex) ?? 0;
      seat.set(u.hex, i + 1);
      let [x, z] = this.roads.bend(u.x, u.z);
      if (n > 1) {
        const a = (i / n) * Math.PI * 2 + 0.6;
        const r = (0.26 + n * 0.05) * Math.min(Math.sqrt(this.grow), 1.4);
        x += Math.cos(a) * r;
        z += Math.sin(a) * r;
      }
      let s = squads.get(u.id);
      if (!s) {
        const march = new March(x, z, u.side ? Math.PI : 0);
        const [colour, cloth] = [new THREE.Color(), new THREE.Color()];
        s = {
          unit: u,
          march,
          items: [],
          key: "",
          jumps: 0,
          ox: 0,
          oz: 0,
          foes: [],
          calm: 99,
          drawn: false,
          laid: 1,
          groups: 1,
          colour,
          cloth,
        };
        squads.set(u.id, s);
        units.set(u.id, { x, z, turn: march.turn, pace: 0 });
      }
      s.unit = u;
      s.march.follow(x, z, dt, haste);
      const { nation } = session.catalog.units[u.row];
      s.colour.set(PAINT[nation]).lerp(this.tint.set(NATION[nation]), 0.1);
      s.cloth.set(UNIFORM[nation]).lerp(this.tint, 0.14);
      if (!u.seen) for (const c of [s.colour, s.cloth]) c.lerp(this.grey, 0.75);
    }
    for (const [id, s] of squads) {
      if (session.units.has(id)) continue;
      // A unit that is destroyed in a fight leaves some of its vehicles behind. One that slipped out of sight does not.
      if (s.calm < 3 && s.drawn && session.graves.some((g) => g.id === id))
        for (const i of s.items.slice(0, 5)) this.wreck(s, i);
      squads.delete(id);
      units.delete(id);
    }
  }

  /** Pushes groups apart that are drawn big, and tells everyone else where they stand. */
  private spread(dt: number) {
    const all = [...this.squads.values()];
    const room = this.grow > 1.3 ? 0.27 * this.grow : 0;
    const k = Math.exp(-dt * 3);
    for (const s of all) {
      s.ox *= k;
      s.oz *= k;
    }
    for (let turn = 0; turn < 4 && room; turn++)
      for (let i = 0; i < all.length; i++)
        for (let j = i + 1; j < all.length; j++) {
          const [a, b] = [all[i], all[j]];
          const [dx, dz] = [b.march.x + b.ox - a.march.x - a.ox, b.march.z + b.oz - a.march.z - a.oz];
          const far = Math.hypot(dx, dz) || 0.01;
          if (far >= room) continue;
          const by = (room - far) / 2 / far;
          a.ox -= dx * by;
          a.oz -= dz * by;
          b.ox += dx * by;
          b.oz += dz * by;
        }
    for (const s of all) {
      const { x, z, turn, pace } = s.march;
      const at = this.units.get(s.unit.id);
      if (at) Object.assign(at, { x: x + s.ox, z: z + s.oz, turn, pace });
    }
  }

  /** Finds out who fights whom. The sim says where the battles are, and which side attacks. */
  private meet(dt: number) {
    for (const s of this.squads.values()) {
      s.foes.length = 0;
      s.calm += dt;
    }
    for (const b of this.session.battles) {
      if (!this.sees(b.x, b.z)) continue;
      const [ours, theirs]: Squad[][] = [[], []];
      for (const s of this.squads.values()) {
        const u = s.unit;
        if (!u.seen) continue;
        const close = Math.hypot(u.x - b.x, u.z - b.z) < 1.35 && (u.goal < 0 || u.goal === b.hex);
        if (u.side === b.side) {
          if (u.state === ATTACKING && close) ours.push(s);
        } else if (u.hex === b.hex || (u.state === DEFENDING && close)) theirs.push(s);
      }
      for (const s of ours) s.foes.push(...theirs);
      for (const s of theirs) s.foes.push(...ours);
    }
    for (const s of this.squads.values()) if (s.foes.length) s.calm = 0;
  }

  /** Makes the list of miniatures fit the unit's strength. */
  private muster(s: Squad) {
    const { catalog } = this.session;
    const u = s.unit;
    const key = [
      u.row,
      u.tank,
      this.day,
      ...[u.tanks, u.men, u.cars, u.guns, u.at].map((v) => Math.ceil(v)),
    ].join();
    if (key === s.key) return;
    s.key = key;
    const want = roster(u, catalog.units[u.row], catalog.tanks[u.tank], this.session.theatre, this.day);
    const kept: Item[] = [];
    for (const post of want) {
      const old = s.items.find((i) => i.post.kind === post.kind && i.post.n === post.n);
      // New equipment stands where the old did.
      if (old) kept.push(Object.assign(old, { post }));
      else kept.push(this.item(post, s));
    }
    // Lost in a fight: it burns where it stood. What went off with a battlegroup, or came back with one, does not.
    const groups = [...this.session.units.values()].filter((o) => o.row === u.row).length;
    if (groups === s.groups) for (const i of s.items) if (!kept.includes(i) && s.calm < 3) this.wreck(s, i);
    s.groups = groups;
    s.items = kept;
  }
  private item(post: Post, s: Squad): Item {
    const { x, z, turn } = s.march;
    const [hull, top] = [new THREE.Matrix4(), new THREE.Matrix4()];
    const wait = 0.5 + Math.random() * 3;
    const place = { tx: x, tz: z, ox: 0, oz: 0, fresh: false };
    const still = { ...place, kick: 0, size: 0, burst: 0, moving: 0, target: null, look: 0 };
    return { post, x, y: 0, z, turn, aim: turn, wait, hull, top, ...still };
  }
  private wreck(s: Squad, i: Item) {
    if (i.post.kind === "men" || i.size < 0.5 || !this.sees(i.x, i.z)) return;
    this.combat.lose(i.post.model, i.hull, s.colour, turretOf(i.post.model), i.top);
  }

  private squad(s: Squad, dt: number, jump: boolean) {
    const { march, unit: u } = s;
    if (this.session.catalog.units[u.row].wild) return this.herd(s, dt, jump);
    const mid = { ...march, x: march.x + s.ox, z: march.z + s.oz } as Shown;
    this.muster(s);
    if (s.jumps !== march.jumps) {
      s.jumps = march.jumps;
      jump = true;
    }
    const { grow } = this;
    if (jump || dt > 0) s.laid = grow;
    // Seen from far away a few big ones read better than many.
    const most = grow < 1.2 ? 99 : Math.round(THREE.MathUtils.clamp(16 * (1.2 / grow) ** 2.4, 1, 16));
    const fights = s.foes.length > 0;
    const goes = u.state === MOVING || march.speed > 0.05;
    // Whoever is on a train is not on the road.
    const shown = s.items.filter(
      // A machine gun is in the lorry until it is wanted.
      (i, n) =>
        !u.train &&
        !(goes && !fights && i.post.model === "lewis") &&
        n < most &&
        (i.post.kind !== "men" || fights || u.arm === 2),
    );
    const posts = shown.map((i) => i.post);
    const road = goes && !fights && !!this.onRoad[u.hex];
    const slots = fights ? line(posts) : road ? column(posts) : block(posts);
    const wide = grow;

    let face = march.turn;
    if (fights) {
      const [x, z] = s.foes.reduce((sum, f) => [sum[0] + f.march.x, sum[1] + f.march.z], [0, 0]);
      face = Math.atan2(march.z - z / s.foes.length, x / s.foes.length - march.x);
    }
    for (const i of s.items) {
      const slot = slots.get(i.post);
      const size = slot ? 1 : 0;
      i.size += (size - i.size) * (jump ? 1 : 1 - Math.exp(-dt * 5));
      if (!slot) {
        if (i.size > 0.05) this.draw(s, i, fights);
        else [i.x, i.z] = [mid.x, mid.z];
        continue;
      }
      const [a, b] = [
        odd(u.id, i.post.n * 7 + i.post.kind.length),
        odd(i.post.n + 3, u.id * 5 + i.post.kind.length),
      ];
      const loose = road ? 0.02 : 0.08;
      const [f, r] = [(slot.f + a * loose) * wide, (slot.r + b * loose) * wide];
      // On the move the place is on the trail, so a group bends with its way.
      const [bx, bz, along] =
        goes && !fights ? march.back(-f) : [march.x + Math.cos(face) * f, march.z - Math.sin(face) * f, face];
      let [x, z] = [bx + s.ox + Math.sin(along) * r, bz + s.oz + Math.cos(along) * r];
      [x, z] = this.clear(x, z, mid, road);
      if (jump) [i.fresh, i.ox, i.oz] = [true, 0, 0];
      const home = Math.exp(-dt * 0.15);
      i.ox *= home;
      i.oz *= home;
      const [px, pz] = [x + i.ox, z + i.oz];
      if (this.ground.height(px, pz) > 0.014) [x, z] = [px, pz];
      [i.tx, i.tz] = [x, z];
      this.crowded.push(i);
      const rest = along + (fights || road ? a * 0.12 : a * 0.5) + (slot.towed ? Math.PI : 0);
      if (jump) {
        [i.x, i.z, i.turn, i.aim, i.moving] = [x, z, rest, rest, 0];
      } else this.drive(i, x, z, rest, dt, march.speed, !!slot.towed);
      if (dt > 0) this.train(s, i, dt);
      this.draw(s, i, fights);
      if (i.moving > 0.05 && i.post.kind !== "men" && Math.random() < dt * Math.min(i.moving * 16, 7)) {
        const [c, e] = [Math.cos(i.turn), -Math.sin(i.turn)];
        this.fx.add("trail", i.x - c * 0.11 * grow, i.y + 0.02, i.z - e * 0.11 * grow, grow * (1 + i.moving));
      }
    }
  }
  /** Animals go where they like round the middle of their unit. The miniatures of it are only there to be aimed at. */
  private herd(s: Squad, dt: number, jump: boolean) {
    const { mobs } = this;
    if (!mobs) return;
    this.muster(s);
    const { x, z, turn, speed } = s.march;
    const { id, men, seen } = s.unit;
    const herd = { id, x: x + s.ox, z: z + s.oz, turn, pace: speed, points: men, seen: !!seen };
    mobs.herd(herd, dt, this.grow, this.show, jump);
    s.items.forEach((i, n) => {
      const at = mobs.bird(id, n * 3) ?? herd;
      [i.x, i.z, i.tx, i.tz] = [at.x, at.z, at.x, at.z];
      i.y = this.ground.height(at.x, at.z);
      i.size = 1;
    });
  }
  /** Somebody has fired at animals, or a mob has had enough: they run. */
  scare(e: { x: number; z: number; a: number; b: number; type: string }) {
    const { mobs } = this;
    if (!mobs) return;
    const { units } = this.session.catalog;
    const guns = [...this.squads.values()].filter((s) => !units[s.unit.row].wild);
    const off = (s: Squad) => Math.hypot(s.march.x - e.x, s.march.z - e.z);
    const from = guns.toSorted((a, b) => off(a) - off(b))[0]?.march ?? { x: e.x, z: e.z };
    for (const s of this.squads.values())
      if (units[s.unit.row].wild && off(s) < 1)
        mobs.scatter(s.unit.id, e.type === "round" ? e.b : 0, from.x, from.z);
  }
  /** Keeps off the sea, and off the counter that stands behind the group. */
  private clear(x: number, z: number, m: Shown, road: boolean): [number, number] {
    if (this.pieces === "both" && !road) {
      const [dx, dz] = [x - m.x, z - m.z];
      if (Math.abs(dx) < 0.38 && dz < -0.36 && dz > -1) x = m.x + (dx < 0 ? -0.38 : 0.38);
    }
    for (let k = 0; k < 4 && this.ground.height(x, z) < 0.014; k++) {
      x += (m.x - x) * 0.4;
      z += (m.z - z) * 0.4;
    }
    return [x, z];
  }

  /** Drives towards a place. Nothing on wheels or tracks goes sideways. */
  private drive(i: Item, x: number, z: number, rest: number, dt: number, pace: number, towed: boolean) {
    if (dt <= 0) return;
    const { kind } = i.post;
    const [dx, dz] = [x - i.x, z - i.z];
    const far = Math.hypot(dx, dz);
    if (far > 3.5) {
      [i.x, i.z, i.turn] = [x, z, rest];
      return;
    }
    const most = pace * 1.7 + (kind === "men" ? 0.16 : 0.3) * this.grow;
    const want = Math.min(far * 2.6, most);
    const free = kind === "men" || kind === "gun" || kind === "at";
    const near = 0.035 * this.grow;
    if (far < near) {
      i.moving *= Math.exp(-dt * 6);
      i.turn += THREE.MathUtils.clamp(between(i.turn, rest), -dt * 1.5, dt * 1.5);
      return;
    }
    let way = Math.atan2(-dz, dx);
    if (free) {
      i.x += (dx / far) * want * dt;
      i.z += (dz / far) * want * dt;
      i.moving = want;
      // Guns point back at the lorry that tows them, and are swung round to fire.
      const goal = towed ? rest : kind === "men" ? way : rest;
      i.turn += between(i.turn, goal) * (1 - Math.exp(-dt * 5));
      return;
    }
    let off = between(i.turn, way);
    // Close behind it backs up instead of turning round.
    const reverse = Math.abs(off) > 2 && far < 0.45 * this.grow;
    if (reverse) off = between(i.turn, (way += Math.PI));
    const rate = kind === "truck" ? 0.7 + i.moving * 5 : 1.6 + i.moving * 3;
    i.turn += THREE.MathUtils.clamp(off, -dt * rate, dt * rate);
    const go = want * Math.max(Math.cos(off), 0) ** 2 * (reverse ? -0.6 : 1);
    i.moving += (Math.abs(go) - i.moving) * (1 - Math.exp(-dt * 6));
    i.x += Math.cos(i.turn) * go * dt;
    i.z -= Math.sin(i.turn) * go * dt;
  }

  /** Picks a target, turns the gun on it, and fires when it is ready. */
  private train(s: Squad, i: Item, dt: number) {
    const { kind } = i.post;
    i.kick *= Math.exp(-dt * 5);
    if (kind === "truck") return;
    if (!s.foes.length) {
      i.target = null;
      i.aim += between(i.aim, i.turn) * (1 - Math.exp(-dt * 2));
      return;
    }
    i.look -= dt;
    if (!i.target || i.look < 0 || i.target.size < 0.5) {
      const foe = s.foes[Math.floor(Math.random() * s.foes.length)];
      const hard = foe.items.filter(
        (t) => t.size > 0.5 && (kind !== "at" && kind !== "tank" ? true : t.post.kind !== "men"),
      );
      const list = hard.length ? hard : foe.items.filter((t) => t.size > 0.5);
      i.target = list[Math.floor(Math.random() * list.length)] ?? null;
      i.look = 4 + Math.random() * 5;
    }
    const { target } = i;
    if (!target) return;
    const want = Math.atan2(i.z - target.z, target.x - i.x);
    const turret = DRAWS[kind];
    if (turret) i.aim += THREE.MathUtils.clamp(between(i.aim, want), -dt * 1.3, dt * 1.3);
    else if (i.moving < 0.06) {
      i.turn += THREE.MathUtils.clamp(between(i.turn, want), -dt * 1.8, dt * 1.8);
      i.aim = i.turn;
    }
    i.wait -= dt;
    if (i.wait > 0 || i.size < 0.8 || Math.abs(between(i.aim, want)) > 0.12) return;
    const fire = LAUNCHERS[i.post.model] ?? FIRE[kind];
    if (kind === "men" && i.post.n % 4 === 1 && i.burst === 0) i.burst = 6;
    else if (i.burst === 0) i.burst = fire.burst;
    i.burst--;
    i.wait =
      i.burst > 0 ? (fire.round === "rocket" ? RIPPLE : RATTLE) : fire.wait * (0.6 + Math.random() * 0.9);
    this.fire(s, i, target, fire.round, fire.power);
  }
  private fire(s: Squad, i: Item, target: Item, round: Round, power: number) {
    const { combat, ground, grow } = this;
    const mount = MOUNTS[i.post.model];
    const k = METRE * grow;
    const [c, e] = [Math.cos(i.aim), -Math.sin(i.aim)];
    const out = mount ? mount.muzzle * k : 0.95 * k * TALL;
    const up = mount ? (mount.y + mount.rise) * k : 0.7 * k * TALL;
    const from = { x: i.x + c * out, y: i.y + up, z: i.z + e * out };
    i.kick = 1;
    combat.muzzle(from, i.aim, power);
    const hard = target.post.kind !== "men";
    const hits = (round === "shot" && Math.random() < 0.4) || (round === "missile" && Math.random() < 0.75);
    // Most rounds fall a little short, or wide.
    const wide = (hits ? 0.03 : round === "shell" ? 0.32 : round === "rocket" ? 0.5 : 0.14) * grow;
    const [x, z] = [target.x + (Math.random() - 0.5) * 2 * wide, target.z + (Math.random() - 0.5) * 2 * wide];
    const y = ground.height(x, z) + (hits ? 0.06 * grow : 0);
    combat.shoot(round, s.unit.side, from, { x, y, z }, () => {
      if (round === "shell") combat.burst(x, z, 1.5);
      else if (round === "rocket") combat.burst(x, z, 1.1);
      else if (round === "shot" || round === "missile") {
        if (hits && hard) combat.strike({ x, y, z });
        else combat.burst(x, z, 0.75);
      } else if (Math.random() < 0.5) this.fx.add("sand", x, y + 0.01, z, 0.35 * grow);
    });
  }

  /** The matrices of hull and turret, on the slope of the ground. */
  private draw(s: Squad, i: Item, fights: boolean) {
    const { at, part, ground, crowd, grow } = this;
    const { kind, model, n } = i.post;
    const men = kind === "men";
    const scale = METRE * grow * this.show * i.size * (men ? TALL * Math.min(grow ** 0.3, 1.9) : 1);
    if (scale < 0.001) return;
    const [c, e] = [Math.cos(i.turn), -Math.sin(i.turn)];
    const r = 0.09 * grow;
    i.y = ground.height(i.x, i.z);
    let [pitch, roll] = [0, 0];
    if (!men) {
      const [front, back] = [
        ground.height(i.x + c * r, i.z + e * r),
        ground.height(i.x - c * r, i.z - e * r),
      ];
      const [right, left] = [
        ground.height(i.x - e * r, i.z + c * r),
        ground.height(i.x + e * r, i.z - c * r),
      ];
      pitch = Math.atan2(front - back, 2 * r) + i.kick * 0.07;
      roll = Math.atan2(left - right, 2 * r);
      i.y = Math.max(i.y, (front + back) / 2);
    }
    at.position.set(i.x, i.y, i.z);
    at.rotation.set(roll, i.turn, pitch);
    at.scale.setScalar(scale);
    at.updateMatrix();
    i.hull.copy(at.matrix);
    const { catalog, theatre } = this.session;
    const who = catalog.units[s.unit.row];
    const kick = i.kick * 0.45;
    const { rider, horses } = unitHas(theatre.key, who);
    // They ride on a road and push their bicycles aside for a fight.
    // In 1931 cavalry still had horses, and got off them to fight.
    const rides = horses
      ? who.stride >= 1.65 && !(fights && i.moving < 0.06 && n % 3)
      : !!rider && who.stride > 1 && i.moving > 0.02;
    if (men) return crowd.put(manOf(who, n, fights && i.moving < 0.06, theatre, rides), i.hull, s.cloth);
    crowd.put(model, i.hull, s.colour, kick);
    const turret: ModelName | undefined = turretOf(model);
    const mount = MOUNTS[model];
    if (!turret || !mount) return;
    i.top.copy(i.hull).multiply(part.makeRotationY(i.aim - i.turn).setPosition(mount.x, mount.y, 0));
    crowd.put(turret, i.top, s.colour, kick);
  }

  /** Supply columns. They stay in sight from far away, because they are what there is to raid. */
  private lorries(dt: number, far: number, running: boolean, haste: number) {
    const { session, ground, roads, fx, columns } = this;
    const big = magnify(far);
    const here = new Set<number>();
    for (const c of session.columns) {
      here.add(c.id);
      const [x, z] = roads.bend(c.x, c.z);
      const known = columns.get(c.id);
      const m = known?.march ?? new March(x, z, c.side ? Math.PI : 0);
      if (!known) columns.set(c.id, { march: m, side: c.side });
      m.follow(x, z, dt, haste);
      const truck = this.lorry(c.id, c.side);
      const many = far > 40 ? 2 : 3;
      for (let k = 0; k < many; k++) {
        const [px, pz, turn] = m.back((k - (many - 1) / 2) * 0.33 * big);
        this.crowd.put(truck, this.stand(px, pz, turn, big), this.tint);
        if (running && m.speed > 0.05 && far < 50 && Math.random() < dt * 3) {
          const [cos, sin] = [Math.cos(turn) * 0.12, Math.sin(turn) * 0.12];
          fx.add("trail", px - cos, ground.height(px, pz) + 0.02, pz + sin, big);
        }
      }
    }
    for (const id of columns.keys()) if (!here.has(id)) columns.delete(id);
  }
  /** Which lorry a column has. Its paint is in `tint`. */
  private lorry(id: number, side: number): ModelName {
    const { theatre } = this.session;
    const nation = theatre.nations[side];
    const truck = truckOf(nation, id, theatre, this.day);
    this.tint.set(PAINT[truck === "lancia" ? "italian" : nation]);
    this.tint.lerp(this.grey.clone().set(SIDE[side]), 0.2);
    return truck;
  }
  /** Where a lorry of a column stands, on the slope of the road. */
  private stand(x: number, z: number, turn: number, big: number) {
    const { ground, at } = this;
    const [cos, sin] = [Math.cos(turn) * 0.1, Math.sin(turn) * 0.1];
    at.position.set(x, ground.height(x, z) + 0.012, z);
    at.rotation.set(
      0,
      turn,
      Math.atan2(ground.height(x + cos, z - sin) - ground.height(x - cos, z + sin), 0.2),
    );
    at.scale.setScalar(METRE * 0.85 * big);
    at.updateMatrix();
    return at.matrix;
  }
  /** Lorries of a column that aircraft have hit burn on the road: one of them, or all when the column is gone. It gives back
   * where. */
  strand(e: { x: number; z: number; b: number }): Spot[] {
    const { combat, session } = this;
    const [ex, ez] = this.roads.bend(e.x, e.z);
    const off = (m: March) => Math.hypot(m.x - ex, m.z - ez);
    const there = [...this.columns].filter(([, c]) => c.side === e.b && off(c.march) < 1.5);
    const [id, known] = there.toSorted((a, b) => off(a[1].march) - off(b[1].march))[0] ?? [0];
    const march = known?.march ?? new March(ex, ez, e.b ? Math.PI : 0);
    const lives = session.columns.some((c) => c.id === id);
    const truck = this.lorry(id, e.b);
    const big = combat.size;
    return (lives ? [-1] : [-1, 0, 1]).map((k) => {
      const [x, z, turn] = march.back(k * 0.33 * big);
      // Off the road, or the next ones would drive through them.
      const [px, pz] = [x + Math.sin(turn) * 0.09 * big, z + Math.cos(turn) * 0.09 * big];
      combat.lose(truck, this.stand(px, pz, turn + k * 0.5, big), this.tint);
      return { x: px, y: 0, z: pz };
    });
  }
  /** Something of a paint that burns here. */
  wreckAt(model: ModelName, at: THREE.Matrix4, paint: string) {
    this.combat.lose(model, at, this.tint.set(paint));
  }
}
