// What the war says has happened, for whoever looks at the place: bombs on ports, airfields and units, lorries on fire, and
// roads and houses that blow up. It shows the news and changes nothing. What moves on its own is elsewhere: fights in
// combat.ts, aircraft in flights.ts, ships in fleet.ts and convoys.ts.
import { type Wreck, Wreckage } from "../audio/wreckage.ts";
import { PAINT } from "../data/look.ts";
import { today } from "../data/words.ts";
import type { GameEvent, Session } from "../sim/session.ts";
import type { Army } from "./army.ts";
import type { Convoys } from "./convoys.ts";
import type { Flights } from "./flights.ts";
import { airOf } from "./forces.ts";
import type { Fx } from "./fx.ts";
import type { Ground } from "./ground.ts";
import type { Helis } from "./helis.ts";

type Spot = { x: number; z: number };
/** A fire on the ground. `wreck` is a vehicle that combat.ts burns by itself when it is drawn. */
type Fire = Spot & { size: number; age: number; last: number; wreck: boolean };

/** The most fires at once, and how many in view burn at full strength. */
const [FIRES, FULL] = [24, 6];
/** Aircraft come over only when the camera is nearer than this. From further off there are only the bombs. */
const OVER = 50;
/** Seconds in which one place is not bombed again. The sim tells of a field several times in one raid. */
const AGAIN = 9;
/** Ticks in one frame that are a jump and not a fast war. */
const JUMP = 600;
/** Bombs at the most waiting to go off. At full speed there is more news than anybody can look at. */
const WAITING = 90;
const near = (r: number) => (Math.random() - 0.5) * 2 * r;

/** By event: what happens at the place. The test in tools/tests/effects.test.mjs has a reason for each that is not here. */
export const BLOWS: Record<string, (a: Aftermath, e: GameEvent) => void> = {
  mines: (a, e) => {
    a.salvo(e, [0, 0.35, 0.9], 0.25, 1.5);
    a.burn(e, 0.5, 6);
  },
  raid: (a, e) => e.b === 1 && a.explode(e),
  dumpBlown: (a, e) => a.explode(e),
  columnLost: (a, e) => {
    for (const at of a.army.strand(e)) a.burn(at, 0.7, 24, true);
  },
  portHit: (a, e) => {
    // On the quays and in the water before them. A bay can lie some way off, and the bombs are for the town.
    const [x, z] = a.convoys.bays.get(e.a) ?? [e.x, e.z];
    const share = Math.min(0.5, 0.6 / (Math.hypot(x - e.x, z - e.z) || 1));
    const quay = { x: e.x + (x - e.x) * share, z: e.z + (z - e.z) * share };
    a.bomb(1 - e.b, quay, () => {
      a.salvo(quay, [0, 0.15, 0.3, 0.5, 0.65, 0.9], 0.45, 1.6);
      a.burn({ x: (e.x + quay.x) / 2, z: (e.z + quay.z) / 2 }, 1.2, 26);
    });
  },
  fieldHit: (a, e) => {
    const [x, z] = a.flights.apron(e.a) ?? [e.x, e.z];
    a.bomb(1 - e.b, { x, z }, () => {
      a.salvo({ x, z }, [0, 0.2, 0.4, 0.6], 0.3, 1.4);
      a.leave(e.a, e.b, 1);
    });
  },
  fieldLost: (a, e) => {
    const row = a.session.airfields.findIndex((f) => f.hex === e.hex);
    a.leave(row, e.b, Math.min(Math.ceil(e.a / 20), 3));
  },
  bombed: (a, e) => {
    const at = a.army.middle(e.a) ?? e;
    const side = a.session.units.get(e.a)?.side;
    if (side !== undefined)
      a.bomb(1 - side, { x: at.x, z: at.z }, () => {
        a.salvo(at, [0, 0.2, 0.45], 0.35, 1.5);
        a.burn({ x: at.x + 0.2, z: at.z + 0.1 }, 0.6, 8);
      });
  },
  cut: (a, e) => a.demolish(e),
  shipsLost: (a, e) => e.b === 0 && a.convoys.fleet.sink(e.a),
  ships: (a, e) => a.convoys.sink(e.a, e.b),
  helisLost: (a, e) => a.helis.lose(e.b),
};

export class Aftermath {
  private due: { wait: number; run: () => void }[] = [];
  private fires: Fire[] = [];
  /** Until when each place has had enough bombs. */
  private struck = new Map<string, number>();
  private clock = 0;
  private wreckage = new Wreckage();
  private tick = -1;
  private view: Spot = { x: 0, z: 0 };
  private far = 30;
  readonly session: Session;
  readonly army: Army;
  readonly flights: Flights;
  readonly convoys: Convoys;
  readonly helis: Helis;
  private ground: Ground;
  private fx: Fx;

  constructor(
    session: Session,
    ground: Ground,
    fx: Fx,
    army: Army,
    flights: Flights,
    convoys: Convoys,
    helis: Helis,
  ) {
    [this.session, this.ground, this.fx, this.army] = [session, ground, fx, army];
    [this.flights, this.convoys, this.helis] = [flights, convoys, helis];
    flights.crashed = helis.crashed = (x, z) => this.burn({ x, z }, 0.7, 14);
  }
  /** Another war begins, and nothing of the last one blows up in it. */
  reset() {
    this.due.length = this.fires.length = 0;
    this.struck.clear();
    this.tick = -1;
  }
  show(e: GameEvent) {
    BLOWS[e.type]?.(this, e);
  }

  /** Does something after so many seconds of the war, which stand still in a pause. */
  later(wait: number, run: () => void) {
    if (this.due.length < WAITING) this.due.push({ wait, run });
  }
  private sees(p: Spot) {
    return Math.hypot(p.x - this.view.x, p.z - this.view.z) < this.far * 1.1 + 2;
  }
  /** One blow, which can also be seen from far above. */
  private blast(p: Spot, power: number) {
    if (!this.sees(p)) return;
    const { combat, close } = this.army;
    if (close) {
      combat.burst(p.x, p.z, power);
      // Sand on sand is hardly seen, so what the war tells of has dark smoke as well.
      const y = this.ground.height(p.x, p.z);
      if (y > 0.013) for (let i = 0; i < 3; i++) this.fx.add("soot", p.x, y + 0.08, p.z, power * 0.75);
    } else combat.puff(p.x, p.z, Math.max(this.far / 24, 1) * power * 0.7);
  }
  /** Blows at these times, spread round a place. */
  salvo({ x, z }: Spot, times: number[], spread: number, power: number) {
    for (const t of times)
      this.later(t, () => this.blast({ x: x + near(spread), z: z + near(spread) }, power));
  }
  /** A dump goes up, and burns for a while. */
  explode(e: Spot) {
    this.salvo(e, [0, 0.22, 0.44, 0.66, 0.88, 1.1], 0.22, 2);
    this.burn(e, 1.3, 22);
  }
  /** Charges under a road, a railway or a bridge. */
  demolish(e: Spot) {
    this.salvo(e, [0, 0.12, 0.3], 0.12, 1.9);
    this.burn(e, 0.6, 9);
  }
  /** Aircraft of a side come for a place, and `hit` is what their bombs do. */
  bomb(side: number, at: Spot, hit: () => void) {
    const key = `${Math.round(at.x)} ${Math.round(at.z)}`;
    if ((this.struck.get(key) ?? 0) > this.clock) return;
    this.struck.set(key, this.clock + AGAIN);
    const { session } = this;
    const { raid } = this.army.combat;
    if (raid.busy || this.far > OVER || !this.sees(at)) return hit();
    const { theatre } = session;
    const nation = theatre.nations[side];
    const { bomber } = airOf(nation, theatre, today(session));
    raid.begin(side, at.x, at.z, PAINT[nation], bomber, hit);
  }
  /** Aircraft of a side that burn beside an airfield. */
  leave(row: number, side: number, many: number) {
    const { theatre } = this.session;
    if (!theatre.nations[side]) return;
    const nation = theatre.nations[side];
    const { fighter, bomber } = airOf(nation, theatre, today(this.session));
    for (let i = 0; i < many; i++) {
      // A third row, behind those that can still fly.
      const at = this.flights.parked(row, 6 + i);
      if (!at) return;
      const [x, z] = [at.elements[12], at.elements[14]];
      this.later(i * 0.5, () => {
        this.army.wreckAt(i % 2 ? fighter : bomber, at, PAINT[nation]);
        this.burn({ x, z }, 0.9, 26, true);
      });
    }
  }
  /** Sets a place on fire for so many seconds. At sea nothing burns on. */
  burn({ x, z }: Spot, size: number, last: number, wreck = false) {
    if (this.ground.height(x, z) < 0.013) return;
    if (this.fires.length >= FIRES) this.fires.shift();
    this.fires.push({ x, z, size, last, wreck, age: 0 });
  }

  /** Houses that came down, and what engineers have blown up. No event tells of them. */
  private find(dt: number) {
    const { session, wreckage, view } = this;
    const { tick } = session.hud;
    const fresh = this.tick < 0 || tick < this.tick || tick - this.tick > JUMP;
    this.tick = tick;
    const w: Wreck | null = wreckage.look(
      session,
      fresh,
      dt,
      (x, z) => 1 / (1 + Math.hypot(x - view.x, z - view.z)),
    );
    if (!w) return;
    if (w.what === "blown") return this.demolish(w);
    if (!this.sees(w)) return;
    const big = this.army.close ? 1 : Math.max(this.far / 24, 1);
    for (let k = w.what === "collapse" ? 3 : 1; k > 0; k--) {
      const [x, z] = [w.x + near(0.3), w.z + near(0.3)];
      const y = this.ground.height(x, z);
      this.later(k * 0.25 - 0.25, () => {
        for (let i = 0; i < 5; i++)
          this.fx.add("dust", x + near(0.08), y + 0.06, z + near(0.08), big, [near(0.25), near(0.25)]);
        for (let i = 0; i < 2; i++) this.fx.add("haze", x, y + 0.12, z, big * 1.2);
        this.fx.add("smoke", x, y + 0.1, z, big);
      });
    }
  }

  /** `dt` is zero while the war stands still. */
  update(dt: number, far: number, view: Spot) {
    this.far = far;
    this.view = { x: view.x, z: view.z };
    this.find(dt);
    if (dt <= 0) return;
    this.clock += dt;
    if (this.due.length) {
      const now = this.due.filter((d) => (d.wait -= dt) <= 0);
      this.due = this.due.filter((d) => d.wait > 0);
      for (const d of now) d.run();
    }
    this.smoulder(dt);
  }
  private smoulder(dt: number) {
    const { army, fires, fx, far } = this;
    const lit = fires.filter((f) => this.sees(f) && !(f.wreck && army.close));
    const share = Math.min(1, FULL / Math.max(lit.length, 1));
    const big = army.close ? army.scale : Math.max(far / 24, 1);
    for (const f of lit) {
      const y = this.ground.height(f.x, f.z);
      const size = f.size * big;
      const t = f.age / f.last;
      const chance = (rate: number) => Math.random() < dt * rate * share;
      if (t < 0.6 && chance(10))
        fx.add("fire", f.x + near(0.06 * size), y + 0.05 * size, f.z + near(0.06 * size), size);
      if (chance(8 * (1.1 - t)))
        fx.add("soot", f.x + near(0.04 * size), y + 0.12 * size, f.z + near(0.04 * size), size);
    }
    for (const f of fires) f.age += dt;
    this.fires = fires.filter((f) => f.age < f.last);
  }
}
