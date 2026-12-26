// The open sea through the door of the page: a save comes out the same, orders reach the sim, and the page has a name and a model
// for everything that sails and flies.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bearing, nameOf, newsOf } from "../../web/src/data/narrows.ts";
import { Day } from "../../web/src/sea/day.ts";
import { isSea } from "../../web/src/sea/link.ts";

import { aim, lines, tasks, nearest } from "../../web/src/sea/tasks.ts";
import { Talk } from "../../web/src/sea/talk.ts";
import { BATTLES } from "../../web/src/data/battles.ts";
import { PILOTS } from "../../web/src/data/sound.ts";

const bytes = readFileSync(new URL("../../web/public/africa.wasm", import.meta.url));

test("a save played again is the same day", async () => {
  const day = await Day.from(bytes);
  day.begin(11);
  const g = day.lead;
  day.run(500);
  assert.ok(day.order("course", g.id));
  assert.ok(day.place("mark", g.id, g.x + 12, g.y + 4));
  day.run(5200);
  assert.ok(day.head("turn", g.id, 0, 1));
  assert.ok(day.head("screen", g.id, 1, 0, 0.8));
  day.run(4000);
  const { save } = day;
  assert.equal(save.orders.length, 4);
  assert.equal(save.digest, 1623060174); // Before squalls.
  assert.deepEqual(day.squalls, []);
  const other = await Day.from(bytes);
  assert.ok(other.resume(JSON.parse(JSON.stringify(save))));
  assert.deepEqual(other.ships, day.ships);
  // Both go on in the same way, and a save that does not fit is found out.
  day.run(3000);
  other.run(3000);
  assert.equal(other.digest(), day.digest());
  assert.ok(!other.resume({ ...save, seed: 12 }));
});
test("smoke is laid once at a time and shows on the page", async () => {
  const day = await Day.from(bytes);
  day.begin(2);
  day.run(60);
  const { pots } = day.hud;
  assert.ok(day.head("smoke", day.lead.id, 0, 1));
  assert.equal(day.hud.pots, pots - 1);
  assert.equal(day.hud.walls.length, 1);
  assert.ok(day.hud.walls[0].from[1] > day.lead.my);
  assert.ok(!day.head("smoke", day.lead.id, 0, 1));
  day.run(500);
  assert.equal(day.hud.walls.length, 0);
});
test("an order that makes no sense is refused and not written down", async () => {
  const day = await Day.from(bytes);
  day.begin(1);
  const was = day.digest();
  assert.ok(!day.order("raid", 0, 99, 1));
  assert.ok(!day.order("tow", 3));
  assert.ok(!day.head("turn", 99, 1, 0));
  // Tunis is no place for a ship.
  assert.ok(!day.place("mark", day.lead.id, 350, 330));
  assert.equal(day.digest(), was);
  assert.equal(day.save.orders.length, 0);
});
test("every event of a day has words that fit", async () => {
  const day = await Day.from(bytes);
  day.begin(4);
  const said = new Set();
  day.onEvent = (e) => {
    const n = newsOf(day, e);
    if (n) said.add(n.text);
    for (const c of day.contacts) said.add(nameOf(day, c));
  };
  while (!day.hud.over) day.run(40);
  assert.ok(said.size > 20);
  for (const text of said) assert.ok(!/undefined|NaN|null|-1/.test(text), text);
  assert.ok(day.hud.through + day.hud.behind > 0);
});
test("words and links", () => {
  assert.equal(bearing(1, 0), "east");
  assert.equal(bearing(-1, 1), "south-west");
  assert.equal(bearing(0, -1), "north");
  assert.ok(isSea("?campaign=pedestal"));
  assert.ok(!isSea("?campaign=gazala"));
});

test("a second sea battle has its own orders and replay", async () => {
  assert.ok(isSea("?campaign=forcez"));
  const day = await Day.from(bytes, 1);
  day.begin(7);
  assert.equal(day.catalog.name, "Force Z");
  assert.equal(day.catalog.from, "1941-12-09");
  assert.equal(day.hud.minutes, 1060);
  assert.ok(day.order("retire", 0));
  assert.ok(!day.order("start", 0));
  day.run(22000);
  assert.ok(day.order("direct", 0));
  day.run(36700);
  assert.ok(day.order("signal", 0));
  day.run(2400);
  const other = await Day.from(bytes, 1);
  assert.ok(other.resume(day.save));
  assert.deepEqual(other.passage, day.passage);
  assert.ok(!(await Day.from(bytes)).resume(day.save));
});

test("a second sweep can find the ships by a signal, or miss them", async () => {
  const day = await Day.from(bytes, 1);
  const events = [];
  day.onEvent = (e) => events.push(e);
  const sweep = (seed, call) => {
    events.length = 0;
    day.begin(seed);
    day.run(60000); // 10:20
    assert.ok(!events.some((e) => e.what === "shadow"));
    if (call) assert.ok(day.order("signal", 0));
    day.run(15000);
    return events.find((e) => e.what === "shadow")?.tick;
  };
  assert.equal(sweep(6, false), undefined);
  assert.ok(!events.some((e) => e.what === "attack" || e.what === "started"));
  assert.equal(sweep(6, true), 62400);
  assert.ok(events.some((e) => e.what === "started"));
  assert.equal(sweep(9, false), 62400);
  assert.ok(events.some((e) => e.what === "attack"));
  assert.ok(!events.some((e) => e.what === "started"));
});

test("a visible wake can be chosen by one ship and replayed", async () => {
  const day = await Day.from(bytes, 1);
  day.begin(7);
  day.order("staff", 0);
  assert.ok(!day.order("helm", 0, 0));
  day.run(63500);
  while (!day.fish.length && day.hud.tick < 74000 && !day.hud.over) day.run(10);
  assert.ok(day.fish.length);
  assert.ok(day.order("helm", 0, day.fish[0].id));
  assert.equal(day.passage[15], day.hud.tick + 300);
  assert.equal(day.passage[19], 0);
  day.run(150000);
  assert.ok(day.hud.over);
  assert.equal(day.passage[4], 1);
  assert.equal(day.hud.score, day.passage[0]);
  assert.ok(day.ships.every((s) => s.fate === "through" || s.fate === "sunk"));
  const replay = await Day.from(bytes, 1);
  assert.ok(replay.resume(day.save));
  assert.deepEqual(replay.passage, day.passage);
});

test("the ships and aircraft of the second battle have complete models", async () => {
  const { SEA_PLANES, SEA_SHIPS } = await import("../../web/src/render/models/pedestal.ts");
  const day = await Day.from(bytes, 1);
  day.begin(1);
  for (const { model } of [...day.catalog.classes, ...day.catalog.aircraft]) {
    const geometry = SEA_SHIPS[model] ?? SEA_PLANES[model];
    assert.ok(geometry, model);
    for (const name of ["position", "normal", "color"]) {
      const attribute = geometry.getAttribute(name);
      assert.ok(attribute.count > 0 && attribute.array.every(Number.isFinite), model);
    }
  }
});

test("the most pressing three jobs stay live until answered or past", async () => {
  const day = await Day.from(bytes);
  day.begin(7);
  assert.equal(aim(day).label, "96,400 t");
  const g = day.lead;
  const c = {
    sort: "raid",
    level: 3,
    high: 0.1,
    x: g.mx,
    y: g.my - 10,
    wx: 0,
    wy: 1,
    id: 45,
    of: 42,
    row: 0,
    count: 9,
  };
  day.contacts = [c];
  g.seats = 4;
  g.tight = 0;
  day.flights[0].stand = "ready";
  day.flights[0].rounds = 1;
  const first = tasks(day);
  assert.deepEqual(
    first.map((t) => t.op),
    ["raid", "screen"],
  );
  assert.equal(first[1].title, "Destroyers to the north");
  g.comb = [1, 0];
  g.turn = 0;
  day.ships[0].asks = 60;
  const next = lines(tasks(day), first, 4);
  assert.deepEqual(
    next.map((t) => t.op),
    ["turn", "ship", "raid"],
  );
  g.turn = 20;
  g.tx = 1;
  g.ty = 0;
  day.ships[0].asks = 0;
  day.contacts = [];
  const done = lines(tasks(day), next, 5);
  assert.ok(done.length === 3 && done.every((t) => t.done === 5));
  assert.deepEqual(lines([], done, 9), []);
  day.hud.star = null;
  day.hud.gloom = 1;
  day.hud.shells = 2;
  day.contacts = [{ ...c, sort: "boat" }];
  assert.equal(tasks(day)[0].op, "star");
  day.hud.star = { left: 4 };
  assert.ok(!tasks(day).some((t) => t.op === "star"));
});
test("helm chooses the nearest closing track and ticks separately", async () => {
  const day = await Day.from(bytes, 1);
  day.begin(7);
  assert.equal(tasks(day)[0].op, "choice");
  assert.deepEqual(tasks(day, new Set(["retire"])), []);
  const s = day.ships[0];
  const f = { x: s.x - 2, y: s.y, wx: 1, wy: 0, id: 12, side: 1, left: 1 };
  day.fish = [{ ...f, x: s.x - 3, id: 13 }, f, { ...f, x: s.x - 1, id: 14, wx: -1 }];
  assert.equal(nearest(day, s).id, 12);
  const before = tasks(day);
  assert.equal(before[0].op, "helm");
  day.passage[15] = 300;
  assert.ok(lines(tasks(day), before, 2).some((t) => t.id === "helm0" && t.done === 2));
  assert.equal(aim(day).label, "3,431 men · 6 ships");
});
test("shore voices exclude convoy and Malta calls and only speak on station", async () => {
  const day = await Day.from(bytes, 1);
  day.begin(7);
  const spoken = [];
  const talk = new Talk(day, async (file) => {
    spoken.push(file);
    return 0;
  });
  const rules = BATTLES[1].voices;
  const recordings = JSON.parse(readFileSync("art/sfx/outside.json", "utf8"));
  for (const file of [
    ...rules.calls.map((k) => k + ".webm"),
    ...PILOTS.filter((p) => rules.pilots.includes(p.when)).map((p) => p.file),
  ])
    assert.doesNotMatch(recordings["calls/" + file].words, /convoy|malta|eighty.eights/i);
  const toll = { what: "toll", side: 0, b: 100 };
  talk.hear({ what: "through", side: 0 });
  talk.hear(toll);
  talk.update(1, false);
  assert.deepEqual(spoken, []);
  day.run(60000);
  assert.ok(day.order("signal", 0));
  assert.ok(!tasks(day).some((t) => t.op === "signal"));
  assert.match(BATTLES[1].news(day, { what: "signal", side: 0 }).text, /due about 11:/);
  day.run(1900);
  const f = day.flights[0];
  assert.equal(f.stand, "air");
  talk.hear(toll);
  talk.update(1, false);
  assert.deepEqual(spoken, []);
  [f.x, f.y] = day.passage.slice(8, 10);
  talk.hear(toll);
  talk.update(1, false);
  assert.deepEqual(spoken, ["fire-p2-1.webm"]);
  await Promise.resolve();
  await Promise.resolve();
  talk.hear({ what: "downed", side: 0, a: f.id });
  f.task = "home";
  talk.update(4, false);
  assert.equal(spoken.length, 1);
});

test("Force Z can draw a detour through moving rain and replay it", async () => {
  const day = await Day.from(bytes, 1);
  day.begin(74);
  day.run(2500);
  assert.ok(!day.ships[0].rain);
  day.begin(74);
  const reports = [];
  day.onEvent = (e) => {
    if (e.what === "rain" || e.what === "lostSight") reports.push(BATTLES[1].news(day, e).text);
  };
  assert.ok(day.hud.cloud > 0.8);
  const { id, x, y, course } = day.lead;
  assert.ok(day.order("course", id));
  assert.ok(day.place("mark", id, x - 10, y + 5));
  assert.deepEqual(day.lead.course.slice(1), course);
  const [cell] = day.squalls;
  day.run(1);
  assert.ok(Math.abs(day.squalls[0].x - cell.x - cell.wx) < 0.0001);
  assert.ok(Math.abs(day.squalls[0].y - cell.y - cell.wy) < 0.0001);
  day.run(2499);
  assert.ok(day.ships[0].rain);
  assert.deepEqual(reports, ["Into the rain", "The shadower has lost us"]);
  const other = await Day.from(bytes, 1);
  assert.ok(other.resume(day.save));
  assert.deepEqual(day.squalls, other.squalls);
  day.run(57500);
  assert.ok(day.hud.cloud < 0.4);
  assert.ok(day.squalls.length < 5);
});
