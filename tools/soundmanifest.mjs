// Where every sound in the game comes from: writes art/sfx/manifest.json.
//   node tools/soundmanifest.mjs          after any change to a sound
//   node tools/soundmanifest.mjs check    says what the manifest does not know, or knows wrongly
// The facts come from the recipes: cues.json, barks.json and traffic.json, and for takes made elsewhere outside.json.
// What nobody wrote down is null. It is never guessed.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { BARKS } from "../web/src/data/barks.ts";
import { TRAFFIC } from "../web/src/data/traffic.ts";

const FILE = "art/sfx/manifest.json";
const json = (path, or) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : or);
const { cues, dry, bed } = json("art/sfx/cues.json");
const { voices, model, how, retake } = json("art/sfx/barks.json");
const traffic = json("art/sfx/traffic.json");
/** Takes that no tool of ours made: `{ "sfx/name.webm": { maker, tool, … } }`. */
const outside = json("art/sfx/outside.json", {});

/** The day each file came into the repository. */
function days() {
  const log = ["log", "--reverse", "--diff-filter=A", "--format=@%as", "--name-only", "--", "web/public"];
  const out = {};
  let day = null;
  for (const line of execFileSync("git", log, { encoding: "utf8", maxBuffer: 1e8 }).split("\n"))
    if (line.startsWith("@")) day = line.slice(1);
    else if (line) out[line.replace("web/public/", "")] ??= day;
  return out;
}

/** Every cue that a mixed sound borrows from, however deep it is in the recipe. */
const borrowed = (part) =>
  Array.isArray(part)
    ? part.flatMap(borrowed)
    : part && typeof part === "object"
      ? [...(typeof part.use === "string" ? [part.use] : []), ...Object.values(part).flatMap(borrowed)]
      : [];

function sfx(name) {
  const id = name in cues ? name : name.replace(/-\d+$/, "");
  const cue = cues[id];
  if (!cue) return null;
  if (cue.make || cue.from) {
    const from = [...new Set([...borrowed(cue.make), ...[cue.from ?? []].flat()])];
    return {
      cue: id,
      maker: "This project",
      tool: "tools/foley.mjs",
      from,
      // The takes it borrows were generated. Noise from ffmpeg was not.
      ai: from.length ? "in part" : false,
      edits: "Put together from other takes and noise, cut and levelled",
    };
  }
  return {
    cue: id,
    maker: "ElevenLabs",
    tool: "Sound effects",
    prompt: cue.bare ? cue.text : `${cue.text} ${cue.loop ? bed : dry}`,
    ai: true,
    edits: cue.loop ? "Takes laid over each other, looped, levelled" : "Cut and levelled",
  };
}

function spoken(folder, name) {
  const [, voice, situation, n] = /^(\w+)-(\w+)-(\d+)$/.exec(name) ?? [];
  const words = (folder === "barks" ? BARKS : TRAFFIC)[voice]?.[situation]?.[n - 1]?.[0];
  if (!words) return null;
  const v = voices[voice];
  const plan = folder === "barks" ? { how, retake } : traffic;
  return {
    maker: "ElevenLabs",
    tool: "Text to speech",
    model,
    words,
    direction: plan.how[situation] ?? null,
    take: plan.retake?.[name] ?? 1,
    voice: {
      name: voice,
      id: v.stock ?? v.id,
      kind: v.stock ? "stock" : "designed",
      design: v.design ?? null,
    },
    ai: true,
    edits: folder === "barks" ? "Trimmed, treated as radio or open air, levelled" : "Trimmed and levelled",
  };
}

const sha = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

/** What the manifest should say now. `unknown` lists files that no recipe explains. */
export function look() {
  const added = days();
  const files = {};
  const unknown = [];
  for (const folder of ["sfx", "barks", "traffic", "calls"]) {
    if (!existsSync(`web/public/${folder}`)) continue;
    for (const f of readdirSync(`web/public/${folder}`).sort()) {
      const key = `${folder}/${f}`;
      const name = f.replace(/\.\w+$/, "");
      const facts =
        outside[key] ?? (folder === "sfx" ? sfx(name) : folder === "calls" ? null : spoken(folder, name));
      if (!facts) unknown.push(key);
      files[key] = { ...facts, added: added[key] ?? null, sha256: sha(`web/public/${key}`) };
    }
  }
  return { files, unknown };
}

/** Everything that is wrong with the manifest, in words. The day a file was added is only known once it is committed. */
export function wrong() {
  const { files, unknown } = look();
  const said = json(FILE, { files: {} }).files;
  const plain = (row) => JSON.stringify({ ...row, added: null });
  return [
    ...unknown.map((f) => `${f}: nothing says where it comes from`),
    ...Object.keys(files)
      .filter((f) => !said[f])
      .map((f) => `${f}: not in the manifest`),
    ...Object.keys(files)
      .filter((f) => said[f] && plain(said[f]) !== plain(files[f]))
      .map((f) => `${f}: changed since the manifest was written`),
    ...Object.keys(said)
      .filter((f) => !files[f])
      .map((f) => `${f}: in the manifest, but there is no such file`),
    ...Object.keys(outside)
      .filter((f) => !files[f])
      .map((f) => `${f}: in outside.json, but there is no such file`),
  ];
}

if (process.argv[1]?.endsWith("soundmanifest.mjs")) {
  if (process.argv[2] !== "check") {
    const { files } = look();
    const head = "Written by tools/soundmanifest.mjs. Null means that nobody wrote it down.";
    writeFileSync(FILE, `${JSON.stringify({ about: head, files }, null, 1)}\n`);
  }
  const bad = wrong();
  console.log(
    bad.length ? bad.join("\n") : `${Object.keys(json(FILE).files).length} sounds, all accounted for`,
  );
  process.exit(bad.length ? 1 : 0);
}
