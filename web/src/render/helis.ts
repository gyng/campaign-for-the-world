// Helicopters on their way between the ships and the dumps. The sim knows how many work for each dump and where they load.
// Here they go there and back, with a load under them on the way out. Those that move a unit fly beside each other.
import * as THREE from "three";
import { PAINT } from "../data/look.ts";
import type { Noise } from "../data/sound.ts";
import { forceOf, nth } from "../data/forces.ts";
import { today } from "../data/words.ts";
import type { Session } from "../sim/session.ts";
import { Crowd } from "./crowd.ts";
import type { Fx } from "./fx.ts";
import type { Ground } from "./ground.ts";
import { magnify } from "./magnify.ts";
import { ROTORS as FALKLANDS_ROTORS } from "./models/falklands.ts";
import { FULDA_ROTORS } from "./models/fulda.ts";
import { GRENADA_ROTORS } from "./models/grenada.ts";
import { GULF_ROTORS } from "./models/gulf.ts";
import { ROTORCRAFT_ROTORS } from "./models/rotorcraft.ts";

const ROTORS = {
  ...FALKLANDS_ROTORS,
  ...GULF_ROTORS,
  ...ROTORCRAFT_ROTORS,
  ...FULDA_ROTORS,
  ...GRENADA_ROTORS,
};
type Name = keyof typeof ROTORS;
/** The most that are drawn, in all and for one dump. */
const [MOST, EACH] = [36, 4];
/** Hexes a second, and seconds on the ground at each end. */
const [SPEED, STAY] = [1.15, 1.6];
/** Hexes above the highest ground on the way, and for a metre before it grows with distance. */
const [HIGH, METRE] = [0.55, 0.027];
/** Radians a second. Slower than the real one, or it would seem to stand still. */
const SPIN = 17;
/** A dump that lorries fill, in `Base` of supply.rs. Helicopters do not load there. */
const FIELD = 0;
/** Hexes and radians a second of one that comes down. */
const [DROPS, TURNS] = [0.24, 2.6];
const { smoothstep } = THREE.MathUtils;

export class Helis {
  private crowd = new Crowd(MOST * 2, [
    "seaking",
    "wessex",
    "chinook",
    "apache",
    "blackHawk",
    "hind",
    "hip8",
    "cobra",
    "huey",
    "sioux",
    "seaknight",
    "rotor3sea",
    "rotor2",
    "rotor2small",
    "rotor5",
    "rotor4",
    "rotor3",
    "rotor2",
    "sling",
  ]);
  readonly group = this.crowd.group;
  private session: Session;
  private ground: Ground;
  private at = new THREE.Object3D();
  private hub = new THREE.Matrix4();
  private lift = new THREE.Matrix4();
  /** Runs only while the war does. The rotors turn with it. */
  private clock = 0;
  private drawn = 0;
  /** Where each of them is. */
  noises: Noise[] = [];
  /** Wounded flown out when last looked, and the time until which machines are seen fetching more. */
  private saved = -1;
  private until = 0;
  /** The side that has just lost one. The next of theirs in the air is the one. */
  private doomed = -1;
  /** Nobody waits longer than this for one to be in the air. */
  private forget = 0;
  private falling: { name: Name; x: number; y: number; z: number; turn: number; side: number } | null = null;
  /** Those that were shot down, and until when nobody takes their place. */
  private missing = new Map<number, number>();
  /** Told where one came down on land. */
  crashed: (x: number, z: number) => void = () => {};
  private fx: Fx;
  /** No more than the side has. */
  private most = 0;

  constructor(session: Session, ground: Ground, fx: Fx) {
    [this.session, this.ground, this.fx] = [session, ground, fx];
    this.at.rotation.order = "YZX";
  }

  reset() {
    this.falling = null;
    this.doomed = -1;
    this.missing.clear();
  }
  /** A side has a helicopter less. */
  lose(side: number) {
    if (this.falling) return;
    [this.doomed, this.forget] = [side, this.clock + 12];
  }
  /** Down in a slow spin, with smoke behind it. */
  private fall(dt: number, scale: number) {
    const f = this.falling;
    if (!f) return;
    const { ground, fx, at } = this;
    f.y -= DROPS * dt;
    f.turn += TURNS * dt;
    const floor = Math.max(ground.height(f.x, f.z), 0);
    if (dt > 0 && Math.random() < dt * 14) fx.add("soot", f.x, f.y, f.z, 0.7);
    if (dt > 0 && Math.random() < dt * 6) fx.add("fire", f.x, f.y, f.z, 0.7);
    if (f.y < floor + 0.03) {
      this.falling = null;
      fx.add("flash", f.x, floor + 0.08, f.z, 1.2);
      for (let i = 0; i < 4; i++) fx.add(floor > 0.001 ? "earth" : "splash", f.x, floor + 0.04, f.z, 1.2);
      this.crashed(f.x, f.z);
      return;
    }
    at.position.set(f.x, f.y, f.z);
    at.rotation.set(0.2, f.turn, -0.15);
    at.scale.setScalar(scale);
    at.updateMatrix();
    this.show(f.name, f.side, 0);
  }

  update(dt: number, far: number) {
    const { session, crowd } = this;
    // Most campaigns have none, and pay nothing for this. A watcher is told only of those of the first side.
    if (!(session.hud.helis > 0) && !session.watching && !this.drawn) return;
    this.clock += dt;
    this.drawn = 0;
    this.noises = [];
    this.most = session.watching ? MOST : Math.min(Math.ceil(session.hud.helis), MOST);
    crowd.clear();
    const scale = METRE * magnify(far);
    for (const d of session.dumps.values()) {
      const from = d.flown > 0 ? session.dumps.get(d.flownFrom) : undefined;
      if (!from) continue;
      const many = Math.min(Math.ceil(d.flown), EACH);
      for (let i = 0; i < many; i++) this.shuttle(from, d, d.id * 5 + i, i / many, d.side, scale, true);
    }
    for (const u of session.mine) {
      if (u.lift < 0) continue;
      const { cols, row } = session.catalog;
      const r = Math.floor(u.lift / cols);
      const to = { x: (u.lift % cols) + 0.5 * (r & 1), z: r * row };
      for (let i = 0; i < EACH; i++) this.shuttle(u, to, u.id * 5 + i, i / EACH, u.side, scale, false);
    }
    this.fetch(scale);
    this.fall(dt, scale);
    crowd.done();
  }

  /** They fetch the wounded from our fights, while the sim says that they do. */
  private fetch(scale: number) {
    const { session } = this;
    if (session.watching) return;
    const now = session.hud.flownOut;
    if (this.saved >= 0 && now > this.saved) this.until = this.clock + 20;
    this.saved = now;
    if (this.clock > this.until) return;
    const bases = [...session.dumps.values()].filter((d) => d.side === session.side && d.base !== FIELD);
    session.battles.slice(0, 6).forEach((b, i) => {
      const far = (d: { x: number; z: number }) => Math.hypot(d.x - b.x, d.z - b.z);
      const base = bases.sort((p, q) => far(p) - far(q))[0];
      if (base)
        for (let j = 0; j < 2; j++) this.shuttle(base, b, i * 5 + j, j / 2, session.side, scale, false);
    });
  }

  /** One where `at` is, with its rotors. */
  private show(name: Name, side: number, n: number) {
    const { at, crowd, session } = this;
    const paint = PAINT[session.theatre.nations[side]];
    crowd.put(name, at.matrix, paint);
    for (const [blades, hx, hy] of ROTORS[name]) {
      this.hub.makeRotationY(this.clock * SPIN * (hx < 0 ? -1 : 1) + n).setPosition(hx, hy, 0);
      crowd.put(blades, this.lift.multiplyMatrices(at.matrix, this.hub), paint);
    }
  }
  private shuttle(
    a: { x: number; z: number },
    b: { x: number; z: number },
    n: number,
    share: number,
    side: number,
    scale: number,
    goods: boolean,
  ) {
    if (this.drawn >= this.most || (this.missing.get(n) ?? 0) > this.clock) return;
    const { ground, session, at, crowd } = this;
    const { key, nations } = session.theatre;
    const { helis = ["seaking"] } = forceOf(key, nations[side], today(session));
    const name = nth(helis, n) as Name;
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    if (long < 0.5) return;
    const leg = long / SPEED + STAY;
    const round = (this.clock / (leg * 2) + share) % 1;
    const out = round < 0.5;
    // Seconds of this leg, the first of them on the ground.
    const t = (out ? round : round - 0.5) * 2 * leg - STAY;
    const way = Math.max(t, 0) / (leg - STAY);
    const eased = way + Math.sin(way * Math.PI * 2) * -0.03;
    const k = out ? eased : 1 - eased;
    // Each keeps a little to one side, so that nobody meets the others head on.
    const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
    const off = (out ? 0.16 : -0.16) * smoothstep(Math.min(way, 1 - way), 0, 0.2);
    // And each has its own spot to come down on, beside the others.
    const beside = 0.35 + (n % 4) * 0.17;
    const [px, pz] = [Math.cos(n * 2.4) * beside, Math.sin(n * 2.4) * beside];
    const [x, z] = [a.x + (b.x - a.x) * k - dz * off + px, a.z + (b.z - a.z) * k + dx * off + pz];
    const up = smoothstep(way * long, 0, 1.4) * (1 - smoothstep(way * long, long - 1.4, long));
    // Close over the ground, as they flew, and over the next hill before it comes.
    let floor = 0;
    for (const ahead of [-0.8, 0, 0.8, 1.6]) {
      const s = out ? 1 : -1;
      floor = Math.max(floor, ground.height(x + dx * s * ahead * up, z + dz * s * ahead * up));
    }
    const y = floor + up * HIGH;
    const pace = smoothstep(up, 0, 1);
    at.position.set(x, y, z);
    at.rotation.set(0, Math.atan2(-dz, dx) + (out ? 0 : Math.PI), -0.1 * pace);
    at.scale.setScalar(scale);
    at.updateMatrix();
    if (side === this.doomed && up > 0.9 && this.clock < this.forget) {
      this.doomed = -1;
      this.missing.set(n, this.clock + leg);
      this.falling = { name, x, y, z, turn: at.rotation.y, side };
      return;
    }
    const paint = PAINT[nations[side]];
    this.show(name, side, n);
    if (goods && out && up > 0.4) {
      this.hub.makeTranslation(0, -5.6, 0);
      crowd.put("sling", this.lift.multiplyMatrices(at.matrix, this.hub), paint);
    }
    this.drawn++;
    // They wait on the ground with the engine off.
    if (up > 0.05) this.noises.push({ bed: "heli", x, z });
  }
}
