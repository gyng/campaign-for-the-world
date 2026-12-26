// Spoken lines: what units answer, from web/src/data/barks.ts, and with `traffic` as the first word what they
// tell each other, from web/src/data/traffic.ts. The voices are in art/sfx/barks.json.
//   node tools/barks.mjs                   lists what is missing
//   node tools/barks.mjs design            designs the voices that have no id yet, with three previews each
//   node tools/barks.mjs keep de1 2        saves preview 2 as the voice, which takes one of the account's voice slots
//   node tools/barks.mjs render [id…]      buys missing lines (needs ELEVENLABS_API_KEY)
//   node tools/barks.mjs check             writes down what a listener hears, and lists what differs
//   node tools/barks.mjs pack [id…]        trims, treats and levels them into web/public/barks
//   node tools/barks.mjs traffic render    any of these but design and keep, for web/public/traffic. Those stay clean:
//                                          the game itself puts them on the air
// An id is voice-situation-number, or the start of one. A line is bought again only when its words change, or
// when its number under "retake" in barks.json goes up.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { BARKS } from "../web/src/data/barks.ts";
import { TRAFFIC } from "../web/src/data/traffic.ts";
import {
  FLOOR,
  RATE,
  amp,
  api,
  asked,
  buy,
  bytes,
  db,
  ff,
  left,
  loudness,
  peak,
  raw,
  samples,
} from "./audio.mjs";

const words = process.argv.slice(2);
const traffic = words[0] === "traffic";
if (traffic) words.shift();
const [mode = "list", ...only] = words;
const SCRIPT = traffic ? TRAFFIC : BARKS;
const PLAN = "art/sfx/barks.json";
const RAW = `art/sfx/${traffic ? "traffic" : "barks"}`;
const OUT = `web/public/${traffic ? "traffic" : "barks"}`;
/** All that this may cost. */
const BUDGET = traffic ? 16_000 : 20_000;
const [LEVEL, TOP, SHAVE] = [-18, -2, 6];
/** Shouted across the sand. Everything else comes over the wireless. */
const OPEN = ["attack", "contact", "fight", "winning", "losses", "retreat"];
const plan = JSON.parse(readFileSync(PLAN, "utf8"));
const { how, retake } = traffic ? JSON.parse(readFileSync("art/sfx/traffic.json", "utf8")) : plan;
mkdirSync(RAW, { recursive: true });

const LEDGER = `${RAW}/spent.json`;
const spent = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, "utf8")) : {};
const total = () => Object.values(spent).reduce((s, v) => s + v, 0);
function spend(what, cost) {
  spent[what] = cost;
  writeFileSync(LEDGER, JSON.stringify(spent, null, 1));
  if (total() > BUDGET - 200) throw Error("Stopped at the budget");
}

/** The voices in officers.ts were made elsewhere, and are never bought here. */
const lines = Object.entries(SCRIPT)
  .filter(([voice]) => plan.voices[voice])
  .flatMap(([voice, script]) =>
    Object.entries(script).flatMap(([situation, list]) =>
      list.map(([text], i) => {
        const id = `${voice}-${situation}-${i + 1}`;
        const take = retake[id] ?? 1;
        const hash = createHash("sha256").update(`${voice}|${text}|${take}`).digest("hex").slice(0, 8);
        return { id, voice, situation, text, take, file: `${RAW}/${id}.${hash}.mp3` };
      }),
    ),
  )
  .filter((l) => !only.length || only.some((o) => l.id.startsWith(o)));
const missing = lines.filter((l) => !existsSync(l.file) && !existsSync(asked(l.file)));

async function design() {
  mkdirSync(`${RAW}/voices`, { recursive: true });
  for (const [name, v] of Object.entries(plan.voices)) {
    if (v.stock || v.id || existsSync(`${RAW}/voices/${name}-1.txt`) || (only.length && !only.includes(name)))
      continue;
    // Its own calmer lines are the best audition.
    const text = ["picked", "move", "rest", "again"]
      .flatMap((s) => BARKS[name][s].map(([t]) => t))
      .join(" ")
      .slice(0, 400);
    const before = await left();
    if (before < FLOOR) throw Error("Stopped at the credit floor");
    const body = { voice_description: v.design, text, model_id: "eleven_ttv_v3" };
    const { previews } = await (await api("text-to-voice/design", body)).json();
    previews.forEach((p, i) => {
      writeFileSync(`${RAW}/voices/${name}-${i + 1}.mp3`, Buffer.from(p.audio_base_64, "base64"));
      writeFileSync(`${RAW}/voices/${name}-${i + 1}.txt`, p.generated_voice_id);
    });
    spend(`design ${name}`, before - (await left()));
    console.log(name, previews.length, "previews,", spent[`design ${name}`], "credits");
  }
}

async function keep(name, n) {
  const v = plan.voices[name];
  const body = {
    voice_name: `1941 ${name}`,
    voice_description: v.design,
    generated_voice_id: readFileSync(`${RAW}/voices/${name}-${n}.txt`, "utf8"),
  };
  v.id = (await (await api("text-to-voice", body)).json()).voice_id;
  writeFileSync(PLAN, `${JSON.stringify(plan, null, 2)}\n`);
}

async function render() {
  console.log(`${missing.length} lines to buy, ${await left()} credits left`);
  for (const [n, l] of missing.entries()) {
    if (n % 10 === 0 && (await left()) < FLOOR) throw Error("Stopped at the credit floor");
    const v = plan.voices[l.voice];
    const body = {
      // First takes often stop dead on the last sound. A pause after the words leaves room for it.
      text: `${how[l.situation] ?? ""} ${l.text} ${traffic || l.take > 1 ? "[pause]" : ""}`.trim(),
      model_id: plan.model,
      language_code: v.lang,
      voice_settings: { stability: 0.5 },
    };
    const path = `text-to-speech/${v.stock ?? v.id}?output_format=mp3_44100_192`;
    const cost = await buy(path, body, l.file);
    // An answer that never came may still have been charged.
    spend(l.file, cost ?? body.text.length);
  }
  console.log(`${total()} credits spent on all this so far, ${await left()} left`);
}

const HEARD = `${RAW}/heard.json`;
const plain = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\([^)]*\)|[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
/** Letters that have to change to get from one to the other. */
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** How loud the very end is, in decibels under the peak. Near 0, the last sound is cut off. */
function ending(file) {
  const x = samples(file, 1);
  return db(peak(x.subarray(x.length - RATE * 0.03)) / peak(x));
}
async function check() {
  const heard = existsSync(HEARD) ? JSON.parse(readFileSync(HEARD, "utf8")) : {};
  const before = await left();
  for (const l of lines) {
    if (!existsSync(l.file) || heard[l.file]) continue;
    const form = new FormData();
    form.set("model_id", "scribe_v2");
    form.set("language_code", plan.voices[l.voice].lang);
    form.set("tag_audio_events", "false");
    form.set("file", new Blob([readFileSync(l.file)]), "line.mp3");
    const { text } = await (await api("speech-to-text", form)).json();
    heard[l.file] = text;
    writeFileSync(HEARD, JSON.stringify(heard, null, 1));
  }
  for (const l of lines) {
    if (!heard[l.file]) continue;
    const [want, got] = [plain(l.text), plain(heard[l.file])];
    const off = apart(want, got) / want.length;
    const end = ending(l.file);
    if (off > 0.08 || end > -9)
      console.log(l.id.padEnd(16), off.toFixed(2), "end", end.toFixed(0), "|", l.text, "|", heard[l.file]);
  }
  console.log(`${before - (await left())} credits for listening`);
}

/** From just before the first word to just after the last. */
function trim(x) {
  const step = RATE / 100;
  const top = peak(x) * 0.02;
  const loud = [];
  for (let i = 0; i + step <= x.length; i += step) loud.push(peak(x.subarray(i, i + step)) > top);
  const from = Math.max(0, loud.indexOf(true) - 3) * step;
  const to = Math.min(x.length, (loud.lastIndexOf(true) + 9) * step);
  const cut = x.slice(from, to);
  const [rise, fall] = [RATE * 0.01, RATE * 0.06];
  return cut.map((v, i) => v * Math.min(1, i / rise, (cut.length - i) / fall));
}
const RADIO =
  "highpass=f=320:p=2,lowpass=f=3300:p=2,acompressor=threshold=0.08:ratio=5:attack=4:release=90:makeup=2,equalizer=f=1700:t=q:w=1:g=3";
const CLEAN = "highpass=f=70";
const AIR =
  "highpass=f=170,lowpass=f=7000,acompressor=threshold=0.1:ratio=3:attack=6:release=120,aecho=1:0.5:70|130:0.12|0.07";

function pack() {
  mkdirSync(OUT, { recursive: true });
  const names = new Set(lines.map((l) => `${l.id}.webm`));
  if (!only.length) for (const f of readdirSync(OUT)) if (!names.has(f)) rmSync(`${OUT}/${f}`);
  for (const l of lines) {
    if (!existsSync(l.file)) continue;
    const tone = traffic ? CLEAN : OPEN.includes(l.situation) ? AIR : RADIO;
    const from = bytes(trim(samples(l.file, 1)));
    const x = new Float32Array(
      ff([...raw(1), "-i", "pipe:0", "-af", tone, ...raw(1), "pipe:1"], from).stdout.buffer.slice(0),
    );
    const gain = Math.min(LEVEL - loudness(x, 1), TOP + SHAVE - db(peak(x)));
    const level = `volume=${gain.toFixed(2)}dB,alimiter=limit=${amp(TOP)}:attack=2:release=60:level=0`;
    const coded = ["-af", level, "-c:a", "libopus", "-b:a", "32k"];
    const out = `${OUT}/${l.id}.webm`;
    ff(["-y", ...raw(1), "-i", "pipe:0", ...coded, out], bytes(x));
    const back = samples(out, 1);
    const s = back.length / RATE;
    const pace = l.text.length / s;
    console.log(
      l.id.padEnd(16),
      `${s.toFixed(2)} s`,
      `${loudness(back, 1).toFixed(1)} LUFS`,
      `peak ${db(peak(back)).toFixed(1)}`,
      `${pace.toFixed(0)} letters a second`,
      pace < 7 || pace > 24 ? "ODD" : "",
    );
  }
}

if (mode === "design") await design();
else if (mode === "keep") await keep(...only);
else if (mode === "render") await render();
else if (mode === "check") await check();
else if (mode === "pack") pack();
else console.log(missing.map((l) => l.id).join("\n") || "Every line is here", `\n${total()} credits spent`);
