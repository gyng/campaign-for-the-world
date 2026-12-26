import type { Day, SeaEvent } from "../sea/day.ts";
import { PROTOTYPE, SAYS, newsOf } from "./narrows.ts";

export const clock = (minutes: number) =>
  [Math.floor(minutes / 60) % 24, Math.floor(minutes % 60)].map((n) => String(n).padStart(2, "0")).join(":");
export const number = (n: number) => Math.round(n).toLocaleString("en-GB");
export function arrival(day: Day) {
  const { passage: p, catalog, decks, hud } = day;
  const q = catalog.squadrons[0],
    base = decks[q.deck];
  const seconds = Math.hypot(p[8] - base.x, p[9] - base.y) / catalog.aircraft[q.aircraft].speed;
  return clock(hud.minutes + (p[7] - hud.tick + seconds) / 60);
}
function reports(day: Day, e: SeaEvent): ReturnType<typeof newsOf> {
  if (e.side !== 0) return null;
  const ship = (id: number) => day.catalog.ships[id].name;
  switch (e.what) {
    case "landing":
      return { text: "Landing reported at Kuantan", tone: "plain" };
    case "checked":
      return { text: "No landing at Kuantan", tone: "plain" };
    case "rain":
      return { text: "Into the rain", tone: "plain" };
    case "lostSight":
      return { text: "The shadower has lost us", tone: "plain" };
    case "shadow":
      return { text: "Shadowing aircraft sighted", tone: "bad" };
    case "signal":
      return { text: "Buffaloes due about " + arrival(day), tone: "plain" };
    case "rescue":
      return { text: ship(e.b) + " sent to " + ship(e.a), tone: "plain" };
    case "recovered":
      return { text: ship(e.a) + " · " + number(e.b) + " picked up", tone: "plain" };
    case "turned":
      return { text: "The staff turn the ships", tone: "plain" };
    case "parted":
      return { text: day.catalog.groups[e.a].name + " leaves the force", tone: "plain" };
    default:
      return newsOf(day, e);
  }
}

export const BATTLES = [
  {
    shelf: PROTOTYPE,
    save: "africa.sea",
    says: SAYS,
    news: newsOf,
    aim: "Bring the convoy to Malta",
    goal: "To Malta",
    cargo: true,
    course: true,
    carriers: true,
    night: true,
    short: {} as Record<string, string>,
    individual: false,
    signal: null,
    choices: [],
    source: null,
    voices: null,
    win: (day: Day) => day.hud.through > 30000,
  },
  {
    shelf: {
      key: "forcez",
      name: "Force Z",
      year: "1941, 26 min",
      shelf: "At sea",
      tag: "Prototype",
      line: "Bring Prince of Wales and Repulse back to Singapore.",
    },
    save: "africa.sea.forcez",
    aim: "Bring both ships home",
    goal: "To Singapore",
    news: reports,
    cargo: false,
    course: true,
    carriers: false,
    night: false,
    short: { wales: "P. of Wales" } as Record<string, string>,
    individual: true,
    signal: {
      group: 0,
      window: [34 * 60 + 15, 36 * 60],
      label: "Break silence",
      mark: "Buffalo patrol",
      tip: "Send your position to Singapore. The enemy may hear it.",
    },
    choices: [
      {
        op: "retire" as const,
        flag: 10,
        todo: "Decide whether to turn back",
        title: "Three floatplanes sighted",
        yes: "Turn back",
        no: "Go on",
        first: true,
      },
      {
        op: "direct" as const,
        flag: 11,
        todo: "Decide whether to check Kuantan",
        title: "Landing reported at Kuantan",
        yes: "Straight home",
        no: "Kuantan",
        first: false,
      },
    ],
    voices: {
      calls: ["torpedoes", "raid", "high", "low", "behind", "submarine"],
      pilots: ["low", "dive", "fire", "lost", "chase"],
      range: 65,
    },
    source: "https://ibiblio.org/hyperwar/UN/UK/RN/BS-14_POW%2BRepulse/index.html",
    win: null,
    says: {
      ...SAYS,
      title: "Force Z",
      when: "Off Malaya",
      brief:
        "Three floatplanes have sighted the force. Bring Prince of Wales and Repulse home to Singapore. Fighters ashore need your position.",
      about: [
        "Go on towards Singora or turn back now. A later report may call for a detour.",
        "Break silence once to call ten Buffaloes. Allow 28 minutes plus flying time. They fly to the position you send, even if you move away. The enemy may hear you.",
        "Drag the course arrow into grey squalls to shake off scouts and spoil bombing. Your fighters and lookouts see less there too.",
        "Drag the shield towards a raid. Destroyers take time to move.",
        "Tap a capital ship, then turn along the nearest approaching torpedo tracks. Give the other ship her own order.",
        "The water line shows flooding. A destroyer standing by can help the pumps. A destroyer picking up survivors must reach the wreck first.",
        "The clock slows near danger. Press Space to pause.",
      ],
      coast: "Go on alone",
      coastTip: "Leave the screen and make for home by the coast.",
      tow: "Stand by",
      over: () => "Return to Singapore",
      landed: "men home",
      count: "ships home",
      sources: "Admiralty, Battle Summary 14",
      record:
        "In 1941 the force checked Kuantan. Both capital ships sank and three destroyers rescued 2,081 men.",
      fate: { ...SAYS.fate, through: "home" },
      results: (day: Day) => [
        number(day.passage[0]) + " capital ships home",
        number(day.passage[1]) + " destroyers home",
        number(day.ships.reduce((n, s) => n + day.crew(s.id).aboard, 0)) + " picked up",
        day.passage[4] ? "Kuantan checked" : "Kuantan unchecked",
      ],
    },
  },
];
