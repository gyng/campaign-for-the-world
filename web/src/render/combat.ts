// What a fight looks like: shells and tracers in the air, bursts, scorched ground, wrecks and aircraft.
// It only shows what the sim decided. Where a shell lands here changes nothing.
import { isWild } from "../data/wild.ts";
import * as THREE from "three";
import { PAINT, SHOT } from "../data/look.ts";
import { today } from "../data/words.ts";
import type { Battle, Session } from "../sim/session.ts";
import type { Crowd } from "./crowd.ts";
import { airOf } from "./forces.ts";
import type { Fx } from "./fx.ts";
import type { Ground } from "./ground.ts";
import type { ModelName } from "./models.ts";
import { Raid } from "./raid.ts";

export type Spot = { x: number; y: number; z: number };
/** A rocket flies in an arc and a missile straight, and both trail smoke. */
export type Round = "shot" | "bullet" | "shell" | "rocket" | "missile";
type Flight = {
  round: Round;
  from: Spot;
  to: Spot;
  t: number;
  last: number;
  arc: number;
  side: number;
  size: number;
  hit?: () => void;
  /** Seconds to the next puff of its smoke. */
  puff: number;
};
type Wreck = {
  model: ModelName;
  turret?: ModelName;
  hull: THREE.Matrix4;
  top: THREE.Matrix4;
  at: Spot;
  age: number;
  size: number;
  colour: THREE.Color;
};

const MOST = 260;
const SCARS = 140;
/** Seconds that a wreck burns, smokes and stays. */
const [BURNS, SMOKES, STAYS] = [9, 24, 46];
const near = (r: number) => (Math.random() - 0.5) * 2 * r;
/** Seconds between two puffs of smoke behind a rocket. */
const PUFF = 0.04;

/** Burnt patches on the ground, up to so many. */
export function scorches(most: number) {
  const disc = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const fade = Float32Array.from({ length: disc.getAttribute("position").count * 4 }, (_, i) =>
    i % 4 < 3 ? 1 : i === 3 ? 0.5 : 0,
  );
  disc.setAttribute("color", new THREE.BufferAttribute(fade, 4));
  const burnt = new THREE.MeshBasicMaterial({
    color: SHOT.scorch,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
  });
  const mesh = new THREE.InstancedMesh(disc, burnt, most);
  mesh.renderOrder = 4;
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
}

export class Combat {
  readonly group = new THREE.Group();
  /** How big things are drawn. More than 1 when miniatures grow with distance. */
  size = 1;
  private flights: Flight[] = [];
  private wrecks: Wreck[] = [];
  private streaks: THREE.InstancedMesh;
  private scars: THREE.InstancedMesh;
  private scar = 0;
  readonly raid: Raid;
  private wait = 6;
  private at = new THREE.Object3D();
  private tint = new THREE.Color();
  private session: Session;
  private ground: Ground;
  private fx: Fx;

  constructor(session: Session, ground: Ground, fx: Fx) {
    [this.session, this.ground, this.fx] = [session, ground, fx];
    this.raid = new Raid(this, fx, ground);
    const rod = new THREE.BoxGeometry(1, 1, 1);
    this.streaks = new THREE.InstancedMesh(rod, new THREE.MeshBasicMaterial({ toneMapped: false }), MOST);
    this.streaks.setColorAt(0, this.tint);
    this.streaks.count = 0;
    this.streaks.frustumCulled = false;
    this.scars = scorches(SCARS);
    this.group.add(this.streaks, this.scars);
  }
  reset() {
    this.flights.length = this.wrecks.length = 0;
    this.scars.count = this.scar = 0;
    this.raid.end();
  }

  /** Sends a round off. `hit` runs when it lands. */
  shoot(round: Round, side: number, from: Spot, to: Spot, hit?: () => void) {
    if (this.flights.length >= MOST) return;
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    const { size } = this;
    const [last, arc] =
      round === "shell"
        ? [0.9 + (far / size) * 0.35, 0.25 * size + far * 0.42]
        : round === "rocket"
          ? [0.8 + (far / size) * 0.28, 0.2 * size + far * 0.36]
          : round === "missile"
            ? [0.15 + far / 2.6 / size, 0]
            : [far / (round === "shot" ? 6 : 7) / size + 0.02, 0];
    this.flights.push({ round, from, to, t: 0, last, arc, side, size, hit, puff: 0 });
  }
  /** Flash and smoke at a muzzle. `turn` is where it points. */
  muzzle(p: Spot, turn: number, power: number) {
    const { fx } = this;
    const k = this.size * power;
    const [c, s] = [Math.cos(turn), -Math.sin(turn)];
    fx.add("flash", p.x + c * 0.03 * k, p.y, p.z + s * 0.03 * k, k);
    if (power < 0.5) return;
    fx.add("flash", p.x + c * 0.09 * k, p.y, p.z + s * 0.09 * k, k * 0.6);
    for (let i = 0; i < 4; i++) {
      const v = (0.25 + i * 0.16) * k;
      fx.add("gun", p.x + c * 0.05, p.y, p.z + s * 0.05, k, [c * v, s * v]);
    }
    // The blast lifts the sand in front of the gun.
    const y = this.ground.height(p.x, p.z) + 0.02;
    for (let i = 0; i < 2; i++) fx.add("trail", p.x + near(0.06 * k), y, p.z + near(0.06 * k), 1.3 * k);
  }
  /** A shell in the sand: a dark core of earth, a ring of dust, and haze that hangs. */
  burst(x: number, z: number, power: number) {
    const { fx } = this;
    const y = this.ground.height(x, z);
    const k = this.size * power;
    if (y < 0.013) {
      // In the sea it only throws up water.
      for (let i = 0; i < 7; i++)
        fx.add("splash", x + near(0.04 * k), 0.02, z + near(0.04 * k), k * (0.7 + Math.random() * 0.6));
      return;
    }
    fx.add("flash", x, y + 0.04 * k, z, k * 1.3);
    for (let i = 0; i < 7 * Math.min(power, 1.6); i++)
      fx.add("earth", x + near(0.03 * k), y + 0.02, z + near(0.03 * k), k * (0.7 + Math.random() * 0.6));
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * 7;
      const v = (0.15 + Math.random() * 0.3) * k;
      fx.add("sand", x, y + 0.03, z, k, [Math.cos(a) * v, Math.sin(a) * v]);
    }
    if (power > 0.7) {
      fx.thump(x, z, power);
      fx.add("smoke", x, y + 0.1 * k, z, k * 0.8);
      fx.add("haze", x, y + 0.1, z, k);
      this.mark(x, z, 0.075 * k);
    }
  }
  /** Scorched ground. The oldest mark goes when there are too many. */
  private mark(x: number, z: number, r: number) {
    const { ground, at, scars } = this;
    const y = ground.height(x, z);
    if (y < 0.013) return;
    const up = new THREE.Vector3(
      ground.height(x - 0.08, z) - ground.height(x + 0.08, z),
      0.16,
      ground.height(x, z - 0.08) - ground.height(x, z + 0.08),
    ).normalize();
    at.position.set(x, y + 0.008, z);
    at.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    at.scale.set(r * (0.8 + Math.random() * 0.5), 1, r * (0.8 + Math.random() * 0.5));
    at.updateMatrix();
    scars.setMatrixAt(this.scar, at.matrix);
    scars.instanceMatrix.needsUpdate = true;
    this.scar = (this.scar + 1) % SCARS;
    scars.count = Math.max(scars.count, this.scar);
  }
  /** Sparks and a little smoke on armour. */
  strike(p: Spot) {
    const k = this.size;
    this.fx.add("flash", p.x, p.y, p.z, k * 0.7);
    for (let i = 0; i < 5; i++) this.fx.add("spark", p.x, p.y, p.z, k, [near(0.5), near(0.5)]);
    this.fx.add("smoke", p.x, p.y, p.z, k * 0.4);
  }
  /** Leaves a burning wreck where a vehicle stood. */
  lose(model: ModelName, hull: THREE.Matrix4, colour: THREE.Color, turret?: ModelName, top?: THREE.Matrix4) {
    const p = new THREE.Vector3().setFromMatrixPosition(hull);
    // The turret has slipped off its ring.
    const slip = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(near(0.12), near(0.6), 0.1 + near(0.1)),
    );
    const at = { x: p.x, y: p.y, z: p.z };
    this.wrecks.push({
      model,
      turret,
      hull: hull.clone(),
      top: (top ?? hull).clone().multiply(slip),
      at,
      age: 0,
      size: this.size,
      colour: colour.clone(),
    });
    if (this.wrecks.length > 40) this.wrecks.shift();
    this.burst(at.x, at.z, 0.9);
    this.fx.thump(at.x, at.z, 2.4);
    for (let i = 0; i < 14; i++)
      this.fx.add("spark", at.x, at.y + 0.1, at.z, this.size * 1.5, [near(1.1), near(1.1)]);
    for (let i = 0; i < 10; i++)
      this.fx.add("fire", at.x + near(0.05), at.y + 0.08, at.z + near(0.05), this.size * 1.6);
    this.mark(at.x, at.z, 0.17 * this.size);
  }

  private fly(dt: number, far: number) {
    const { streaks, at, tint } = this;
    const thin = Math.max(0.0085, far * 0.00075);
    let n = 0;
    for (const f of this.flights) {
      f.t += dt / f.last;
      const t = Math.min(f.t, 1);
      const [dx, dz] = [f.to.x - f.from.x, f.to.z - f.from.z];
      const [x, z] = [f.from.x + dx * t, f.from.z + dz * t];
      const y = f.from.y + (f.to.y - f.from.y) * t + f.arc * 4 * t * (1 - t);
      if (f.t >= 1) {
        f.hit?.();
        continue;
      }
      const smokes = f.round === "rocket" || f.round === "missile";
      if (smokes && dt > 0 && (f.puff -= dt) <= 0) {
        f.puff = PUFF;
        this.fx.add("steam", x, y, z, f.size * 1.5);
        // The motor of a rocket burns out soon after the start.
        if (f.round === "missile" || t < 0.35) this.fx.add("flash", x, y, z, f.size * 0.4);
      }
      const long =
        f.round === "shell" || smokes ? 0.06 * f.size : f.round === "shot" ? 0.2 * f.size : 0.1 * f.size;
      at.position.set(x, y, z);
      at.up.set(0, 1, 0);
      at.lookAt(x + dx, y + f.to.y - f.from.y + f.arc * 4 * (1 - 2 * t), z + dz);
      const w =
        thin *
        (f.round === "shot" ? 1.5 : f.round === "shell" || smokes ? 2 : 0.9) *
        Math.max(f.size * 0.7, 1);
      at.scale.set(w, w, long);
      at.updateMatrix();
      streaks.setMatrixAt(n, at.matrix);
      const colour =
        f.round === "shell" || smokes ? SHOT.shell : f.round === "shot" ? SHOT.tracer[f.side] : SHOT.bullet;
      streaks.setColorAt(n++, tint.set(colour));
    }
    this.flights = this.flights.filter((f) => f.t < 1);
    streaks.count = n;
    streaks.visible = n > 0;
    streaks.instanceMatrix.needsUpdate = true;
    if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
  }

  private burn(dt: number, crowd: Crowd, sees: (x: number, z: number) => boolean) {
    const [sink, fit] = [new THREE.Matrix4(), new THREE.Matrix4()];
    // At full speed many burn at once. Together they make no more smoke than this many.
    const share = Math.min(1, 14 / Math.max(this.wrecks.length, 1));
    for (const w of this.wrecks) {
      w.age += dt;
      if (!sees(w.at.x, w.at.z)) continue;
      const { x, y, z } = w.at;
      const chance = (rate: number) => dt > 0 && Math.random() < dt * rate * share;
      if (w.age < BURNS && chance(16))
        this.fx.add("fire", x + near(0.045), y + 0.08 * w.size, z + near(0.045), w.size);
      if (w.age < SMOKES && chance(9 * (1.2 - w.age / SMOKES)))
        this.fx.add("soot", x + near(0.03), y + 0.12 * w.size, z + near(0.03), w.size);
      // Drifted over with sand at the end.
      const down = Math.max(w.age - (STAYS - 5), 0) * 0.03 * w.size;
      // The size of the day it was hit no longer fits when the camera has moved.
      const s = this.size / w.size;
      sink.makeTranslation(x, y - down, z);
      sink.multiply(fit.makeScale(s, s, s)).multiply(fit.makeTranslation(-x, -y, -z));
      const soot = -Math.min(0.55 + w.age * 0.15, 1);
      crowd.put(w.model, sink.clone().multiply(w.hull), w.colour, soot);
      if (w.turret) crowd.put(w.turret, sink.clone().multiply(w.top), w.colour, soot);
    }
    this.wrecks = this.wrecks.filter((w) => w.age < STAYS);
  }

  /** Smoke over a battle that is seen from too far away for miniatures. */
  private distant(b: Battle, dt: number, far: number) {
    const w = Math.max(far / 24, 1);
    if (Math.random() < dt * 3.5) {
      this.puff(b.x + near(0.25 * w + 0.2), b.z + near(0.2 * w + 0.15), w, Math.random() < 0.5);
    }
  }
  /** A blow as it looks from far above, `w` times as big as life. It leaves no mark that would be too big from close by. */
  puff(x: number, z: number, w: number, smokes = true) {
    const y = this.ground.height(x, z);
    const { fx } = this;
    if (y < 0.013) {
      for (let i = 0; i < 4; i++) fx.add("splash", x + near(0.05 * w), 0.02, z + near(0.05 * w), w);
      return;
    }
    fx.add("flash", x, y + 0.08, z, w * 1.2);
    fx.add("sand", x, y + 0.05, z, w * 1.4);
    fx.add("earth", x, y + 0.05, z, w * 1.2);
    if (smokes) fx.add("smoke", x, y + 0.1, z, w);
  }

  /** Now and then an aircraft comes over a battle, unless the weather keeps it down. */
  private sorties(dt: number, far: number, view: Spot, sees: (x: number, z: number) => boolean) {
    if (isWild(this.session) || this.raid.busy || this.session.hud.sky > 1 || far > 50) return;
    if ((this.wait -= dt) > 0) return;
    const reach = far * 0.45 + 2;
    const b = this.session.battles.find(
      (b) => sees(b.x, b.z) && Math.hypot(b.x - view.x, b.z - view.z) < reach,
    );
    if (!b) return;
    this.wait = 16 + Math.random() * 22;
    const { theatre } = this.session;
    // The aircraft of North Vietnam stayed over the North.
    const side = Math.random() < 0.55 && theatre.look !== "monsoon" ? 0 : 1;
    // Towards the enemy's side of the fight.
    const foe = [...this.session.units.values()].filter(
      (u) => u.side !== side && u.seen && Math.hypot(u.x - b.x, u.z - b.z) < 1.4,
    );
    const at = foe[Math.floor(Math.random() * foe.length)] ?? b;
    const nation = theatre.nations[side];
    const { bomber } = airOf(nation, theatre, today(this.session));
    this.raid.begin(side, at.x + near(0.2), at.z + near(0.2), PAINT[nation], bomber);
  }

  /** Dust that hangs over a fight, and rounds from guns further off. */
  private pall(b: Battle, dt: number) {
    const { size } = this;
    const wide = Math.min(size, 2);
    const spot = (): [number, number] => [b.x + near(0.75 * wide), b.z + near(0.55 * wide)];
    if (Math.random() < dt * 1.3) {
      const [x, z] = spot();
      this.fx.add("haze", x, this.ground.height(x, z) + 0.08, z, size);
    }
    if (Math.random() < dt * 0.55) this.burst(...spot(), 1.3);
  }

  /** `show` is how much of the miniatures is there, 0 to 1. */
  update(
    dt: number,
    far: number,
    show: number,
    crowd: Crowd,
    view: Spot,
    sees: (x: number, z: number) => boolean,
  ) {
    for (const b of this.session.battles) {
      if (!sees(b.x, b.z)) continue;
      if (show < 0.5) this.distant(b, dt, far);
      else this.pall(b, dt);
    }
    this.sorties(dt, far, view, sees);
    this.raid.update(dt, crowd);
    this.fly(dt, far);
    if (show > 0) this.burn(dt, crowd, sees);
    this.scars.visible = show > 0 && this.scars.count > 0;
  }
}
