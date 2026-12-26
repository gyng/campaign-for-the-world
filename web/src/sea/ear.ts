// Sound at sea: the same recordings as on land, with fewer rules. Loops for the sea, the engines and burning oil, and single
// sounds where something happens.
import { ALOFT, BANG, BEDS, type Cue, DESK, LOOP_PAD, MAP, SEA, SHIPS } from "../data/sound.ts";
import type { SoundName } from "../ui/desk.ts";
import type { Day, SeaEvent } from "./day.ts";
import { Talk } from "./talk.ts";
import type { SeaView } from "./view.ts";
import { KM } from "./water.ts";

const LOOPS = {
  shore: BEDS.shore,
  wind: BEDS.wind,
  drone: BEDS.drone,
  fire: BEDS.fire,
  battle: BEDS.battle,
  steamer: SEA.steamer,
  escort: SEA.escort,
  fighters: SEA.fighters,
};
type Loop = keyof typeof LOOPS;
/** What the picture shows, as sounds. */
const HEARD: Record<string, Cue[]> = {
  strafe: [ALOFT.strafe],
  flak: [SEA.pompom],
  salvo: [SEA.guns],
  miss: BANG.shells,
  bombed: BANG.bombed,
  torpedoed: [SEA.hull],
  dropped: [SEA.splash],
  star: [SEA.star],
  depth: [SEA.depth],
  downed: [MAP.destroyed],
};
const GAP = 0.12;

export class Ear {
  volume = 0.8;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private field!: DynamicsCompressorNode;
  private files = new Map<string, Promise<AudioBuffer>>();
  private beds = new Map<Loop, GainNode>();
  private last = new Map<string, number>();
  private view: SeaView;
  private duck!: GainNode;
  private talk: Talk | null = null;

  constructor(view: SeaView) {
    this.view = view;
  }
  /** Browsers allow no sound before the first click. */
  wake() {
    if (this.ctx) return void (this.ctx.state === "suspended" && this.ctx.resume());
    const ctx = (this.ctx = new AudioContext());
    this.out = ctx.createGain();
    this.out.gain.value = this.volume;
    this.out.connect(ctx.destination);
    this.field = ctx.createDynamicsCompressor();
    this.field.threshold.value = -18;
    this.field.ratio.value = 5;
    this.duck = ctx.createGain();
    this.field.connect(this.duck).connect(this.out);
    for (const bed of Object.keys(LOOPS) as Loop[]) void this.loop(bed);
    for (const c of Object.values(HEARD).flat()) for (const f of c.files) this.load(f).catch(() => {});
  }
  private load(file: string, folder = "sfx") {
    let got = this.files.get(file);
    if (!got) {
      got = fetch(`./${folder}/${file}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`No sound: ${file}`))))
        .then((b) => (this.ctx as AudioContext).decodeAudioData(b));
      this.files.set(file, got);
      got.catch(() => this.files.delete(file));
    }
    return got;
  }
  private async loop(bed: Loop) {
    const ctx = this.ctx as AudioContext;
    const buffer = await this.load(LOOPS[bed].files[0]).catch(() => null);
    if (!buffer) return;
    const [source, gain] = [ctx.createBufferSource(), ctx.createGain()];
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LOOP_PAD / 2;
    source.loopEnd = Math.round(buffer.duration * 50) / 50 - LOOP_PAD * 1.5;
    gain.gain.value = 0;
    source.connect(gain).connect(this.field);
    source.start(0, LOOP_PAD);
    this.beds.set(bed, gain);
  }
  private async cue(c: Cue, near = 1, pan = 0, out?: AudioNode) {
    const { ctx } = this;
    if (!ctx || near < 0.04 || document.hidden) return;
    const [name] = c.files;
    if (ctx.currentTime - (this.last.get(name) ?? -9) < GAP) return;
    this.last.set(name, ctx.currentTime);
    const buffer = await this.load(c.files[(Math.random() * c.files.length) | 0]).catch(() => null);
    if (!buffer) return;
    const [source, side, gain] = [ctx.createBufferSource(), ctx.createStereoPanner(), ctx.createGain()];
    source.buffer = buffer;
    source.playbackRate.value = (c.rate ?? 1) * (0.95 + Math.random() * 0.1);
    side.pan.value = pan;
    gain.gain.value = c.gain * near;
    source
      .connect(side)
      .connect(gain)
      .connect(out ?? this.field);
    source.start();
  }
  /** An answer to the player. */
  play(name: SoundName) {
    for (const c of DESK[name]) void this.cue(c, 1, 0, this.out);
  }
  horn = () => void this.cue(SHIPS, 0.7);
  /** What happens to the player's side, besides what the picture shows. */
  happen(e: SeaEvent, day: Day) {
    if (e.side !== 0) return;
    this.talk ??= new Talk(day, (file, gain) => this.voice(file, gain));
    this.talk.hear(e);
    if (e.what === "torpedoes") void this.cue(SEA.bells, 0.8, 0, this.out);
    else if (e.what === "attack") void this.cue(SEA.whoop, 0.7, 0, this.out);
    else if (e.what === "turned" || e.what === "through") this.horn();
    else if (e.what === "hunts") void this.cue(SEA.asdic, 0.9, 0, this.out);
    else if (e.what === "driven" && day.raiders.some((r) => r.id === e.a && r.craft === "submarine"))
      this.hear("depth", e.x * KM, e.y * KM);
  }
  /** Somebody speaks, as recorded. Gives back how many seconds it lasts. */
  private async voice(file: string, loud: number) {
    const { ctx } = this;
    if (!ctx || document.hidden) return 0;
    const buffer = await this.load(file, "calls");
    const [source, gain] = [ctx.createBufferSource(), ctx.createGain()];
    source.buffer = buffer;
    gain.gain.value = loud * 0.8;
    source.connect(gain).connect(this.out);
    source.start();
    // Everything else steps back a little while he speaks.
    const { gain: field } = this.duck;
    field.setTargetAtTime(0.55, ctx.currentTime, 0.08);
    field.setTargetAtTime(1, ctx.currentTime + buffer.duration, 0.4);
    return buffer.duration;
  }
  /** Something at a place in the picture. */
  hear = (what: string, x: number, z: number, big = 1) => {
    const { target, distance } = this.view.camera;
    const near = Math.max(0, 1 - Math.hypot(x - target.x, z - target.z) / (distance * 0.9 + 10)) * big;
    const pan = Math.max(-1, Math.min(1, (x - target.x) / (distance * 0.6))) * 0.7;
    for (const c of HEARD[what] ?? []) void this.cue(c, near * 0.8, pan);
  };
  update(day: Day, quiet: boolean, dt = 0) {
    const { ctx } = this;
    if (!ctx) return;
    this.talk ??= new Talk(day, (file, gain) => this.voice(file, gain));
    const { target, distance } = this.view.camera;
    const close = Math.max(0, 1 - distance / 200);
    const still = quiet || day.paused || day.hud.over;
    const near = (x: number, y: number) =>
      Math.max(0, 1 - Math.hypot(x * KM - target.x, y * KM - target.z) / (distance + 8));
    this.talk.update(dt, still);
    let [engines, guns, burning, steam, fast, patrol] = [0, 0, 0, 0, 0, 0];
    for (const f of day.flights) if (f.stand === "air") patrol = Math.max(patrol, near(f.x, f.y));
    for (const s of day.ships) {
      if (s.fate === "sunk" || s.knots < 2) continue;
      const by = near(s.x, s.y);
      if (day.catalog.classes[day.catalog.ships[s.id].class].screen) fast = Math.max(fast, by);
      else steam = Math.max(steam, by);
    }
    for (const f of day.flights)
      if (f.stand === "air" && f.fights) engines = Math.max(engines, near(f.x, f.y));
    for (const r of day.raiders)
      if (r.craft === "bomber" || r.craft === "torpedo") {
        engines = Math.max(engines, near(r.x, r.y));
        guns = Math.max(guns, r.away ? 0 : near(r.x, r.y));
      }
    for (const s of day.ships)
      if (s.fate !== "sunk" && s.fire > 0.1) burning = Math.max(burning, near(s.x, s.y) * 0.7);
    const want: Partial<Record<Loop, number>> = {
      shore: 0.35 + close * 0.35,
      wind: 0.45,
      drone: still ? 0 : engines * 0.6,
      battle: still ? 0 : guns * 0.55,
      fire: still ? 0 : burning * close,
      steamer: still ? 0 : steam * close * 0.8,
      escort: still ? 0 : fast * close * 0.5,
      fighters: still ? 0 : patrol * 0.4,
    };
    for (const [bed, gain] of this.beds)
      gain.gain.setTargetAtTime((want[bed] ?? 0) * LOOPS[bed].gain * (quiet ? 0.5 : 1), ctx.currentTime, 0.5);
    this.out.gain.setTargetAtTime(document.hidden ? 0 : this.volume, ctx.currentTime, 0.1);
  }
}
