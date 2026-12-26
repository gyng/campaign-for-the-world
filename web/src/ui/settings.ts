// What the player chose, kept in the browser.
import { type Language, speak } from "../lang/index.ts";
import { type Graphics, isFine, type Quality, SHADES, TREES } from "../render/quality.ts";
import type { Skill, Temper } from "../sim/session.ts";

export const PIECES = ["models", "counters", "both"] as const;
export type Pieces = (typeof PIECES)[number];
export const SIGNS = [
  "nato",
  "period",
  "german",
  "british",
  "japanese",
  "american",
  "soviet",
  "italian",
] as const;
export const MAPS = ["land", "both", "paper"] as const;
/** Frames in a second, or no limit. */
export const RATES = [30, 60, 144, 0] as const;
export type Signs = (typeof SIGNS)[number];
/** How much of a foreign newspaper is in its own language: all of it, only what is not news, or nothing. */
export const PRESSED = ["own", "part", "english"] as const;
/** Whether units go by their English names, or by those that their own armies used. */
export const NAMES = ["english", "native"] as const;
export type Settings = {
  language: Language;
  pressed: (typeof PRESSED)[number];
  /** The computer's generals in the next war. */
  skill: Skill;
  temper: Temper | "any";
  /** What stands for a unit on the map. */
  pieces: Pieces;
  /** How the last war was started: 0 can be paused and 1 cannot. */
  clock: 0 | 1;
  /** Rows of the rulesets by the key of a campaign, where the player wants others than are recommended. */
  rules: Record<string, number>;
  /** The side with a handicap in its favour, from 1, by the key of a campaign. */
  help: Record<string, number>;
  /** The signs on counters: those that each army used in the war, or one kind for all. */
  signs: Signs;
  names: (typeof NAMES)[number];
  /** Which first choices this browser has seen. */
  since: number;
  /** 0 to 1. */
  volume: number;
  /** Units answer, and shout in a fight, with subtitles. */
  voices: boolean;
  /** Stops the clock while the page is not in front. */
  away: boolean;
  /** Stops the clock on bad news. */
  wary: boolean;
  /** Your staff speak up, above the to-do list. */
  advice: boolean;
  /** Who watches gets the war as a story, at the side. */
  story: boolean;
  /** The camera director uses low angles, as in a film, and not only the view of the map. */
  film: boolean;
  /** Cohesion and supply above each unit. */
  info: boolean;
  /** A attacks, S halts and D holds, as in other real-time games. The arrows and the screen's edge move the map. */
  classic: boolean;
  /** The map moves when the mouse is at the edge of the screen. */
  edge: boolean;
  /** Our own pointers in place of the system's. */
  pointers: boolean;
  weather: boolean;
  /** The land, the printed map laid over it, or the paper alone. */
  map: (typeof MAPS)[number];
  /** Whether the light changes through the day. */
  day: boolean;
  quality: Quality;
  /** 0 to 1. The middle is as we made it. */
  bright: number;
  rate: (typeof RATES)[number];
  /** Shows the frame rate. */
  meter: boolean;
} & Graphics;
const KEY = "africa.settings";
const FIRST: Settings = {
  language: "en",
  pressed: "own",
  skill: "normal",
  temper: "any",
  pieces: "both",
  clock: 0,
  rules: {},
  help: {},
  signs: "period",
  names: "english",
  since: 62,
  volume: 0.8,
  voices: true,
  away: true,
  wary: false,
  advice: true,
  story: true,
  film: true,
  info: true,
  classic: false,
  edge: false,
  pointers: true,
  weather: true,
  map: "both",
  day: true,
  quality: "auto",
  scale: 1,
  shadows: "high",
  trees: "all",
  smoke: "all",
  bright: 0.5,
  rate: 0,
  meter: false,
};

/** Up to 0.61 every counter had the signs of NATO at first. Up to 0.29 shadows and resolution were on or off, and there were no levels. */
export function renew({ sharp, ...old }: Record<string, unknown>) {
  if (typeof old.shadows === "boolean") {
    const slow = !old.shadows || sharp === false;
    if (slow || TREES.some((s) => s === old.trees)) old.quality = "own";
    // Who asked for less must not get more. The lower resolution was the same on every screen.
    if (sharp === false) old.scale = isFine() ? 0.5 : 0.75;
    if (slow && !TREES.some((s) => s === old.trees)) old.trees = "fewer";
    old.shadows = old.shadows ? "high" : "off";
  }
  if (!old.since && old.signs === "nato") delete old.signs;
  if (!SHADES.some((s) => s === old.shadows)) delete old.shadows;
  if (!TREES.some((s) => s === old.trees)) delete old.trees;
  return old;
}

export function readSettings(): Settings {
  let kept = FIRST;
  try {
    kept = { ...FIRST, ...renew(JSON.parse(localStorage.getItem(KEY) ?? "{}")) };
  } catch {
    // A broken store is as good as none.
  }
  // Older versions had another first choice.
  if (!PRESSED.includes(kept.pressed)) kept.pressed = FIRST.pressed;
  speak(kept.language);
  return kept;
}
export function writeSettings(s: Settings) {
  speak(s.language);
  localStorage.setItem(KEY, JSON.stringify(s));
}
