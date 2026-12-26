// Whatever the war says has happened can be seen where it did, or there is a reason here why not. The page draws the state of
// the war and not its events, so without this nobody would notice what is missing.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Aftermath, BLOWS } from "../../web/src/render/aftermath.ts";
import { Core } from "../../web/src/sim/core.ts";

/** Events that `render/aftermath.ts` has nothing for. */
const ELSEWHERE = {
  town: "the flag changes, and a ring runs out from it",
  arrived: "the unit is on the map",
  round: "guns fire in render/combat.ts while the fight lasts",
  retreat: "an arrow from where they were, in render/overlay.ts",
  destroyed: "their vehicles burn, in Army.place",
  surrendered: "the unit is gone, and prisoners stand there",
  dumpTaken: "the tent and the sign of the dump change sides",
  dumpFounded: "crates and a tent, in render/places.ts",
  weather: "clouds, rain and storm",
  noFuel: "only news, and a sign over the unit",
  noAmmo: "only news, and a sign over the unit",
  noWater: "only news, and a sign over the unit",
  noPasta: "only news, and a sign over the unit",
  noFood: "only news, and a sign over the unit",
  wavering: "only news, and a sign over the unit",
  over: "the end of the war has a page of its own",
  left: "the unit is gone",
  rearmed: "the unit has its new tanks",
  workDone: "mines, forts and dummies are drawn as things of the map",
  falseMines: "nothing blows up, and the ring of the field goes",
  freed: "the prisoners are gone",
  trained: "only news",
  fleet: "the ships come and fire, in render/fleet.ts",
  scouted: "only news: what is known of the unit is on its counter",
  unmasked: "the canvas tanks are gone",
  well: "a mark on the well, in render/overlay.ts",
  seaFight: "the squadrons fire at each other, in render/fleet.ts",
  robbed: "goods are carried off by night, and nothing burns",
  happened: "only news: each is about something else",
  flownIn: "the helicopters that bring them, in render/helis.ts",
  jammed: "only news: the gun is silent",
  quit: "the animals run, in Army.scare",
};

const { catalog } = await Core.from(
  readFileSync(new URL("../../web/public/africa.wasm", import.meta.url)),
  0,
);

test("every event can be seen, or has a reason why not", () => {
  const known = { ...BLOWS, ...ELSEWHERE };
  const { events } = catalog;
  assert.deepEqual(
    events.filter((e) => !known[e]),
    [],
    "give it a row in BLOWS of web/src/render/aftermath.ts, or a reason in this test",
  );
  assert.deepEqual(
    Object.keys(known).filter((e) => !events.includes(e)),
    [],
    "the sim has no such event",
  );
  assert.deepEqual(
    Object.keys(BLOWS).filter((e) => ELSEWHERE[e]),
    [],
  );
});

/** A page without a picture, which notes what it is asked to draw. */
function stage() {
  const drawn = [];
  const note =
    (what, back) =>
    (...args) => {
      drawn.push(what);
      return typeof back === "function" ? back(...args) : back;
    };
  const at = { x: 5, z: 5 };
  const unit = { id: 3, side: 1, ...at };
  const matrix = { elements: Array(16).fill(5) };
  const session = {
    hud: { tick: 10 },
    towns: [{ ...at, rubble: 0 }],
    things: [],
    catalog: { things: ["broken"] },
    scene: { from: "1941-11-18" },
    theatre: { key: "africa", nations: ["german", "commonwealth"] },
    units: new Map([[3, unit]]),
    airfields: [{ hex: 7, side: 0 }],
  };
  Object.assign(session.hud, { stage: 0, part: 0 });
  const combat = { burst: note("burst"), puff: note("puff"), raid: { busy: false } };
  // The bombs hit at once.
  combat.raid.begin = note("raid", (...args) => args.at(-1)());
  const army = {
    combat,
    close: true,
    scale: 1,
    middle: () => at,
    strand: note("lorry", () => [at]),
    wreckAt: note("wreck"),
  };
  const flights = { apron: () => [5, 5], parked: () => matrix };
  const convoys = { bays: new Map([[0, [6, 5]]]), sink: note("freighter"), fleet: { sink: note("ship") } };
  const helis = { lose: note("helicopter") };
  const fx = { add: note("smoke") };
  const page = new Aftermath(session, { height: () => 1 }, fx, army, flights, convoys, helis);
  /** So many seconds, as the page passes them. */
  const pass = (seconds, dt = 0.05) => {
    for (let t = 0; t < seconds; t += 0.05) page.update(dt, 12, at);
  };
  pass(0.05);
  return { page, drawn, pass, session, army };
}
const event = (type, more) => ({ type, x: 5, z: 5, a: 0, b: 0, hex: 7, ...more });
/** What tells the page to show something, where it is not zero. */
const MORE = { raid: { b: 1 }, bombed: { a: 3 }, ships: { a: 900, b: 100 }, fieldLost: { a: 30 } };

test("each of them draws something, and nothing while the war stands still", () => {
  for (const type of Object.keys(BLOWS)) {
    const { page, drawn, pass } = stage();
    page.show(event(type, MORE[type]));
    const at = drawn.length;
    pass(3, 0);
    assert.equal(drawn.length, at, `${type} goes on in a pause`);
    pass(3);
    assert.ok(drawn.length, `${type} draws nothing`);
  }
});

test("one raid is not shown twice, and another war begins without it", () => {
  const { page, drawn, pass } = stage();
  for (let i = 0; i < 5; i++) page.show(event("fieldHit"));
  assert.equal(drawn.filter((d) => d === "raid").length, 1);
  page.reset();
  drawn.length = 0;
  pass(3);
  assert.deepEqual(drawn, []);
});

test("a flood of news at full speed stays cheap", () => {
  const { page, drawn, pass } = stage();
  for (let i = 0; i < 500; i++) page.show(event("dumpBlown"));
  pass(0.05);
  assert.ok(drawn.length < 100 * 5, `${drawn.length} drawn in one frame`);
});

test("a bridge that is blown and houses that come down are found without an event", () => {
  const { drawn, pass, session } = stage();
  session.things = [{ kind: 0, hex: 9, x: 5, z: 5 }];
  pass(1);
  assert.ok(drawn.includes("burst"));
  drawn.length = 0;
  pass(20);
  drawn.length = 0;
  session.towns[0].rubble = 0.3;
  pass(1);
  assert.ok(drawn.includes("smoke"));
});
