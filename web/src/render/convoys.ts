// Freighters that sail between the edge of the map and each port that works, with foam behind them.
// The sim only counts tons, so these are for the eye: more tons mean more ships. And landing ships off open beaches.
import { quirksOf } from "../data/quirks.ts";
import * as THREE from "three";
import { magnify } from "./magnify.ts";
import type { ModelName } from "./models.ts";
import { SHIPS } from "./models/ships.ts";
import { forceOf, nth } from "../data/forces.ts";
import { today } from "../data/words.ts";
import type { Session } from "../sim/session.ts";
import type { Combat } from "./combat.ts";
import { Crowd } from "./crowd.ts";
import { type Berth, Fleet, settle } from "./fleet.ts";
import type { Fx } from "./fx.ts";
import type { Ground } from "./ground.ts";

/** Hexes a second. */
const SPEED = 0.32;
/** Between the way in and the way out, in hexes. */
const APART = 0.34;
const MOST = 40;
/** The least share of a convoy that must be lost before a ship is seen to go down, and seconds until another takes her place. */
const [SUNK, REPLACED] = [0.04, 45];
/** A dump that ships fill over a beach: a row of `BASES`. */
const BEACH = 6;
/** A freighter that goes down, and the seconds since she was hit. */
type Hit = { kind: ModelName; x: number; z: number; turn: number; since: number };
/** A line of open sea from the bay out to the edge. */
type Lane = { x: number; z: number; dx: number; dz: number; long: number };

const VERTEX = `varying vec2 at; varying float seed;
void main() { at = uv; seed = instanceMatrix[3].x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`;
const FRAGMENT = `uniform float time; varying vec2 at; varying float seed;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  // One at the bow, zero at the far end.
  float side = abs(at.y - 0.5) * 2.0, back = 1.0 - at.x;
  float arms = smoothstep(0.16, 0.0, abs(side - 0.16 - back * 0.8));
  float churn = smoothstep(0.22 + back * 0.12, 0.0, side) * smoothstep(0.2, 0.42, back);
  float torn = soft(vec2(at.x * 24.0 + time * 1.5 + seed, at.y * 14.0));
  float a = (arms * 0.55 + churn * 0.8) * (1.0 - back) * smoothstep(0.0, 0.06, back) * (0.35 + 0.9 * torn);
  gl_FragColor = vec4(vec3(0.93, 0.97, 0.97), min(a, 0.75));
  #include <colorspace_fragment>
}`;

export class Convoys {
  readonly group = new THREE.Group();
  readonly lanes = new Map<number, Lane>();
  private session: Session;
  private crowd = new Crowd(MOST, Object.keys(SHIPS) as (keyof typeof SHIPS)[]);
  private ground: Ground;
  /** Where landing ships lie off each beach, by its dump. */
  private berths = new Map<number, Berth[]>();
  private wakes: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private at = new THREE.Object3D();
  private fx: Fx;
  private clock = 0;
  /** Freighters to be sunk with the next frame, those that go down, and until when the place of each stays empty. */
  private doomed = 0;
  private hits: Hit[] = [];
  private missing = new Map<string, number>();
  readonly bays: Map<number, [number, number]>;
  readonly fleet: Fleet;
  /** Units on board: where their ships are drawn, and which way they sail. */
  private aboard = new Map<number, { x: number; z: number; turn: number }>();

  constructor(session: Session, ground: Ground, bays: Map<number, [number, number]>, fx: Fx, combat: Combat) {
    [this.session, this.fx, this.ground, this.bays] = [session, fx, ground, bays];
    this.fleet = new Fleet(session, ground, fx, combat, (x, z) => moor(ground, x, z));
    for (const [town, [x, z]] of bays) {
      const lane = open(ground, x, z);
      if (lane) this.lanes.set(town, lane);
    }
    // Ahead of the middle, because the foam starts at the bow.
    const flat = new THREE.PlaneGeometry(5.4, 2.4).rotateX(-Math.PI / 2).translate(-1.4, 0, 0);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { time: { value: 0 } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.wakes = new THREE.InstancedMesh(flat, material, MOST);
    this.wakes.frustumCulled = false;
    this.group.add(this.crowd.group, this.wakes);
  }

  reset() {
    this.fleet.reset();
    this.doomed = this.hits.length = 0;
    this.missing.clear();
  }
  /** So many tons came in, and so many went down on the way. */
  sink(landed: number, lost: number) {
    if (lost > SUNK * (landed + lost)) this.doomed = 1;
  }
  /** `dt` is zero while the war stands still. The ships bob on. */
  update(dt: number, time: number, far: number) {
    const { crowd, wakes, at } = this;
    this.clock += dt;
    wakes.material.uniforms.time.value += dt;
    const scale = 0.24 * magnify(far);
    const { shut } = quirksOf(this.session);
    const has = this.sides();
    let used = 0;
    // Ships roll about their own length, whichever way they point.
    at.rotation.order = "YXZ";
    crowd.clear();
    for (const d of this.session.dumps.values()) {
      if (d.base !== BEACH) continue;
      let lying = this.berths.get(d.id);
      if (!lying) this.berths.set(d.id, (lying = moor(this.ground, d.x, d.z)));
      lying.forEach((b, i) => {
        at.position.set(b.x, Math.sin(time * 1.1 + i * 2) * 0.005, b.z);
        at.rotation.set(Math.sin(time * 0.8 + i) * 0.03, b.turn, 0);
        at.scale.setScalar(scale * (i < 3 ? 1 : 0.85));
        at.updateMatrix();
        const { lander = "lander", cargo = "ship" } = has[d.side];
        crowd.put(i < 3 ? lander : nth(cargo, i), at.matrix, "#ffffff");
      });
    }
    const foam = (x: number, z: number, turn: number, size: number) => {
      if (used >= MOST) return;
      at.position.set(x, 0.012, z);
      at.rotation.set(0, turn, 0);
      at.scale.setScalar(size);
      at.updateMatrix();
      wakes.setMatrixAt(used++, at.matrix);
    };
    this.fleet.update(dt, time, scale, crowd, foam);
    this.carry(time, scale, dt, foam);
    const afloat: { slot: string; hit: Hit }[] = [];
    for (const [town, lane] of this.lanes) {
      const t = this.session.towns[town];
      // Nothing reached Japan by sea any more, and whoever takes a port there has ships.
      const works = shut ? t.side === 0 && t.level > 1 : t.side === 0 ? t.ships > 0.02 : t.level > 1;
      if (!works) continue;
      const n = t.side === 0 ? 1 + Math.min(Math.round(t.ships * 4), 3) : 2;
      const around = 2 * lane.long + 2 * Math.PI * APART;
      for (let i = 0; i < n && used < MOST; i++) {
        const way = (this.clock * SPEED + (town * 0.37 + i / n) * around) % around;
        const [x, z, turn, edge] = spot(lane, way);
        const size = scale * THREE.MathUtils.smoothstep(edge, 0, 1.2);
        const slot = `${town} ${i}`;
        if (size < 0.01 || (this.missing.get(slot) ?? 0) > this.clock) continue;
        at.position.set(x, Math.sin(time * 1.3 + i + town) * 0.006, z);
        at.rotation.set(Math.sin(time * 0.9 + i * 2) * 0.045, turn, Math.sin(time * 1.3 + i + town) * 0.02);
        at.scale.setScalar(size);
        at.updateMatrix();
        const kind = nth(has[t.side ? 1 : 0].cargo ?? "ship", i);
        if (this.doomed && !t.side && edge > 1.2) afloat.push({ slot, hit: { kind, x, z, turn, since: 0 } });
        crowd.put(kind, at.matrix, "#ffffff");
        foam(x, z, turn, size);
        if (kind !== "junk" && dt > 0 && Math.random() < dt * 1.6)
          this.fx.add(
            "smoke",
            x - Math.cos(turn) * 0.2 * size,
            size * 0.8,
            z + Math.sin(turn) * 0.2 * size,
            size,
          );
      }
    }
    if (this.doomed && dt > 0) {
      const one = afloat[Math.floor(Math.random() * afloat.length)];
      if (one) {
        this.hits.push(one.hit);
        this.missing.set(one.slot, this.clock + REPLACED);
      }
      this.doomed = 0;
    }
    this.hits = this.hits.filter((h) => {
      h.since += dt;
      at.position.set(h.x, 0, h.z);
      at.rotation.set(0, h.turn, 0);
      at.scale.setScalar(scale);
      const stays = settle(at, h.since, this.fx, dt);
      if (stays) crowd.put(h.kind, at.matrix, "#ffffff");
      return stays;
    });
    crowd.done();
    wakes.count = used;
    wakes.visible = used > 0;
    wakes.instanceMatrix.needsUpdate = true;
  }

  /** What each side has here today. */
  private sides() {
    const { key, nations } = this.session.theatre;
    return nations.map((n) => forceOf(key, n, today(this.session)));
  }

  /** Troops at sea: a transport, with two landing ships behind it. */
  private carry(
    time: number,
    scale: number,
    dt: number,
    foam: (x: number, z: number, turn: number, size: number) => void,
  ) {
    const { aboard, at, crowd } = this;
    const has = this.sides();
    for (const id of aboard.keys()) if (!this.session.units.get(id)?.train) aboard.delete(id);
    for (const u of this.session.units.values()) {
      if (!u.train || this.ground.height(u.x, u.z) > 0.001) continue;
      let s = aboard.get(u.id);
      if (!s) aboard.set(u.id, (s = { x: u.x, z: u.z, turn: 0 }));
      const [dx, dz] = [u.x - s.x, u.z - s.z];
      if (Math.hypot(dx, dz) > 0.05) {
        // The bow comes round slowly, by the shorter way.
        const off = Math.atan2(-dz, dx) - s.turn;
        s.turn += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(dt * 2, 1);
      }
      const near = Math.min(dt * 2.5, 1);
      s.x += dx * near;
      s.z += dz * near;
      for (const [i, back, side] of [
        [0, 0, 0],
        [1, 0.45, 0.28],
        [2, 0.45, -0.28],
      ]) {
        const [cos, sin] = [Math.cos(s.turn), Math.sin(s.turn)];
        const [x, z] = [s.x - cos * back + sin * side, s.z + sin * back + cos * side];
        // Off a narrow coast the ships behind would lie on land.
        if (i && this.ground.height(x, z) > 0.001) continue;
        at.position.set(x, Math.sin(time * 1.2 + i + u.id) * 0.006, z);
        at.rotation.set(Math.sin(time * 0.9 + i * 2) * 0.04, s.turn, 0);
        at.scale.setScalar(scale);
        at.updateMatrix();
        crowd.put(
          i ? (has[u.side].lander ?? "lander") : (has[u.side].trooper ?? "liberty"),
          at.matrix,
          "#ffffff",
        );
        foam(x, z, s.turn, scale);
      }
    }
  }
}

/** Three landing ships with their bows on the beach, and three freighters further out. */
function moor(ground: Ground, x: number, z: number): Berth[] {
  const sea = (px: number, pz: number) => ground.height(px, pz) <= 0.001;
  // Out to sea is where most of the water is.
  let [dx, dz] = [0, 0];
  for (let a = 0; a < 6.28; a += 0.2)
    for (let r = 0.5; r < 4; r += 0.5)
      if (sea(x + Math.cos(a) * r, z + Math.sin(a) * r)) [dx, dz] = [dx + Math.cos(a), dz + Math.sin(a)];
  const long = Math.hypot(dx, dz);
  if (long < 0.01) return [];
  [dx, dz] = [dx / long, dz / long];
  const made: Berth[] = [];
  for (const [side, off] of [
    [-0.55, 0.28],
    [0, 0.28],
    [0.55, 0.28],
    [-0.9, 1.5],
    [0.2, 1.9],
    [1.1, 1.4],
  ]) {
    const [sx, sz] = [x - dz * side, z + dx * side];
    let r = 0;
    while (r < 4 && !(sea(sx + dx * r, sz + dz * r) && sea(sx + dx * (r + 0.2), sz + dz * (r + 0.2))))
      r += 0.05;
    if (r >= 4) continue;
    const inward = Math.atan2(dz, -dx);
    made.push({ x: sx + dx * (r + off), z: sz + dz * (r + off), turn: off > 1 ? inward + 1.3 : inward });
  }
  return made;
}

/** The shortest straight way from a bay to the north or west edge that stays on the sea. */
function open(ground: Ground, x: number, z: number): Lane | null {
  const ends: [number, number][] = [];
  for (let e = 0; e < ground.width; e += 1) ends.push([e, 0]);
  for (let e = 0; e < ground.depth; e += 1) ends.push([0, e]);
  let best: Lane | null = null;
  for (const [ex, ez] of ends) {
    const long = Math.hypot(ex - x, ez - z);
    if (long < 1 || (best && long > best.long)) continue;
    const [dx, dz] = [(ex - x) / long, (ez - z) / long];
    let wet = true;
    for (let s = 0.6; s < long && wet; s += 0.3)
      for (const w of [-0.6, 0, 0.6])
        wet &&= ground.height(x + dx * s - dz * w, z + dz * s + dx * w) <= 0.001;
    // The turn round at the bay needs a little room.
    if (wet) best = { x: x + dx * 0.6, z: z + dz * 0.6, dx, dz, long: long - 0.6 };
  }
  return best;
}
/** Where a ship is after sailing `way`: in along one side, round, and out along the other. */
function spot({ x, z, dx, dz, long }: Lane, way: number): [x: number, z: number, turn: number, edge: number] {
  const bend = Math.PI * APART;
  // Along the lane from the bay, across it, and the heading as seen from "outwards".
  let [along, across, heading] = [0, 0, 0];
  if (way < long) [along, across, heading] = [long - way, APART, Math.PI];
  else if (way < long + bend) {
    const a = (way - long) / APART;
    [along, across, heading] = [-Math.sin(a) * APART, Math.cos(a) * APART, Math.PI + a];
  } else [along, across] = [way - long - bend, -APART];
  const out = Math.atan2(-dz, dx);
  return [x + dx * along - dz * across, z + dz * along + dx * across, out - heading, long - along];
}
