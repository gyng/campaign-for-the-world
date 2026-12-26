// The words and colours of the open sea. Its numbers and its history are in data/pedestal.
import type { Contact, Day, SeaEvent } from "../sea/day.ts";

export const PROTOTYPE = {
  name: "The Narrows",
  line: "Bring fourteen merchant ships to Malta. Ships and aircraft move freely.",
  tag: "Prototype",
  year: "1942, 12 min",
  shelf: "At sea",
};
export const SEA_LOOK = {
  foam: "#eef4ef",
  course: "#fff4dc",
  turn: "#ffcf5c",
  screen: "#a9cbe2",
  danger: "#ff6a48",
  tracer: "#ffd98a",
  haze: "#b4c9cf",
  night: "#0f1c2b",
  /** Smoke behind a burning aircraft, the light of a star shell, and the shadow of an aircraft. */
  burnt: "#17130f",
  star: "#ffc774",
  shadow: "#04141c",
};
/** Lines of the first side and of the second. */
export const SIDE_LINES = ["#ffd9a0", "#6fb4ea"];
/** Tags on the chart: ours, theirs, and what is not known yet. */
export const TAGS = { ours: "#8f3b27", theirs: "#2f5d80", vague: "#4a4a42", ink: "#fff4dc", bad: "#b8341c" };

export const SAYS = {
  title: "The Narrows",
  when: "Operation Pedestal",
  brief:
    "Malta has food and fuel for a few weeks more. Fourteen merchant ships have to pass between Sicily and Tunisia in one day and half a night. Bring in as many tons as you can.",
  begin: "Sail",
  goOn: "Go on",
  again: "A new day",
  back: "Other campaigns",
  about: [
    "Drag from the head of the convoy to draw its course.",
    "Drag the shield to move the destroyers to one side.",
    "Pick squadrons, then a raid, a place or a carrier to land on.",
    "Below each squadron, the ticks show passes left and the line shows fuel.",
    "Fighters attack in passes. The first one from above does the most. One raid has room for two squadrons at a time.",
    "When torpedoes run, turn along their tracks. The ships are then a narrow target.",
    "After dusk: send a destroyer after a submarine, lay smoke, and fire star shell at torpedo boats.",
    "The clock slows down by itself when something comes near.",
    "Your staff do whatever you leave to them, but later than you could.",
  ],
  sources:
    "After the orders of battle of Operation Pedestal. Squadrons and raids are at a third of their strength.",
  comb: "Turn along them",
  resume: "Back on course",
  left: "Turn left",
  right: "Turn right",
  round: "Screen all round",
  above: "From above",
  straight: "Straight in",
  aboveTip: "Climbs first and dives on them. It hits far harder and takes longer.",
  straightTip: "The shortest way. For raids that are already close.",
  land: "Land",
  start: "Take off",
  free: "Leave to the staff",
  follow: "Follow",
  pause: "Pause",
  play: "Go on",
  slower: "Half speed",
  sound: "Sound",
  menu: "Menu",
  tow: "Stand by her",
  towTip:
    "A destroyer leaves the screen for her. It can keep a badly damaged ship afloat, and she may come back.",
  coast: "Send her by the coast",
  coastTip:
    "She goes on alone, close under Tunisia, where few look for her. A badly damaged ship will not get far.",
  /** How bad it is, by how much water she has taken in. */
  state: ["Lightly damaged", "Damaged", "Badly damaged, may sink"],
  hunt: "Hunt submarine",
  huntTip: "The nearest destroyer leaves the screen and looks for it.",
  star: "Star shell",
  starTip: "Lights up the nearest torpedo boats. Guns then hit them further off.",
  smoke: "Lay smoke",
  smokeTip: "Pick a side. Torpedoes that are fired through smoke mostly miss.",
  side: "Pick smoke side",
  asks: (ship: string) => `${ship} falls behind`,
  safe: "in the convoy",
  behind: "behind",
  lost: "lost",
  aim: "Pick raid, place or carrier",
  togo: "to go",
  hint: {
    raid: "A raid. Pick squadrons, then the raid.",
    low: "They come in low. Drag the shield towards them.",
    torpedoes: "Torpedoes. Turn along their tracks.",
    submarine: "A submarine. Send a destroyer after it, or draw a course round it.",
    boats: "Torpedo boats. Fire star shell at them, or lay smoke.",
    parted: "Force Z has turned back. There are no fighters from now on.",
  },
  over: (ships: number) =>
    ships > 9
      ? "Malta can hold out"
      : ships > 4
        ? "Malta is supplied for some weeks"
        : ships
          ? "A few got through"
          : "Nothing got through",
  landed: "tons landed",
  count: "ships through",
  record:
    "On 13 to 15 August 1942 five of the fourteen reached Malta, with about 29,000 tons of cargo and Ohio's oil.",
  fate: {
    sails: "still at sea",
    behind: "alone at sea",
    sunk: "sunk",
    left: "sent home",
    through: "through",
  },
};

const SIDES = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
/** Where something lies from here, in words. */
export function bearing(dx: number, dy: number) {
  const turn = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
  return SIDES[Math.round(turn * 8) % 8];
}
/** The name of something in sight, as far as it is known. */
export function nameOf(day: Day, c: Contact): string {
  const { aircraft, sent } = day.catalog;
  if (c.sort === "submarine") return c.level > 2 ? `Submarine ${sent[c.row].name}` : "Submarine reported";
  if (c.sort === "boat") return c.level > 2 ? "Torpedo boat" : "Something small and fast";
  if (c.level < 1) return "Aircraft";
  if (c.level < 2) return `About ${c.count} aircraft`;
  if (c.level < 3) return `${c.count} aircraft, ${c.high < 1 ? "low" : "high"}`;
  if (c.harmless) return `${c.count} fighters, no bombers`;
  return `${aircraft[c.row].name}, ${c.count} in all, ${c.high < 1 ? "low" : "high"}`;
}
export type Tone = "bad" | "good" | "plain";
/** What the page says about an event, or nothing. */
export function newsOf(day: Day, e: SeaEvent): { text: string; tone: Tone } | null {
  if (e.side !== 0) return null;
  const { ships, squadrons, groups, aircraft } = day.catalog;
  const ship = ships[e.a]?.name;
  const from = () => {
    const g = day.lead;
    return bearing(e.x - g.mx, e.y - g.my);
  };
  switch (e.what) {
    case "contact": {
      const c = day.contacts.find((o) => o.id === e.a);
      if (!c) return null;
      if (c.sort === "submarine") return { text: "Submarine reported ahead", tone: "bad" };
      if (c.sort === "boat") return { text: `Engines in the dark to the ${from()}`, tone: "bad" };
      return { text: `Aircraft to the ${from()}`, tone: "bad" };
    }
    case "named": {
      const c = day.contacts.find((o) => o.id === e.a);
      return c && c.sort !== "boat" ? { text: nameOf(day, c), tone: "plain" } : null;
    }
    case "torpedoes":
      return { text: `Torpedoes from the ${from()}`, tone: "bad" };
    case "torpedoed":
      return { text: `${ship} is torpedoed`, tone: "bad" };
    case "bombed":
      return { text: `${ship} is hit by a bomb`, tone: "bad" };
    case "sunk":
      return { text: `${ship} has gone down`, tone: "bad" };
    case "rejoined":
      return { text: `${ship} is back in her place`, tone: "good" };
    case "towed":
      return { text: `${ships[e.b].name} stands by ${ship}`, tone: "plain" };
    case "shut":
      return { text: `${ships[e.b].name} cannot work her aircraft`, tone: "bad" };
    case "open":
      return { text: `${ships[e.b].name} works her aircraft again`, tone: "good" };
    case "parted":
      return { text: `${groups[e.a].name} turns back`, tone: "plain" };
    case "driven":
      return { text: e.b ? "A torpedo boat turns away" : "The submarine is driven off", tone: "good" };
    case "turned":
      return { text: "The staff turn the convoy", tone: "plain" };
    case "ditched":
      return { text: `${squadrons[e.a].name} Squadron is out of fuel`, tone: "bad" };
    case "toll":
    case "broken": {
      const { name } = aircraft[Math.floor(e.b / 10000)];
      const [down, back] = [Math.floor(e.b / 100) % 100, e.b % 100];
      const said = [down && `${down} shot down`, back && `${back} turned back`].filter(Boolean).join(", ");
      return { text: `${name}${e.what === "broken" ? " broken up" : ""}: ${said}`, tone: "good" };
    }
    case "empty":
      return { text: `${squadrons[e.a].name} Squadron has no ammunition left`, tone: "plain" };
    case "hunts":
      return { text: `${ship} goes after the submarine`, tone: "plain" };
    case "star":
      return { text: "Star shell", tone: "plain" };
    case "smoke":
      return { text: `${ship} lays smoke`, tone: "plain" };
    case "lost":
      return null;
    default:
      return null;
  }
}
