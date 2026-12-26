// The units' own wireless net: who sends what, and when. Every message is true of the unit that sends it.
import { fits, type Line, voicesOf } from "../data/barks.ts";
import { BESIDE as SECOND } from "../data/officers.ts";
import { type Report, TRAFFIC } from "../data/traffic.ts";
import type { Battle, GameEvent, Session, Unit } from "../sim/session.ts";
import type { Barks, Spoken } from "./barks.ts";
import { placeOf } from "./place.ts";
import type { Air } from "./radio.ts";
import { ARMOUR, type Sound } from "./sound.ts";

/** What goes first when several want to send. */
const WEIGHT: Record<Report, number> = {
  town: 9,
  surrounded: 8,
  desperate: 7,
  breaks: 7,
  falling: 6,
  raid: 5,
  column: 5,
  noAmmo: 5,
  noFuel: 5,
  losses: 4,
  contact: 6,
  held: 6,
  again: 6,
  tanks: 7,
  heavy: 3,
  relieved: 3,
  arrived: 3,
  moving: 1,
  status: 0,
};
/** From this weight on, news breaks into a calm silence. */
const PRESSING = 3;
/** Seconds between two messages: while there is fighting, and while there is none. */
const COMBAT = [7, 14];
const CALM = [35, 70];
/** Seconds after a unit has answered the player before anybody sends. */
const AFTER_BARK = 2.5;
/** Seconds a message may wait for its turn. */
const FRESH = 25;
/** Seconds before a unit sends again, before it repeats a report, and before a line is heard again. */
const [UNIT_REST, REPORT_REST, LINE_REST] = [25, 120, 420];
/** Of its strength, what a unit loses before it reports its losses. */
const TOLL = 0.12;
/** Two hexes that touch are closer than this. */
const BESIDE = 1.3;
const LOUD = 0.75;
const FIGHTS = ["attacking", "defending"];
/** What is said when a fight begins. */
const MEETS: Report[] = ["contact", "held", "again", "tanks"];
const EVENTS: Record<string, Report> = {
  noFuel: "noFuel",
  noAmmo: "noAmmo",
  retreat: "falling",
  arrived: "arrived",
};
const between = ([a, b]: number[]) => a + Math.random() * (b - a);
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

type Wait = { unit: number; what: Report; until: number };
/** What the net remembers of a unit. */
type Known = { state: string; strength: number; pressed: boolean };

export class Traffic {
  /** The player's setting, 0 to 1. The game's own volume comes on top. */
  volume = 1;
  /** Called with every message as it is sent, for a subtitle. */
  onLine: (line: Spoken) => void = () => {};
  private readonly session: Session;
  private readonly sound: Sound;
  private readonly barks: Barks;
  private stop: (() => void) | null = null;
  /** What is on the air. */
  private report: Report = "status";
  private quiet = true;
  private waiting: Wait[] = [];
  private known = new Map<number, Known>();
  private sent = new Map<string, number>();
  private tick = 0;
  /** Seconds on the clock of a game that runs, seconds since anybody was heard, and the silence due now. */
  private now = 0;
  private silence = 0;
  private due = 12;

  constructor(session: Session, sound: Sound, barks: Barks) {
    this.session = session;
    this.sound = sound;
    this.barks = barks;
    barks.held = () => this.stop !== null || this.waiting.some((w) => MEETS.includes(w.what));
  }

  private voice(u: Unit) {
    const voices = voicesOf(this.session.catalog.units[u.row]);
    return voices[(u.row + u.group) % voices.length];
  }
  private state(u: Unit) {
    return this.session.catalog.states[u.state];
  }
  private since(key: string) {
    return this.now - (this.sent.get(key) ?? -9999);
  }
  /** Puts a message in the queue. False when this unit has nothing to say about it now. */
  private ask(u: Unit | undefined, what: Report) {
    if (!u || u.side !== this.session.side || this.quiet || this.volume === 0) return false;
    if (!TRAFFIC[this.voice(u)]) return false;
    // Whoever has just met the enemy says so, even in the middle of something else.
    if (!MEETS.includes(what) && this.since(`${u.id}`) < UNIT_REST) return false;
    if (this.since(`${u.id}-${what}`) < REPORT_REST || !this.line(u, what)) return false;
    if (!this.waiting.some((w) => w.unit === u.id && w.what === what))
      this.waiting.push({ unit: u.id, what, until: this.now + FRESH });
    return true;
  }
  /** One of the unit's lines that has not been heard for a while. */
  private line(u: Unit, what: Report): [file: string, line: Line] | null {
    const voice = this.voice(u);
    const place = placeOf(this.session);
    const list = [voice, SECOND[voice]]
      .flatMap((who) =>
        (TRAFFIC[who]?.[what] ?? []).map((line, i): [string, Line] => [`${who}-${what}-${i + 1}`, line]),
      )
      .filter(([file, line]) => fits(line, place) && this.since(file) > LINE_REST);
    return list[(Math.random() * list.length) | 0] ?? null;
  }
  private nearest(at: { x: number; z: number }, within: number) {
    const { mine } = this.session;
    const best = mine.sort((a, b) => apart(a, at) - apart(b, at))[0];
    return best && apart(best, at) < within ? best : undefined;
  }

  /** Something happened on the map. True when a unit will report it, so that nobody else needs to. */
  happen(e: GameEvent): boolean {
    const { session } = this;
    const unit = session.units.get(e.a);
    if (e.type === "town") return e.b === session.side && this.ask(this.nearest(e, 3), "town");
    if (e.type === "columnLost") return e.b === session.side && this.ask(this.nearest(e, 10), "column");
    if (e.type === "portHit") return e.b === session.side && this.ask(this.nearest(e, 2.5), "raid");
    if (e.type === "retreat" && unit && unit.side !== session.side) {
      const winner = this.nearest(e, BESIDE * 1.6);
      return !!winner && FIGHTS.includes(this.state(winner)) && this.ask(winner, "breaks");
    }
    const what = EVENTS[e.type];
    return what ? this.ask(unit, what) : false;
  }

  /** Every frame. `air` tells how a place on the map comes in. */
  update(air: (x: number, z: number) => Air, muted: boolean, menu: boolean, dt: number) {
    const { session } = this;
    this.quiet = muted || menu || session.watching || session.paused || session.over || this.volume === 0;
    if (session.hud.tick < this.tick || menu) this.forget();
    const news = session.hud.tick !== this.tick;
    this.tick = session.hud.tick;
    // Small talk stops when the alarm goes.
    const idle = WEIGHT[this.report] < PRESSING && this.sound.alarming;
    if (this.quiet || this.barks.talking || idle) this.stop?.();
    if (this.quiet) return;
    this.now += dt;
    if (news) this.watch();
    if (this.barks.talking) this.hush(AFTER_BARK);
    if (this.stop || this.barks.talking || this.sound.silent || this.sound.alarming) return;
    this.silence += dt;
    this.waiting = this.waiting.filter((w) => w.until > this.now && this.holds(w));
    const next = this.waiting.sort((a, b) => WEIGHT[b.what] - WEIGHT[a.what])[0];
    const pressing = next && WEIGHT[next.what] >= PRESSING;
    if (this.silence < (pressing ? Math.min(this.due, between(COMBAT)) : this.due)) return;
    if (next) {
      const unit = session.units.get(next.unit);
      if (unit && this.send(unit, next.what, air(unit.x, unit.z))) return;
    }
    // Nothing happens, so somebody says so.
    const calm = session.mine.filter((u) => this.state(u) === "resting");
    if (!session.battles.length) this.ask(calm[(Math.random() * calm.length) | 0], "status");
  }
  private forget() {
    this.known.clear();
    this.sent.clear();
    this.waiting = [];
    this.hush(12);
  }
  private hush(seconds: number) {
    this.silence = 0;
    this.due = seconds;
  }

  private send(u: Unit, what: Report, air: Air) {
    this.waiting = this.waiting.filter((w) => w.unit !== u.id);
    const found = this.line(u, what);
    if (!found) return false;
    const [file, [text, english]] = found;
    for (const key of [`${u.id}`, `${u.id}-${what}`, file]) this.sent.set(key, this.now);
    this.report = what;
    this.stop = this.sound.speak(
      `traffic/${file}.webm`,
      LOUD * this.volume,
      () => {
        this.stop = null;
        this.hush(between(this.session.battles.length ? COMBAT : CALM));
      },
      air,
    );
    this.onLine({ unit: u.id, situation: what, text, english });
    return true;
  }

  /** The fight a unit is in, and what each side has lost in it. */
  private fight(u: Unit) {
    const attacks = this.state(u) === "attacking";
    const b = this.session.battles.find((f) => f.hex === (attacks ? u.goal : u.hex));
    if (!b) return null;
    const [ours, theirs] = attacks ? [b.hurtAttacker, b.hurtDefender] : [b.hurtDefender, b.hurtAttacker];
    return { b, attacks, ours, theirs };
  }
  /** Enemy aircraft take part in a fight. The sim counts them for the attacker. */
  private bombed = ({ b, attacks }: { b: Battle; attacks: boolean }) => (attacks ? b.air < 0 : b.air > 0);
  /** Enemies all around, with no gap of half a circle. */
  private surrounded(u: Unit) {
    const angles = [...this.session.units.values()]
      .filter((f) => f.side !== u.side && f.seen && apart(f, u) < BESIDE)
      .map((f) => Math.atan2(f.z - u.z, f.x - u.x))
      .sort((a, b) => a - b);
    const gaps = angles.map((a, i) => (angles[i + 1] ?? angles[0] + 2 * Math.PI) - a);
    return angles.length > 2 && Math.max(...gaps) < Math.PI;
  }
  /** Enemy tanks beside the unit, where it can see them. */
  private tanks(u: Unit) {
    const { units } = this.session;
    return [...units.values()].some(
      (f) => f.side !== u.side && f.seen && f.arm === ARMOUR && apart(f, u) < BESIDE,
    );
  }
  /** What a unit says when a fight begins: the most particular thing that is true, if it has words for it. */
  private meets(u: Unit, before: boolean) {
    const defends = this.state(u) === "defending";
    if (defends && this.tanks(u) && this.ask(u, "tanks")) return true;
    if (defends && before && this.ask(u, "again")) return true;
    if (defends && Math.random() < 0.35 && this.ask(u, "held")) return true;
    return this.ask(u, "contact");
  }
  /** Whether a message that had to wait is still true. */
  private holds({ unit, what }: Wait) {
    const u = this.session.units.get(unit);
    if (!u) return false;
    const [state, fights] = [this.state(u), FIGHTS.includes(this.state(u))];
    if (what === "surrounded") return this.surrounded(u);
    if (what === "contact" || what === "heavy" || what === "desperate") return fights;
    if (what === "held" || what === "again") return state === "defending";
    if (what === "tanks") return state === "defending" && this.tanks(u);
    if (what === "moving") return state === "moving";
    if (what === "status") return state === "resting" && !this.session.battles.length;
    if (what === "relieved") return !fights;
    if (what === "noFuel") return u.fuel < 0.2;
    if (what === "noAmmo") return u.ammo < 0.2;
    return true;
  }

  /** Looks for what has changed with each unit since the last tick. */
  private watch() {
    const { session } = this;
    for (const u of session.units.values()) {
      if (u.side !== session.side) continue;
      const state = this.state(u);
      const k = this.known.get(u.id);
      if (!k) {
        this.known.set(u.id, { state, strength: u.strength, pressed: false });
        continue;
      }
      const [was, fights] = [k.state, FIGHTS.includes(state)];
      k.state = state;
      k.strength = Math.max(k.strength, u.strength);
      if (fights && !FIGHTS.includes(was)) {
        // The alarm has just rung, and this says why.
        if (this.meets(u, k.pressed) && this.sound.alarming) this.due = 0;
      } else if (state === "moving" && was !== state) this.ask(u, "moving");
      else if (k.pressed && state === "resting" && was === "defending" && this.ask(u, "relieved"))
        k.pressed = false;
      if (k.strength - u.strength > TOLL && this.ask(u, "losses")) k.strength = u.strength;
      const f = fights && this.fight(u);
      if (!f || f.b.rounds < 2) continue;
      const weak = u.strength < 0.4 || u.cohesion < session.catalog.brokenAt * 0.65;
      k.pressed ||= !f.attacks;
      if (this.surrounded(u)) this.ask(u, "surrounded");
      else if (weak && f.ours >= f.theirs) this.ask(u, "desperate");
      else if (f.ours > f.theirs || (!f.attacks && f.b.edge > 0)) this.ask(u, "heavy");
      if (this.bombed(f)) this.ask(u, "raid");
    }
  }
}
