// Plays the recordings: single sounds, and loops whose level follows what the camera is looking at.
import { forceOf, nth, unitHas } from "../data/forces.ts";
import { BEASTS, DRIVES, ENGINES, GUNS } from "../data/heard.ts";
import { FORCES, TANKS_IN } from "../data/made/forces.ts";
import {
  ALARM,
  ALOFT,
  at,
  BANG,
  BEDS,
  BELL,
  type Bed,
  BURST,
  type Cue,
  DESK,
  FAR,
  FIGHT,
  LAND,
  LOOP_PAD,
  MAP,
  NAVAL,
  type Noise,
  RUINS,
  SHIPS,
  SMALL,
  THUNDER,
} from "../data/sound.ts";
import { today } from "../data/words.ts";
import type { Camera } from "../render/camera.ts";
import type { GameEvent, Session, Unit } from "../sim/session.ts";
import type { SoundName } from "../ui/desk.ts";
import { cutoff, depthOf, Distance } from "./distance.ts";
import { placeOf } from "./place.ts";
import { Wreckage } from "./wreckage.ts";
import { type Air, KEY, onAir } from "./radio.ts";

/** The same sound twice within this many seconds is one sound. */
const GAP = 0.09;
/** News often comes in bunches. The bell and the telephone ring once for all of it. */
const NEWS_GAP = 3;
/** Shots at once, and seconds between them. More would be a roar, and the battle loop is that already. */
const SHOTS = 5;
const SHOT_GAP = 0.14;
/** Aircraft that are heard passing at once, and seconds between two that sound the same. */
const [PASSES, PASS_GAP] = [2, 3];
/** Seconds between two alarms, before the same unit counts as newly met, and until somebody may speak after one. */
const [ALARM_GAP, MET_GAP, ALARM_LASTS] = [8, 60, 1.4];
/** Undoes the gain that a compressor in Web Audio adds by itself. */
const TRIM = 0.6;
/** How much the map steps back while somebody speaks. */
const HUSH = 0.6;
const RAIN = 3;
const STORM = 2;
type Near = (x: number, z: number) => number;
/** Loops of what the picture shows, and of animals: see `noises` and `BEASTS`. */
const MOVING = [
  "tanks",
  "modern",
  "turbine",
  "trucks",
  "march",
  "hooves",
  "heli",
  "drone",
  "steam",
  "diesel",
  "fire",
  "herd",
  "graze",
] as const;
/** In the order of the sim. */
export const [ARMOUR, FOOT] = [0, 2];
/** Seconds between two helicopters that are lost. */
const LOST_GAP = 20;
/** Loops of things that stand or drive somewhere. The others are all around. */
const AFAR: Bed[] = ["battle", "town", "shore", ...MOVING];
/** What the picture tells of an aircraft. */
export type Aloft = "pass" | keyof typeof ALOFT;
/** Where somebody listens to it. */
export type Heard = (what: Aloft, x: number, z: number, model: string) => void;
type How = { near?: number; vary?: number; pan?: number; gap?: number; out?: AudioNode; done?: () => void };

export class Sound {
  /** The player's setting, 0 to 1. */
  volume = 1;
  /** 1 in the middle of the night, where the camera looks. */
  night = 0;
  /** What the picture shows that makes a noise all the time, such as trains. */
  noises: Noise[] = [];
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  /** The map and the loops go through a compressor. Answers to the player do not, so a battle cannot bury them. */
  private field!: DynamicsCompressorNode;
  private trim!: GainNode;
  private land!: Distance;
  /** From the camera to the middle of the view. */
  private height = 40;
  private files = new Map<string, Promise<AudioBuffer>>();
  private beds = new Map<Bed, GainNode>();
  /** The air between the camera and the loops that come from one place. */
  private airs = new Map<Bed, BiquadFilterNode>();
  private asked = new Set<Bed>();
  private last = new Map<string, number>();
  private shots = 0;
  private passes = 0;
  private lastShot = 0;
  /** When each unit was last in a fight, on the clock below. */
  private fought = new Map<number, number>();
  /** The war that is heard, from the last `update`. */
  private session: Session | null = null;
  private clock = 0;
  private alarmed = -99;
  private tick = 0;
  private nextPlane = 20;
  private nextThunder = 5;
  private nextFar = 6;
  private nextBell = 40;
  private wreckage = new Wreckage();

  /** Browsers allow no sound before the first click. */
  wake() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const ctx = (this.ctx = new AudioContext());
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(ctx.destination);
    this.field = ctx.createDynamicsCompressor();
    this.field.threshold.value = -20;
    this.field.knee.value = 10;
    this.field.ratio.value = 5;
    this.field.attack.value = 0.004;
    this.field.release.value = 0.2;
    this.trim = ctx.createGain();
    this.trim.gain.value = TRIM;
    this.field.connect(this.trim).connect(this.out);
    this.land = new Distance(ctx, this.field);
    const singles = [
      ...Object.values(DESK).flat(),
      ...Object.values(FIGHT).flat(),
      FAR,
      NAVAL,
      ...Object.values(MAP),
      ...Object.values(BANG).flat(),
      SHIPS,
      THUNDER,
      ALARM,
      BURST,
    ];
    for (const c of singles) for (const f of c.files) this.load(f).catch(() => {});
  }
  private load(file: string) {
    let got = this.files.get(file);
    if (!got) {
      const { ctx } = this;
      got = fetch(file.includes("/") ? `./${file}` : `./sfx/${file}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`No sound: ${file}`))))
        .then((b) => (ctx as AudioContext).decodeAudioData(b));
      this.files.set(file, got);
      // It is asked for again next time.
      got.catch(() => this.files.delete(file));
    }
    return got;
  }
  /** The country whose guns and engines have been fetched. */
  private country = "";
  private arm({ theatre: { key } }: Session) {
    if (key === this.country) return;
    this.country = key;
    const own = (FORCES[key] ?? []).flatMap((f) => [f.gun, f.at, f.car, f.man, f.fighter, f.bomber, f.heavy]);
    for (const m of new Set([...own, ...Object.values(TANKS_IN[key] ?? {})].flat()))
      for (const c of m ? [...(GUNS[m] ?? []), ENGINES[m]] : [])
        for (const f of c?.files ?? []) this.load(f).catch(() => {});
  }
  /** Loops are fetched when they are first heard. */
  private async loop(bed: Bed) {
    this.asked.add(bed);
    const buffer = await this.load(BEDS[bed].files[0]).catch(() => null);
    if (!buffer) return void setTimeout(() => this.asked.delete(bed), 30_000);
    const ctx = this.ctx as AudioContext;
    const [source, gain] = [ctx.createBufferSource(), ctx.createGain()];
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LOOP_PAD / 2;
    // Decoders drop a few samples at the end. The packed length is always whole 20 ms packets.
    source.loopEnd = Math.round(buffer.duration * 50) / 50 - LOOP_PAD * 1.5;
    gain.gain.value = 0;
    if (AFAR.includes(bed)) {
      const air = ctx.createBiquadFilter();
      air.type = "lowpass";
      air.frequency.value = cutoff(depthOf(this.height));
      this.airs.set(bed, air);
      source.connect(air).connect(gain).connect(this.field);
    } else source.connect(gain).connect(this.field);
    source.start(0, LOOP_PAD + Math.random() * (buffer.duration - LOOP_PAD * 3));
    this.beds.set(bed, gain);
  }
  /** `near` is 1 in the middle of the view, and says how loud. How it sounds depends on the way to the camera.
   * With `out` it goes there as it is. */
  // Thunder and far guns are recorded from far away.
  private async cue(c: Cue, { near = 1, vary = 0, pan = 0, gap = GAP, out, done }: How = {}) {
    const { ctx } = this;
    if (!ctx || near < 0.04 || document.hidden) return done?.();
    const [name] = c.files;
    if (ctx.currentTime - (this.last.get(name) ?? -9) < gap) return done?.();
    this.last.set(name, ctx.currentTime);
    const buffer = await this.load(c.files[(Math.random() * c.files.length) | 0]).catch(() => null);
    if (!buffer) return done?.();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = (c.rate ?? 1) + (Math.random() - 0.5) * vary;
    if (done) source.onended = done;
    if (out) {
      const [side, gain] = [ctx.createStereoPanner(), ctx.createGain()];
      side.pan.value = pan;
      gain.gain.value = c.gain * near;
      source.connect(side).connect(gain).connect(out);
      return source.start();
    }
    // The same measure as `nearness` in main.tsx, turned round.
    const aside = (1 - near) * (this.height * 0.9 + 8);
    const late = this.land.through(source, Math.hypot(this.height, aside), c.gain * near, pan);
    source.start(ctx.currentTime + late);
  }
  play(name: SoundName) {
    const gap = name === "good" || name === "bad" ? NEWS_GAP : GAP;
    for (const c of DESK[name]) void this.cue(c, { vary: name === "pick" ? 0.12 : 0.04, gap, out: this.out });
  }
  /** Nothing can be heard now, whatever is played. */
  get silent() {
    return this.ctx?.state !== "running" || this.volume === 0 || document.hidden;
  }
  /** The alarm still rings. Whoever has something to say waits. */
  get alarming() {
    return this.clock - this.alarmed < ALARM_LASTS;
  }
  /** Looks for units of ours that have just met the enemy. */
  private meet(session: Session, camera: Camera, near: Near, menu: boolean, dt: number) {
    const { tick } = session.hud;
    const fresh = menu || tick < this.tick || !this.tick;
    this.tick = menu ? 0 : tick;
    this.clock += dt;
    if (fresh) this.fought.clear();
    const wreck = this.wreckage.look(session, fresh, dt, near);
    if (menu) return;
    if (wreck) {
      const { x, z } = wreck;
      const pan = Math.max(-1, Math.min(1, (x - camera.target.x) / (camera.distance * 0.6))) * 0.6;
      void this.cue(RUINS[wreck.what], { near: near(x, z), vary: 0.12, pan });
    }
    for (const u of session.units.values()) {
      if (u.side !== session.side) continue;
      const state = session.catalog.states[u.state];
      if (state !== "attacking" && state !== "defending") continue;
      const last = this.fought.get(u.id) ?? -99;
      this.fought.set(u.id, this.clock);
      // A war that is loaded in the middle of a fight has nothing new to tell.
      if (fresh || this.clock - last < MET_GAP) continue;
      const pan = Math.max(-1, Math.min(1, (u.x - camera.target.x) / (camera.distance * 0.6))) * 0.8;
      void this.cue(BURST, { near: near(u.x, u.z), vary: 0.1, pan });
      if (this.clock - this.alarmed < ALARM_GAP) continue;
      this.alarmed = this.clock;
      void this.cue(ALARM, { out: this.out });
    }
  }
  /** Somebody speaks, over everything else. Gives a way to cut them off. `done` is called when they are finished.
   * With `air`, it comes over the wireless. */
  speak(file: string, loud: number, done: () => void, air?: Air) {
    const ctx = this.ctx as AudioContext;
    const [gain, asked] = [ctx.createGain(), ctx.currentTime];
    let source: AudioBufferSourceNode | null = null;
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      this.trim.gain.setTargetAtTime(TRIM, ctx.currentTime, 0.3);
      done();
    };
    gain.gain.value = loud;
    gain.connect(this.out);
    const play = (buffer: AudioBuffer) => {
      // Too late to be an answer.
      if (over || ctx.currentTime - asked > 1) return end();
      source = ctx.createBufferSource();
      source.buffer = buffer;
      const from = ctx.currentTime + 0.02;
      if (air) {
        const set = onAir(ctx, gain, air);
        const to = from + KEY + buffer.duration + KEY / 2;
        set.key(from, to);
        source.connect(set.input);
        source.start(from + KEY);
      } else {
        source.connect(gain);
        source.start(from);
      }
      source.onended = end;
      this.trim.gain.setTargetAtTime(TRIM * HUSH, ctx.currentTime, 0.08);
    };
    // Without a recording the line is over at once, so that others can still speak.
    this.load(file).then(play, () => {
      this.files.delete(file);
      end();
    });
    return () => {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      source?.stop(ctx.currentTime + 0.12);
      end();
    };
  }
  /** What there is to hear in a fight, by who is in it. */
  private guns(session: Session, hex: number): Cue[] {
    const b = session.battles.find((f) => f.hex === hex);
    const { theatre, catalog } = session;
    const day = today(session);
    const units = [...session.units.values()]
      .filter((u) => u.hex === hex)
      .concat(b ? session.attackers(b) : []);
    // Each sort of gun once, however many there are.
    const some = new Set<Cue[] | undefined>();
    const add = (many: number, models: string | string[] = []) => {
      if (many > 0.5) for (const m of [models].flat()) some.add(GUNS[m]);
    };
    for (const u of units) {
      const has = unitHas(theatre.key, catalog.units[u.row], day, u.arm);
      add(u.men, has.rifles ?? has.man);
      add(u.guns, has.gun);
      add(u.at, has.at);
      add(u.cars, has.car);
      add(u.tanks, TANKS_IN[theatre.key]?.[catalog.tanks[u.tank]]);
    }
    const all = [...some].flatMap((c) => c ?? []);
    if (!all.length) all.push(...FIGHT.always);
    if (["jungle", "monsoon"].includes(placeOf(session))) all.push(...FIGHT.jungle);
    if (!b) return all;
    if (units.some((u) => u.tanks > 0.5)) all.push(...FIGHT.tanks);
    if (b.air) {
      const bombers = theatre.nations.map((n) => forceOf(theatre.key, n, day).bomber);
      all.push(...FIGHT.bombers, ...bombers.flatMap((m) => (m && ENGINES[m]) ?? []));
    }
    return all;
  }
  private shot(hex: number, near: number, pan: number) {
    const now = this.ctx?.currentTime ?? 0;
    if (near < 0.05 || this.shots >= SHOTS || now - this.lastShot < SHOT_GAP) return;
    this.lastShot = now;
    this.shots++;
    const all = this.session ? this.guns(this.session, hex) : FIGHT.always;
    const c = all[(Math.random() * all.length) | 0];
    void this.cue(c, { near: near * 0.8, vary: 0.24, pan, done: () => void this.shots-- });
  }
  /** A big bang that is made of several sounds. `big` below 1 is a smaller gun than it was recorded for. */
  bang(name: string, near: number, pan = 0, big = 1) {
    for (const c of BANG[name])
      void this.cue(at(big ** -0.4, c), { near: near * big ** 0.4, vary: 0.1, pan: pan * 0.6, gap: 0.1 });
  }
  /** Something that only the picture knows of: an aircraft of some `model` that passes, its bombs or its guns. */
  aloft(what: Aloft, near: number, pan: number, model: string) {
    // From high above there are too many of them.
    const close = near * Math.min(45 / this.height, 1);
    if (what !== "pass")
      return void this.cue(ALOFT[what], { near: close, vary: 0.15, pan: pan * 0.6, gap: 1 });
    const c = ENGINES[model];
    if (!c || close < 0.1 || this.passes >= PASSES) return;
    this.passes++;
    // The one that nobody sees can wait.
    this.nextPlane = Math.max(this.nextPlane, 20);
    void this.cue(c, { near: close, vary: 0.1, pan, gap: PASS_GAP, done: () => void this.passes-- });
  }
  /** Something happened on the map. `pan` is -1 at the left edge of the view and 1 at the right. */
  happen(e: GameEvent, near: number, pan = 0) {
    if (e.type === "round") this.shot(e.hex, near, pan * 0.6 + (Math.random() - 0.5) * 0.3);
    else if (e.type === "ships") {
      void this.cue(SHIPS);
      // Some of it was sunk.
      if (e.b > 0) void this.cue(NAVAL, { near: 0.6, pan: pan * 0.6 });
    } else if (e.type === "shipsLost" && e.b > 0) void this.cue(SHIPS, { near: Math.max(near, 0.25) });
    else if (e.type === "raid" && e.b !== 1)
      void this.cue(FIGHT.always[1], { near: Math.max(near, 0.25), pan: pan * 0.6 });
    else if (BANG[e.type]) this.bang(e.type, Math.max(near, 0.25), pan);
    else if (e.type === "helisLost") void this.cue(MAP[e.type], { near: 0.3, vary: 0.1, gap: LOST_GAP });
    else if (MAP[e.type])
      void this.cue(MAP[e.type], {
        near: SMALL.has(e.type) ? near : Math.max(near, 0.25),
        vary: 0.1,
        pan: pan * 0.6,
      });
  }
  /** An aircraft over some fight, of one side or the other. */
  private fighter(session: Session): Cue {
    const { key, nations } = session.theatre;
    const { fighter = "hurricane" } = forceOf(key, nations[(Math.random() * 2) | 0], today(session));
    return ENGINES[fighter] ?? ENGINES.hurricane;
  }
  /** What a unit sounds like on its way. */
  private going(session: Session, u: Unit, moves: boolean): Bed[] {
    const { theatre, catalog } = session;
    const kind = catalog.units[u.row];
    const {
      man = "allied",
      truck = "cmp",
      rider,
      horses,
    } = unitHas(theatre.key, kind, today(session), u.arm);
    const beast = BEASTS[nth(man, 0)];
    if (beast) return [moves ? beast.runs : beast.stands];
    // A train or a ship makes the noise for those on board, and helicopters for those that they carry.
    if (!moves || u.train || u.lift >= 0) return [];
    if (u.arm === ARMOUR)
      return [DRIVES[nth(TANKS_IN[theatre.key]?.[catalog.tanks[u.tank]] ?? "", 0)] ?? "tanks"];
    if (horses) return ["hooves"];
    const load = DRIVES[nth(truck, 0)] ?? "trucks";
    if (u.arm !== FOOT) return [load];
    // Bicycles are quiet.
    if (rider && kind.stride > 1) return [];
    return load === "hooves" ? ["march", "hooves"] : ["march"];
  }
  private level(bed: Bed, to: number) {
    if (to > 0.01 && !this.asked.has(bed)) void this.loop(bed);
    this.beds
      .get(bed)
      ?.gain.setTargetAtTime(Math.min(to, 1) * BEDS[bed].gain, (this.ctx as AudioContext).currentTime, 0.5);
  }
  update(
    session: Session,
    camera: Camera,
    near: Near,
    sea: number,
    muted: boolean,
    menu: boolean,
    dt: number,
  ) {
    this.session = session;
    if (!this.ctx) return;
    const loud = muted || document.hidden ? 0 : this.volume * (menu ? 0.4 : 1);
    this.out.gain.setTargetAtTime(loud, this.ctx.currentTime, 0.15);
    const running = !session.paused && !session.over;
    this.height = camera.distance;
    this.land.land = placeOf(session);
    for (const air of this.airs.values())
      air.frequency.setTargetAtTime(cutoff(depthOf(this.height)), this.ctx.currentTime, 0.3);
    const close = Math.min(24 / camera.distance, 1);
    const { sky, region } = session.hud;
    const third = session.catalog.cols / 3;
    // It fades with the distance to the edge of the storm.
    const past = Math.max(region * third - camera.target.x, camera.target.x - (region + 1) * third, 0);
    const off = session.theatre.wide ? 0 : past;
    const here = 0.08 + 0.92 * Math.exp(-off / 5);
    if (running) this.meet(session, camera, near, menu, dt);
    this.arm(session);
    let battle = 0;
    const heard: Partial<Record<Bed, number>> = {};
    const add = (bed: Bed | null, x: number, z: number, much = 1) => {
      if (bed) heard[bed] = (heard[bed] ?? 0) + near(x, z) ** 2 * much;
    };
    if (running) {
      const moving = session.catalog.states.indexOf("moving");
      for (const n of this.noises) add(n.bed, n.x, n.z);
      for (const u of session.units.values())
        for (const bed of this.going(session, u, u.state === moving)) add(bed, u.x, u.z);
      const { key, nations } = session.theatre;
      for (const c of session.columns.values()) {
        const lorry = nth(forceOf(key, nations[c.side], today(session)).supply ?? "cmp", c.id);
        add(DRIVES[lorry] ?? "trucks", c.x, c.z, 0.3);
      }
      for (const b of session.battles) battle = Math.max(battle, near(b.x, b.z));
    }
    const { day, night, rain, bell } = LAND[placeOf(session)];
    const storming = sky === STORM ? here : 0;
    const raining = sky === RAIN ? here : 0;
    // Birds and insects are quiet in bad weather.
    const land = (0.4 + 0.4 * close) * (1 - 0.7 * Math.max(storming, raining));
    for (const bed of ["wind", "night", "jungleDay", "jungleNight", "polder", "river"] as const)
      this.level(bed, land * ((day[bed] ?? 0) * (1 - this.night) + (night[bed] ?? 0) * this.night));
    const town = Math.max(0, ...session.towns.map((t) => near(t.x, t.z)));
    this.level("town", town ** 3 * close * (1 - battle) * (1 - this.night * 0.7));
    this.level("shore", sea * close);
    this.level("storm", storming);
    this.level("rain", rain === "rain" ? raining : 0);
    this.level("monsoon", rain === "monsoon" ? raining : 0);
    this.level("battle", battle);
    for (const bed of MOVING) this.level(bed, Math.min(heard[bed] ?? 0, 1) * close);
    // The set in the tent: clear over the whole map, almost lost among the guns.
    this.level("radio", menu ? 0 : (1 - close * 0.75) * (1 - battle * 0.5));
    if (!running || menu) return;
    if ((this.nextPlane -= dt) < 0) {
      this.nextPlane = 25 + Math.random() * 45;
      if (sky < STORM && session.battles.length)
        void this.cue(this.fighter(session), { near: 0.4 + battle * 0.6, vary: 0.1 });
    }
    if (bell && (this.nextBell -= dt) < 0) {
      this.nextBell = 100 + Math.random() * 120;
      // Nobody rings it at night, in bad weather or in a battle.
      if (town > 0.3 && this.night < 0.5 && sky < STORM && !battle)
        void this.cue(BELL, { near: town, out: this.field });
    }
    if ((this.nextFar -= dt) < 0) {
      this.nextFar = 5 + Math.random() * 12;
      const b = session.battles[(Math.random() * session.battles.length) | 0];
      const pan = b && Math.max(-0.8, Math.min(0.8, (b.x - camera.target.x) / camera.distance));
      if (b && near(b.x, b.z) < 0.3) void this.cue(FAR, { near: 0.5, vary: 0.2, pan, out: this.field });
    }
    if ((this.nextThunder -= dt) < 0) {
      this.nextThunder = 9 + Math.random() * 16;
      if (sky === RAIN) void this.cue(THUNDER, { near: here, vary: 0.15, out: this.field });
    }
  }
}
