import assert from "node:assert/strict";
import { test } from "node:test";
import { look, wrong } from "../soundmanifest.mjs";

test("the manifest says where every sound comes from", () =>
  assert.deepEqual(wrong(), [], "run node tools/soundmanifest.mjs"));

test("a mixed sound names the sounds it borrows", () => {
  const { files } = look();
  assert.ok(files["sfx/missile-1.webm"].from.some((f) => f.startsWith("pak")));
});
