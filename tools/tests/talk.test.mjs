import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { CALLS, PILOTS } from "../../web/src/data/sound.ts";
import { Talk, bearing } from "../../web/src/sea/talk.ts";

const lead = { fx: 1, fy: 0, mx: 0, my: 0 };
const flight = { id: 1, side: 0, stand: "air", task: "patrol", dives: false, fights: false, x: 0, y: 0 };
const sea = (more = {}) => ({
  lead,
  contacts: [],
  flights: [flight],
  raiders: [],
  fish: [],
  catalog: { aircraft: [{ name: "Ju 88", arm: "bomb" }] },
  ...more,
});
/** Plays some seconds and gives back what was said. */
async function after(day, events, seconds = 6) {
  const said = [];
  const talk = new Talk(day, async (file) => (said.push(file), 1));
  for (const e of events) talk.hear({ side: 0, ...e });
  for (let t = 0; t < seconds; t += 0.1) {
    talk.update(0.1, false);
    await new Promise((r) => setImmediate(r));
  }
  return said;
}

test("every voice at sea has its file", () => {
  for (const { file } of [...Object.values(CALLS), ...PILOTS])
    assert.ok(existsSync(`web/public/calls/${file}`), file);
});

test("a bearing is counted from the bow, left below zero", () => {
  // The numbers go down to the south, so north of a ship that sails east is its left.
  assert.equal(Math.round(bearing(lead, 5, -5)), -45);
  assert.equal(Math.round(bearing(lead, 5, 5)), 45);
});

test("words with a direction are only said when they are true", async () => {
  const boat = (x, y) => ({ id: 3, sort: "boat", x, y, harmless: false });
  const hear = (c) => after(sea({ contacts: [c] }), [{ what: "contact", a: 3 }]);
  assert.deepEqual(await hear(boat(9, 1)), ["boats.webm"]);
  assert.deepEqual(await hear(boat(-9, 1)), []);
});

test("a warning goes before a pilot, and nobody talks at once", async () => {
  const said = await after(sea(), [{ what: "toll", b: 100 }, { what: "torpedoes" }]);
  assert.deepEqual(said, ["torpedoes.webm", "fire-p2-1.webm"]);
});

test("the same warning is not repeated at once", async () => {
  const torpedoes = { what: "torpedoes" };
  assert.deepEqual(await after(sea(), [torpedoes, torpedoes]), ["torpedoes.webm"]);
});

test("idle talk waits for a quiet sea and for aircraft in the air", async () => {
  assert.ok((await after(sea(), [], 200)).some((f) => f.startsWith("idle")));
  assert.deepEqual(await after(sea({ flights: [] }), [], 200), []);
  assert.deepEqual(await after(sea({ fish: [{}] }), [], 200), []);
});
