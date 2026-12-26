// The open sea through the door of the page: a save comes out the same, orders reach the sim, and the page has a name and a model
// for everything that sails and flies.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bearing, nameOf, newsOf } from "../../web/src/data/narrows.ts";
import { Day } from "../../web/src/sea/day.ts";
import { isSea } from "../../web/src/sea/link.ts";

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
