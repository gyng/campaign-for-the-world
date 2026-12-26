// Warships off the coast. They sail in, train their turrets on the target, fire together, and leave again.
// The sim only knows that a fleet shells a hex.
import * as THREE from "three";
import { forceOf, shipsOf } from "../data/forces.ts";
import { today } from "../data/words.ts";
import type { Session, Squadron } from "../sim/session.ts";
import type { Combat } from "./combat.ts";
import type { Crowd } from "./crowd.ts";
import type { Fx } from "./fx.ts";
import type { Ground } from "./ground.ts";
import type { ModelName } from "./models.ts";
import { WARSHIPS } from "./models/ships.ts";

/** Where a ship lies, and which way it points. */
export type Berth = { x: number; z: number; turn: number };
/** One gun turret: how far it has turned from the bow, how far its guns are back, and when it fires. */
type Turret = { yaw: number; back: number; fires: number };
type Ship = { berth: Berth; way: number; turrets: Turret[]; puff: number; fired: number };
type Station = {
  name: keyof typeof WARSHIPS;
  ships: Ship[];
  x: number;
  z: number;
  here: number;
  due: number;
  gone: boolean;
};

/** Seconds between broadsides, between two turrets of one, and that a ship takes to sail in. */
const SALVO = 5.5;
const RIPPLE = 0.09;
const COMES = 7;
/** Radians a second that a turret turns, and how far it can from the way it rests. */
const TRAINS = 0.55;
const ARC = 2.45;
/** Parts of a ship's own size: how high the guns are, how long, and how far they jump back. */
const [HIGH, MUZZLE, JUMP] = [0.4, 0.5, 0.11];
/** Hexes that touch are closer than this. */
const BESIDE = 1.3;
/** The turrets of a ship, pointing where they rest. */
const rest = (name: keyof typeof WARSHIPS) =>
  WARSHIPS[name].mounts.map(([, , way]): Turret => ({
    yaw: way > 0 ? 0 : Math.PI,
    back: 0,
    fires: Infinity,
  }));
const near = (r: number) => (Math.random() - 0.5) * 2 * r;
/** The short way round from one angle to another. */
const between = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Where the ships of a squadron keep behind and beside the first, in lengths of a big one. */
const FORM: [back: number, side: number][] = [
  [0, 0],
  [0.62, 0.5],
  [0.62, -0.5],
  [1.24, 0],
];
/** Seconds in which a ship goes down, and between two of a squadron. */
const [SINKS, AFTER] = [16, 2.5];
/** Below this share of their hulls the ships of a squadron smoke. */
const HURT = 0.55;
/** Puts a ship that was hit so many seconds ago deeper in the water, over on her side and down by the bow. */
export function settle(hull: THREE.Object3D, since: number, fx: Fx, dt: number) {
  const t = THREE.MathUtils.clamp(since / SINKS, 0, 1);
  const size = hull.scale.x;
  const { x, z } = hull.position;
  hull.rotation.x += 0.75 * THREE.MathUtils.smoothstep(t, 0, 0.8);
  hull.rotation.z -= 0.3 * THREE.MathUtils.smoothstep(t, 0.25, 1);
  hull.position.y -= size * 0.95 * THREE.MathUtils.smoothstep(t, 0.15, 1);
  hull.updateMatrix();
  if (dt <= 0) return t < 1;
  const chance = (rate: number) => Math.random() < dt * rate;
  if (since <= dt) {
    fx.add("flash", x, size * 0.3, z, size * 6);
    for (let i = 0; i < 6; i++) fx.add("splash", x + near(size * 0.4), 0.02, z + near(size * 0.4), size * 3);
  }
  if (t < 0.7 && chance(9))
    fx.add("fire", x + near(size * 0.3), size * 0.3, z + near(size * 0.15), size * 2.6);
  if (t < 0.9 && chance(8))
    fx.add("soot", x + near(size * 0.3), size * 0.4, z + near(size * 0.15), size * 2.8);
  // The water closes over her.
  if (t > 0.6 && chance(8)) fx.add("splash", x + near(size * 0.45), 0.02, z + near(size * 0.3), size * 1.6);
  return t < 1;
}
type Squad = { x: number; z: number; turn: number; list: Station[] };

export class Fleet {
  private stations = new Map<number, Station>();
  private squads = new Map<number, Squad>();
  /** Squadrons that were sunk, and each of their ships on her way down. */
  private lost = new Set<number>();
  private sinking: { station: Station; since: number; i: number }[] = [];
  private hull = new THREE.Object3D();
  private top = new THREE.Object3D();
  private part = new THREE.Matrix4();
  private clock = 0;
  private session: Session;
  private ground: Ground;
  private fx: Fx;
  private combat: Combat;
  private moor: (x: number, z: number) => Berth[];
  /** Told of each broadside and of where it lands, and how big the guns are beside those of a battleship. */
  heard: (what: "salvo" | "shells", x: number, z: number, big: number) => void = () => {};

  constructor(
    session: Session,
    ground: Ground,
    fx: Fx,
    combat: Combat,
    moor: (x: number, z: number) => Berth[],
  ) {
    [this.session, this.ground, this.fx, this.combat, this.moor] = [session, ground, fx, combat, moor];
  }

  /** `wake` draws foam behind a ship that moves. */
  update(
    dt: number,
    time: number,
    scale: number,
    crowd: Crowd,
    wake: (x: number, z: number, turn: number, size: number) => void,
  ) {
    this.clock += dt;
    const { session, stations } = this;
    const kind = session.catalog.things.indexOf("fleet");
    const { key, nations } = session.theatre;
    const now = new Set<number>();
    for (const f of session.things) {
      if (f.kind !== kind) continue;
      now.add(f.hex);
      const s = stations.get(f.hex);
      if (s) s.gone = false;
      else {
        const { fleet = "queen" } = forceOf(key, nations[f.side], today(session));
        stations.set(f.hex, this.arrive(f.x, f.z, fleet));
      }
    }
    for (const [hex, s] of stations) {
      if (!now.has(hex)) s.gone = true;
      s.here = Math.max(0, Math.min(1, s.here + (s.gone ? -dt : dt) / COMES));
      if (s.gone && s.here <= 0) {
        stations.delete(hex);
        continue;
      }
      this.fire(s, s.name, scale, dt);
      s.ships.forEach((ship, i) => this.sail(s, ship, i, s.name, time, scale, dt, crowd, wake));
    }
    this.cruise(dt, time, scale, crowd, wake);
  }

  /** Squadrons that the sim moves over the map. Each ship keeps her place behind the first and trains her guns on whatever
   * the squadron fires at. */
  private cruise(
    dt: number,
    time: number,
    scale: number,
    crowd: Crowd,
    wake: (x: number, z: number, turn: number, size: number) => void,
  ) {
    const { session, squads } = this;
    const { catalog, theatre } = session;
    for (const [id, at] of squads) {
      if (session.squadrons.has(id)) continue;
      squads.delete(id);
      if (this.lost.delete(id))
        for (const [i, station] of at.list.entries()) {
          const { x, z } = station.ships[0].berth;
          // One that lay on land was never drawn.
          if (i && this.ground.height(x, z) > 0.001) continue;
          station.gone = true;
          this.sinking.push({ station, since: -i * AFTER, i });
        }
    }
    this.sinking = this.sinking.filter((s) => {
      s.since += dt;
      return this.sail(
        s.station,
        s.station.ships[0],
        s.i,
        s.station.name,
        time,
        scale,
        dt,
        crowd,
        wake,
        s.since,
      );
    });
    for (const q of session.squadrons.values()) {
      let at = squads.get(q.id);
      if (!at) {
        const list = shipsOf(theatre.key, catalog.squadrons[q.row].key).map((name): Station => ({
          name,
          ships: [{ berth: { x: q.x, z: q.z, turn: 0 }, way: 0, turrets: rest(name), puff: 0, fired: -99 }],
          x: q.x,
          z: q.z,
          here: 1,
          due: this.clock,
          gone: true,
        }));
        squads.set(q.id, (at = { x: q.x, z: q.z, turn: 0, list }));
      }
      const [dx, dz] = [q.x - at.x, q.z - at.z];
      const moves = Math.hypot(dx, dz) > 0.02;
      if (moves) at.turn += between(at.turn, Math.atan2(-dz, dx)) * Math.min(dt * 1.6, 1);
      const share = Math.min(dt * 2.5, 1);
      at.x += dx * share;
      at.z += dz * share;
      const aim = this.target(q);
      const [cos, sin] = [Math.cos(at.turn), Math.sin(at.turn)];
      for (const [i, s] of at.list.entries()) {
        const [back, side] = FORM[i % FORM.length].map((v) => v * scale * 4);
        const [x, z] = [at.x - cos * back + sin * side, at.z + sin * back + cos * side];
        // Off a narrow coast those behind would lie on land.
        if (i && this.ground.height(x, z) > 0.001) continue;
        s.ships[0].berth = { x, z, turn: at.turn };
        // Where it points when there is nothing to fire at.
        [s.x, s.z] = aim ?? [x + cos, z - sin];
        s.gone = !aim;
        this.fire(s, s.name, scale, dt);
        this.sail(s, s.ships[0], i, s.name, time, scale, dt, crowd, wake);
        if (moves) wake(x, z, at.turn, scale * 0.8);
        // Hit hard, but still afloat.
        if (q.hull < HURT && dt > 0 && Math.random() < dt * 3)
          this.fx.add("soot", x + near(scale * 0.2), scale * 0.45, z + near(scale * 0.1), scale * 1.8);
      }
    }
  }
  /** The sim says that a squadron was sunk. */
  sink(id: number) {
    if (this.squads.has(id)) this.lost.add(id);
  }
  reset() {
    this.lost.clear();
    this.sinking.length = 0;
    this.squads.clear();
  }
  /** What a squadron fires at: the nearest of the enemy's in a fight, or the coast that it shells. */
  private target(q: Squadron): [number, number] | null {
    const { squadrons, catalog, grid } = this.session;
    if (q.fights) {
      const far = (s: Squadron) => Math.hypot(s.x - q.x, s.z - q.z);
      const foes = [...squadrons.values()].filter((s) => s.side !== q.side && !s.port);
      const foe = foes.toSorted((a, b) => far(a) - far(b))[0];
      return foe ? [foe.x, foe.z] : null;
    }
    if (catalog.tasks[q.task] !== "shell") return null;
    const [x, z] = grid.centre(q.goal);
    return Math.hypot(x - q.x, z - q.z) < BESIDE ? [x, z] : null;
  }

  private arrive(x: number, z: number, name: keyof typeof WARSHIPS): Station {
    const sea = (px: number, pz: number) => this.ground.height(px, pz) <= 0.001;
    const river = name === "patrol";
    const ships = (river ? along(this.ground, x, z) : this.moor(x, z).slice(-3)).map((b): Ship => {
      // Broadside on to the shore.
      const berth = river ? b : { ...b, turn: b.turn + 0.27 };
      const [c, s] = [Math.cos(berth.turn), -Math.sin(berth.turn)];
      let way = 0;
      while (way < 4 && sea(b.x - c * (way + 0.9), b.z - s * (way + 0.9))) way += 0.1;
      return { berth, way, turrets: rest(name), puff: 0, fired: -99 };
    });
    return { name, ships, x, z, here: 0, due: this.clock + COMES + 1.5, gone: false };
  }

  /** Gives the order to all turrets, one just after the other. */
  private fire(s: Station, name: keyof typeof WARSHIPS, scale: number, dt: number) {
    if (dt <= 0 || s.gone || s.here < 1 || this.clock < s.due || !s.ships.length) return;
    s.due = this.clock + SALVO * (0.85 + Math.random() * 0.3);
    const [first] = s.ships;
    const { guns, blow } = WARSHIPS[name];
    this.heard("salvo", first.berth.x, first.berth.z, blow);
    s.ships.forEach((ship, i) => {
      ship.fired = this.clock + i * 0.16;
      ship.turrets.forEach((t, k) => (t.fires = ship.fired + k * RIPPLE));
    });
    // The guns are heard once, and so is the first shell to land.
    let told = false;
    for (let i = 0; i < guns; i++) {
      const { berth } = s.ships[i % s.ships.length];
      const to = { x: s.x + near(0.45), y: 0, z: s.z + near(0.45) };
      to.y = Math.max(this.ground.height(to.x, to.z), 0);
      this.combat.shoot("shell", 0, { x: berth.x, y: scale * HIGH, z: berth.z }, to, () => {
        this.combat.burst(to.x, to.z, 1.7 * blow ** 0.5);
        if (!told) this.heard("shells", to.x, to.z, blow);
        told = true;
      });
    }
  }

  private sail(
    s: Station,
    ship: Ship,
    i: number,
    name: keyof typeof WARSHIPS,
    time: number,
    scale: number,
    dt: number,
    crowd: Crowd,
    wake: (x: number, z: number, turn: number, size: number) => void,
    /** Seconds that she has been going down. */
    down = 0,
  ) {
    const { hull, top, fx } = this;
    const { mounts, turret, barrels, funnels, blow } = WARSHIPS[name];
    const { turn } = ship.berth;
    const [c, n] = [Math.cos(turn), -Math.sin(turn)];
    // It slows down as it comes to its place, and leaves the way it came in, over the horizon.
    const left = (1 - s.here) ** 2 * ship.way;
    const [x, z] = [ship.berth.x - c * left, ship.berth.z - n * left];
    const size = scale * 1.15 * THREE.MathUtils.smoothstep(s.here, 0, 0.25);
    if (size < 0.002) return false;
    hull.position.set(x, Math.sin(time * 0.8 + i * 2) * 0.004, z);
    // It rolls about its own length and pitches a little. A broadside pushes it over, and it swings back.
    const aim = Math.atan2(-(s.z - z), s.x - x) - turn;
    const since = Math.max(0, this.clock - ship.fired);
    const heel = 0.075 * Math.sin(since * 2.1) * Math.exp(-since * 0.75) * blow * Math.sign(Math.sin(aim));
    hull.rotation.set(
      Math.sin(time * 0.7 + i * 2) * 0.022 + heel,
      turn,
      Math.sin(time * 0.53 + i) * 0.008,
      "YXZ",
    );
    hull.scale.setScalar(size);
    hull.updateMatrix();
    const afloat = down <= 0 || settle(hull, down, fx, dt);
    if (!afloat) return false;
    crowd.put(name, hull.matrix, "#ffffff");
    if (s.here < 0.95 && left > 0.02) wake(x, z, turn, size);

    mounts.forEach(([along, up, rest], k) => {
      const t = ship.turrets[k];
      const home = rest > 0 ? 0 : Math.PI;
      const want = s.gone ? 0 : Math.max(-ARC, Math.min(ARC, between(home, aim)));
      const off = between(home, t.yaw);
      t.yaw = home + off + Math.max(-TRAINS * dt, Math.min(TRAINS * dt, want - off));
      t.back = Math.max(0, t.back - dt * 1.1);
      if (this.clock >= t.fires) {
        t.fires = Infinity;
        t.back = 1;
        const a = turn + t.yaw;
        this.blast(
          x + (c * along + Math.cos(a) * MUZZLE * blow) * size,
          z + (n * along - Math.sin(a) * MUZZLE * blow) * size,
          a,
          size * blow,
        );
      }
      top.position.set(along, up, 0);
      top.rotation.y = t.yaw;
      top.updateMatrix();
      this.part.multiplyMatrices(hull.matrix, top.matrix);
      crowd.put(turret as ModelName, this.part, "#ffffff");
      const jump = JUMP * blow * t.back ** 2;
      top.position.set(along - Math.cos(t.yaw) * jump, up, Math.sin(t.yaw) * jump);
      top.updateMatrix();
      this.part.multiplyMatrices(hull.matrix, top.matrix);
      crowd.put(barrels as ModelName, this.part, "#ffffff");
    });
    // Oil smoke from the funnels, thicker under way.
    ship.puff += dt * (s.here < 1 ? 5 : 2.2);
    if (ship.puff < 1 || down > 0) return true;
    ship.puff = 0;
    for (const f of funnels)
      fx.add("smoke", x + c * f * size, size * 0.8, z + n * f * size, size * 0.75, [
        near(0.03) - 0.05,
        near(0.03),
      ]);
    return true;
  }

  /** What comes out of the guns of one turret: fire, a brown cloud that is thrown forward, and flat water below. */
  private blast(x: number, z: number, turn: number, size: number) {
    const { fx } = this;
    const y = size * HIGH;
    const [c, s] = [Math.cos(turn), -Math.sin(turn)];
    fx.add("flash", x, y, z, size * 4);
    fx.add("flash", x + c * size * 0.3, y, z + s * size * 0.3, size * 2.6);
    fx.add("glow", x, y, z, size * 1.3);
    for (let i = 0; i < 5; i++) {
      const v = 0.25 + i * 0.13;
      fx.add("gun", x + c * size * 0.1 * i, y, z + s * size * 0.1 * i, size * 4.5, [
        c * v + near(0.04),
        s * v + near(0.04),
      ]);
    }
    for (let i = 0; i < 3; i++)
      fx.add("smoke", x + c * size * (0.3 + i * 0.35), y, z + s * size * (0.3 + i * 0.35), size * 1.5, [
        c * 0.12,
        s * 0.12,
      ]);
    for (let i = 0; i < 4; i++)
      fx.add(
        "splash",
        x + c * size * 0.5 + near(size * 0.3),
        0.015,
        z + s * size * 0.5 + near(size * 0.3),
        size * 1.4,
      );
  }
}

/** Two or three gunboats in line, in the middle of the river beside a hex and pointing along it. */
function along(ground: Ground, x: number, z: number): Berth[] {
  const wet = (px: number, pz: number) => ground.height(px, pz) <= 0.001;
  /** Hexes of open water from a point, one way. */
  const clear = (px: number, pz: number, a: number, most: number) => {
    let r = 0;
    while (r < most && wet(px + Math.cos(a) * (r + 0.05), pz + Math.sin(a) * (r + 0.05))) r += 0.05;
    return r;
  };
  const spots: { x: number; z: number; room: number; a: number; score: number }[] = [];
  for (let dx = -2; dx <= 2; dx += 0.1)
    for (let dz = -2; dz <= 2; dz += 0.1) {
      const [px, pz, off] = [x + dx, z + dz, Math.hypot(dx, dz)];
      if (off > 2 || off < 0.3 || !wet(px, pz)) continue;
      // The way with the most water ahead and behind is the way of the river.
      let [long, a] = [0, 0];
      for (let b = 0; b < Math.PI; b += Math.PI / 12) {
        const n = clear(px, pz, b, 0.8) + clear(px, pz, b + Math.PI, 0.8);
        if (n > long) [long, a] = [n, b];
      }
      const room = Math.min(
        clear(px, pz, a + Math.PI / 2, 0.4),
        clear(px, pz, a - Math.PI / 2, 0.4),
        clear(px, pz, a, 0.4),
        clear(px, pz, a + Math.PI, 0.4),
      );
      if (room >= 0.05) spots.push({ x: px, z: pz, room, a, score: room - off * 0.08 });
    }
  spots.sort((p, q) => q.score - p.score);
  const made: Berth[] = [];
  for (const s of spots) {
    if (made.every((m) => Math.hypot(m.x - s.x, m.z - s.z) > 0.75)) made.push({ x: s.x, z: s.z, turn: -s.a });
    if (made.length === 3) break;
  }
  return made;
}
