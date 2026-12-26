import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "smol-toml";
import { level, limitOf, report, shortShip, trendOf } from "../../web/src/sea/damage.ts";
import { hulls, planes, raiders } from "../../web/src/data/tracks.ts";
import { AIRCRAFT, SHIPS, trackSign } from "../../web/src/render/tracks.ts";

test("Water rises in steps and even a small leak shows", () => {
  assert.deepEqual([0, 0.001, 0.39, 0.41, 1.2].map(level), [0, 0.05, 0.4, 0.4, 1]);
});

test("The mark follows the day, the coast and the destroyer", () => {
  const harm = { lost: 0.51, saved: 0.73, strained: 0.38 };
  assert.equal(limitOf(harm, false, false), harm.lost);
  assert.equal(limitOf(harm, true, false), harm.strained);
  for (const coast of [false, true]) assert.equal(limitOf(harm, coast, true), harm.saved);
});

test("The arrow compares unrounded levels and vanishes when dry or steady", () => {
  assert.equal(trendOf(0.4, 0.401), 1);
  assert.equal(trendOf(0.4, 0.399), -1);
  assert.equal(trendOf(0.4, 0.4), 0);
  assert.equal(trendOf(0.4, 0), 0);
});

test("A short name keeps whole words and the report keeps the facts", () => {
  const s = { fate: "behind", fire: 0.1, flood: 0.4, knots: 12.7 };
  assert.equal(shortShip("Melbourne Star"), "Melbourne");
  assert.deepEqual(report(s, "Ohio", "tanker", "Penn", -1), [
    "Ohio, tanker",
    "On fire",
    "40% flooded, crew is winning",
    "Towed by Penn",
    "13 knots",
  ]);
  assert.equal(report(s, "Ohio", "tanker", undefined, 1)[2], "40% flooded, crew is losing");
  assert.deepEqual(report({ ...s, fate: "sunk" }, "Ohio", "tanker", undefined, 0), ["Ohio, tanker", "Sunk"]);
});

test("Pedestal has recognition and NATO signs for every craft", () => {
  const data = (file) =>
    parse(readFileSync(new URL("../../data/pedestal/" + file + ".toml", import.meta.url), "utf8"));
  const { ship, aircraft } = data("forces");
  const { submarine, boats } = data("day");
  for (const [key, row] of Object.entries({ ...ship, ...submarine, ...boats })) {
    const craft = hulls.commonwealth[key] ?? hulls.commonwealth[row.class] ?? raiders.ships[row.name];
    assert.ok(SHIPS[craft], key);
    assert.ok(trackSign({ symbol: "ships", craft }, "nato").frame);
  }
  for (const { name } of Object.values(aircraft)) {
    const craft = planes.commonwealth[name] ?? raiders.planes[name];
    assert.ok(AIRCRAFT[craft], name);
    assert.ok(trackSign({ symbol: "plane", craft }, "nato").frame);
  }
});
