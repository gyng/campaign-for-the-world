// What plays when, and the mix. The files are in public/sfx, all packed equally loud by tools/sfx.mjs.
import type { SoundName } from "../ui/desk.ts";
import type { Place } from "./barks.ts";

/** Takes of one sound, how loud, and how fast: slower is deeper and bigger. */
export type Cue = { files: string[]; gain: number; rate?: number };
/** Decibels, from about -16 LUFS for single sounds and -20 for loops. */
const amp = (db: number) => 10 ** (db / 20);
export const cue = (name: string, db: number, takes = 1): Cue => ({
  files: takes > 1 ? Array.from({ length: takes }, (_, i) => `${name}-${i + 1}.webm`) : [`${name}.webm`],
  gain: amp(db),
});
export const at = (rate: number, c: Cue): Cue => ({ ...c, rate: rate * (c.rate ?? 1) });

/** Answers to the player, the same wherever the camera is. All the parts of one start together. */
export const DESK: Record<SoundName, Cue[]> = {
  // A counter set down on the map.
  pick: [cue("pick", -7, 3)],
  // A pencil arrow, and the field telephone.
  order: [cue("arrow", -11), cue("order", -4)],
  no: [cue("no", -4)],
  page: [cue("page", -12)],
  // The newspaper: opened, a leaf turned, and folded up.
  unfold: [cue("unfold", -10, 2)],
  leaf: [cue("leaf", -12, 3)],
  fold: [cue("fold", -12, 2)],
  shutter: [cue("shutter", -2, 2)],
  // The bugle at the end of a war.
  won: [cue("won", -8)],
  lost: [cue("lost", -8)],
  done: [cue("done", -5)],
  good: [cue("good", -10)],
  bad: [cue("bad", -9)],
  // The lunch on the table.
  pasta: [cue("pasta", -9, 3)],
  wine: [cue("wine", -11, 2)],
};
/** One of ours has met the enemy: a shell case struck as a gong, heard anywhere, and the first shots where it is. */
export const ALARM = cue("alarm", -8);
export const BURST = cue("burst", -3, 2);
/** Things on the map. They fade with distance from the middle of the view. */
export const MAP: Record<string, Cue> = {
  destroyed: cue("wreck", -4, 2),
  surrendered: cue("halt", -10),
  dumpBlown: cue("blow", -2),
  dumpTaken: cue("dump", -7, 2),
  dumpFounded: cue("dump", -10, 2),
  columnLost: cue("wreck", -7, 2),
  arrived: cue("arrive", -13),
  workDone: cue("dig", -9, 2),
  well: cue("well", -9, 2),
  rearmed: cue("wrench", -10, 2),
  scouted: cue("scout", -11, 2),
  town: cue("flag", 0, 2),
  retreat: cue("flee", -11, 2),
  noFuel: cue("dry", -8, 2),
  noAmmo: cue("bolt", -2, 2),
  noWater: cue("canteen", -9, 2),
  noFood: cue("tin", -7, 2),
  noPasta: cue("tin", -7, 2),
  // A road or a railway blown up by guerrillas, and goods carried off.
  cut: at(0.9, cue("mine", -9, 2)),
  robbed: at(0.95, cue("dump", -8, 2)),
  jammed: cue("jam", -4),
  fieldLost: cue("wreck", -8, 2),
  // Nobody sees where it came down, so it is far away, wherever the camera is. See `WRECKED`.
  helisLost: at(0.8, cue("wreck", -10, 2)),
};
/** Small sounds, which are only heard where the camera is. */
export const SMALL = new Set(["workDone", "well", "rearmed", "retreat"]);
/** The same, for what takes more than one of them. */
export const BANG: Record<string, Cue[]> = {
  mines: [cue("mine", -4, 2)],
  // The siren, and the bombs after it.
  portHit: [cue("siren", -11), cue("bombs", -2, 4)],
  raid: [at(1.1, cue("blow", -4)), cue("wreck", -8, 2)],
  // Fifteen-inch guns, and what they do on shore.
  salvo: [at(0.62, cue("naval", -3, 2)), at(0.7, cue("blow", -10))],
  shells: [at(0.72, cue("bombs", -4, 4))],
  // Aircraft have hit a unit.
  bombed: [cue("bombs", -5, 4)],
  fieldHit: [cue("siren", -14), cue("bombs", -4, 4)],
  // A squadron goes down.
  shipsLost: [at(0.7, cue("blow", -6)), at(0.7, cue("wreck", -7, 2))],
};
/** A round of a battle is a shot of somebody in it, from `GUNS` in heard.ts, or one of these. */
export const FIGHT = {
  /** When nobody who shoots is seen. */
  always: [cue("gun", -5, 5), cue("rifles", -9, 3), cue("mg", -10, 3)],
  tanks: [cue("hit", -12, 3)],
  bombers: [cue("bombs", -8, 4)],
  jungle: [cue("mortar", -8, 2)],
};
/** What `audio/wreckage.ts` finds on the map: houses that came down, many at once, and a bridge or a road blown up. */
export const RUINS = {
  fall: cue("fall", -8, 2),
  collapse: cue("collapse", -5, 2),
  blown: at(0.8, cue("mine", -6, 2)),
};
/** A church that strikes far off, where `LAND` has one, on a quiet day. */
export const BELL = cue("bell", -22);
/** What aircraft do where the picture shows them. Their engines are in heard.ts. */
export const ALOFT = { bombs: cue("bombs", -8, 4), strafe: at(1.15, cue("mg", -11, 3)) };
/** Guns beyond the edge of the view, and guns at sea when a convoy is attacked. */
export const FAR = cue("far", -13, 3);
export const NAVAL = cue("naval", -12, 2);
export const THUNDER = cue("thunder", -7, 4);
export const SHIPS = cue("horn", -13);

/** At sea, where ships and aircraft move freely. `sea/ear.ts` plays them. */
export const SEA = {
  /** A torpedo leaves its aircraft, and one that finds a hull. */
  splash: cue("splash", -7),
  hull: cue("hull", -1),
  bells: cue("bells", -13),
  whoop: cue("whoop", -13),
  guns: cue("destroyer", -8),
  pompom: cue("pompom", -10),
  battleship: cue("battleship", -2),
  asdic: cue("asdic", -13),
  depth: cue("depth", -5),
  star: cue("starshell", -9),
  // Loops: a merchant ship and a destroyer from close by, fighters that circle.
  steamer: cue("steamer", -14),
  escort: cue("escort", -14),
  fighters: cue("fighters", -13),
};
/** What the lookout shouts in The Narrows, played as recorded: no radio, no treatment. `at` is where a thing must be for the
 * words to be true, in degrees from the bow, left below zero. */
export const CALLS: Record<string, { file: string; at?: [number, number] }> = {
  torpedoes: { file: "torpedoes.webm" },
  raid: { file: "raid.webm", at: [-70, -20] },
  high: { file: "high.webm" },
  low: { file: "low.webm" },
  behind: { file: "behind.webm" },
  submarine: { file: "submarine.webm", at: [-80, -10] },
  boats: { file: "boats.webm", at: [-20, 20] },
  dry: { file: "dry.webm" },
  malta: { file: "malta.webm" },
};
/** What the fighter pilots say to each other in The Narrows, played as recorded. `db` makes them equally loud. */
export const PILOTS = [
  { file: "sight-p1-1.webm", when: "sight", who: "p1", text: "Tally-ho! Bandits below us!", db: -2 },
  {
    file: "sight-p2-1.webm",
    when: "sight",
    who: "p2",
    text: "I see them! Eighty-eights, a whole crowd of them!",
    db: 0,
  },
  { file: "dive-p1-1.webm", when: "dive", who: "p1", text: "Going down now. Follow me in.", db: 2 },
  { file: "fire-p2-1.webm", when: "fire", who: "p2", text: "I've hit him, he's smoking!", db: -1 },
  { file: "fire-p3-1.webm", when: "fire", who: "p3", text: "He's breaking off, he's running for it!", db: 0 },
  { file: "cover-p1-1.webm", when: "cover", who: "p1", text: "Bandits! Bandits above! Break, break!", db: 2 },
  { file: "cover-p2-1.webm", when: "cover", who: "p2", text: "I can't shake him!", db: -2 },
  { file: "cover-p3-1.webm", when: "cover", who: "p3", text: "He's on your tail! Turn, turn!", db: -3 },
  {
    file: "chase-p1-1.webm",
    when: "chase",
    who: "p1",
    text: "Leave him, leave him! Get back to the ships!",
    db: 5,
  },
  {
    file: "low-p3-1.webm",
    when: "low",
    who: "p3",
    text: "They're coming in with torpedoes! Right down on the water!",
    db: -2,
  },
  { file: "lost-p1-1.webm", when: "lost", who: "p1", text: "Did anybody see him get out?", db: 6 },
  { file: "idle-p1-1.webm", when: "idle", who: "p1", text: "Eyes open. They'll be back.", db: 10 },
  {
    file: "idle-p1-2.webm",
    when: "idle",
    who: "p1",
    text: "Lovely morning, if you forget the rest of it.",
    db: 19,
  },
  { file: "idle-p2-1.webm", when: "idle", who: "p2", text: "How much longer on this patrol?", db: 21 },
  { file: "idle-p3-2.webm", when: "idle", who: "p3", text: "I could sleep standing up.", db: 14 },
];
/** Loops that are always running, most of them silent. `audio/sound.ts` sets how loud each is now. */
export const BEDS = {
  wind: cue("wind", -16),
  night: cue("night", -19),
  jungleDay: cue("jungleDay", -19),
  jungleNight: cue("jungleNight", -19),
  polder: cue("polder", -17),
  river: cue("river", -18),
  town: cue("town", -17),
  shore: cue("shore", -13),
  storm: cue("storm", -7),
  rain: cue("rain", -12),
  monsoon: cue("monsoon", -11),
  tanks: cue("engines", -12),
  trucks: cue("trucks", -15),
  // Tanks since about 1960, and those with a gas turbine.
  modern: cue("modern", -12),
  turbine: cue("turbine", -13),
  // Men on foot, and mules and horses.
  march: cue("march", -14),
  hooves: cue("hooves", -14),
  battle: cue("battle", -9),
  // Many heavy bombers with propellers, high up.
  drone: cue("drone", -13),
  heli: cue("heli", -12),
  steam: cue("steam", -14),
  diesel: cue("diesel", -15),
  // Burning oil.
  fire: cue("fire", -10),
  // Large birds, running and feeding.
  herd: cue("herd", -11),
  graze: cue("graze", -16),
  radio: cue("radio", -19),
};
export type Bed = keyof typeof BEDS;
/** Something on the map that makes a noise all the time. */
export type Noise = { bed: Bed; x: number; z: number };
/** How loud the country itself is, by day and by night. */
export const LAND: Record<
  Place,
  { day: Partial<Record<Bed, number>>; night: Partial<Record<Bed, number>>; rain: Bed; bell?: true }
> = {
  desert: { day: { wind: 1 }, night: { wind: 0.5, night: 1 }, rain: "rain" },
  // It was winter: nothing sang at night.
  gravel: { day: { wind: 1 }, night: { wind: 0.8 }, rain: "rain" },
  jungle: { day: { jungleDay: 1 }, night: { jungleNight: 1 }, rain: "monsoon" },
  upland: { day: { polder: 0.8, river: 0.2 }, night: { night: 0.8, river: 0.2 }, rain: "rain", bell: true },
  rhineland: {
    day: { polder: 0.7, river: 0.3 },
    night: { night: 0.6, river: 0.3 },
    rain: "rain",
    bell: true,
  },
  polder: { day: { polder: 1, river: 0.3 }, night: { polder: 0.4, night: 0.6, river: 0.3 }, rain: "rain" },
  river: { day: { river: 1, jungleDay: 0.35 }, night: { river: 1, jungleNight: 0.35 }, rain: "monsoon" },
  island: { day: { river: 0.5, wind: 0.4 }, night: { night: 0.7, river: 0.5 }, rain: "monsoon" },
  monsoon: { day: { jungleDay: 0.6, river: 0.3 }, night: { jungleNight: 0.8, river: 0.3 }, rain: "monsoon" },
  ridges: { day: { river: 0.4, wind: 0.5 }, night: { night: 0.7, river: 0.4 }, rain: "monsoon" },
  maple: { day: { polder: 0.8, river: 0.4 }, night: { night: 0.8, river: 0.4 }, rain: "rain" },
  taiga: { day: { wind: 0.6 }, night: { wind: 0.6 }, rain: "rain" },
  volcano: {
    day: { river: 0.5, wind: 0.3, jungleDay: 0.25 },
    night: { night: 0.5, river: 0.5, jungleNight: 0.3 },
    rain: "monsoon",
  },
  // The surf, and wind over bare ground.
  ash: { day: { river: 0.35, wind: 0.6 }, night: { river: 0.35, wind: 0.5 }, rain: "rain" },
  peat: { day: { wind: 0.9 }, night: { wind: 0.8 }, rain: "rain" },
  bocage: { day: { polder: 0.9, river: 0.2 }, night: { night: 0.7, river: 0.2 }, rain: "rain", bell: true },
  stony: { day: { river: 0.25, wind: 0.4 }, night: { night: 0.4, river: 0.25 }, rain: "rain", bell: true },
  // Wind, and the streams that come down from the snow.
  hindukush: { day: { wind: 0.6, river: 0.2 }, night: { wind: 0.5, night: 0.3 }, rain: "rain" },
  aegean: { day: { river: 0.3, wind: 0.5 }, night: { night: 0.7, river: 0.3 }, rain: "rain", bell: true },
  wheatbelt: { day: { wind: 0.7 }, night: { wind: 0.3, night: 0.9 }, rain: "rain" },
  steppe: { day: { wind: 0.7 }, night: { wind: 0.4, night: 0.8 }, rain: "rain" },
};
/** Seconds at both ends of a loop that repeat the other end. The same as in tools/sfx.mjs. */
export const LOOP_PAD = 0.1;
