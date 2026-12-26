import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { percent } from "../data/words.ts";
import { LANGUAGES, t } from "../lang/index.ts";
import { graphicsOf, QUALITIES, SCALES, SHADES, SMOKE, TREES } from "../render/quality.ts";
import { useDesk } from "./desk.ts";
import { Choice, Slider, Switch, Tip } from "./kit.tsx";
import { NAMES, PIECES, SIGNS, RATES, type Settings, type Signs } from "./settings.ts";
import { icon } from "./sign.ts";

const SHOWN = [
  { name: "Models", about: "Miniatures at any distance, and no counters." },
  { name: "Counters", about: "Only counters, as on a staff map." },
  { name: "Both", about: "Counters, with miniatures beside them when you are close." },
];
const LEVEL = [
  { name: "Auto", about: "Goes by the name of your graphics card." },
  { name: "Low", about: "For the slowest machines. No shadows, and one tree in three." },
  { name: "Medium", about: "For a laptop without a graphics card of its own." },
  { name: "High", about: "Everything." },
];
/** What the level of quality is made of. Whoever changes one of these has a level of their own. */
const PARTS = [
  {
    key: "scale",
    name: "Resolution",
    values: SCALES,
    options: [
      { name: "50%", about: "Coarse, and the fastest." },
      { name: "75%", about: "A little soft." },
      { name: "100%", about: "Every point of your screen." },
    ],
  },
  {
    key: "shadows",
    name: "Shadows",
    values: SHADES,
    options: [
      { name: "Off", about: "None." },
      { name: "Low", about: "With softer, coarser edges." },
      { name: "High", about: "With fine edges." },
    ],
  },
  {
    key: "trees",
    name: "Trees",
    values: TREES,
    options: [
      { name: "Few", about: "One tree in three, a little bigger." },
      { name: "Fewer", about: "Two trees in three, which get simpler sooner." },
      { name: "All", about: "Every tree." },
    ],
  },
  {
    key: "smoke",
    name: "Smoke and dust",
    values: SMOKE,
    options: [
      { name: "Less", about: "Two puffs in five." },
      { name: "All", about: "Every puff." },
    ],
  },
] as const;
const SPEEDS = [
  { name: "30", about: "Pictures in a second. Saves the battery and keeps a laptop cool." },
  { name: "60", about: "Smooth, and no more than most screens show." },
  { name: "144", about: "For a fast screen." },
  { name: "Off", about: "As many as your screen can show." },
];
const DRAWN: Record<Signs, { name: string; about: string }> = {
  nato: { name: "NATO", about: "The boxes that armies and board games use today." },
  period: {
    name: "Each its own",
    about: "What each army's own staff drew. NATO's boxes for wars after 1945, and where we know no signs.",
  },
  german: { name: "German", about: "Flags on a pole, as German staffs drew them, for everybody." },
  british: { name: "British", about: "The flags of the British manual of 1943, for everybody." },
  japanese: { name: "Japanese", about: "The circles and stars of the Japanese army, for everybody." },
  american: {
    name: "American",
    about: "The American boxes of 1943, which NATO took over, for everybody.",
  },
  italian: { name: "Italian", about: "Italian flags and pennants for everybody." },
  soviet: { name: "Soviet", about: "The headquarters flags of the Red Army, for everybody." },
};
/** The settings that are on or off. */
type Flip = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
type Row = readonly [key: Flip, name: string, about: string];
const MAP: Row[] = [
  [
    "info",
    "Unit details",
    "Cohesion, fuel, ammunition and water above each of your units, and what lies in your dumps.",
  ],
  ["weather", "Sand, rain and clouds", "Only the picture. Weather still slows armies and grounds aircraft."],
  ["day", "Day and night", "Only the picture. The light moves on by itself while the war runs."],
];
const HELP: Row[] = [
  ["advice", "Advice from your staff", "One thing worth knowing now, above the to-do list."],
  ["away", "Pause when you look away", "Stops the clock while another window or tab is in front."],
  ["wary", "Pause on bad news", "Stops the clock when a unit breaks, a town falls or a dump is lost."],
];
const HANDS: Row[] = [
  [
    "classic",
    "Classic RTS keys",
    "A attacks, S halts and D holds. The arrow keys move the map instead of W A S D.",
  ],
  [
    "pointers",
    "Drawn pointers",
    "The pointer shows what a click would do. Turn off for your system's own, at the size you set there.",
  ],
  ["edge", "Scroll at the screen's edge", "Put the mouse against a side of the screen to move the map."],
];
const GRAPHICS: Row[] = [
  ["meter", "Show the frame rate", "In a corner: how often the map is drawn in a second."],
];

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section>
      <h3>{t(name)}</h3>
      {children}
    </section>
  );
}

/** Each kind of sign, with a tank division drawn in it. */
function SignPicker() {
  const desk = useDesk();
  const { signs } = desk.settings;
  const nations = desk.session.theatre.nations;
  return (
    <div className="sign-picker" role="radiogroup" aria-label="Signs on the counters">
      {SIGNS.map((kind) => (
        <Tip key={kind} text={DRAWN[kind].about}>
          <button role="radio" aria-checked={kind === signs} onClick={() => desk.choose({ signs: kind })}>
            <span>
              {/* Two armies side by side show best what "its own" means. */}
              {(kind === "period" ? nations : nations.slice(0, 1)).map((nation) => (
                // Our own drawing, with nothing in it that anybody typed.
                <span
                  key={nation}
                  dangerouslySetInnerHTML={{
                    __html: icon({ signs: kind, nation, symbol: "armour", size: "XX" }),
                  }}
                />
              ))}
            </span>
            {DRAWN[kind].name}
          </button>
        </Tip>
      ))}
    </div>
  );
}

/** A choice with its name before it. */
function Pick({ more, ...props }: Parameters<typeof Choice>[0] & { more?: string }) {
  return (
    <div className="pick">
      <span>
        {t(props.name)}
        {more && (
          <Tip text={t(more)}>
            <span className="origin" tabIndex={0} role="note" aria-label={t(more)}>
              <Info size={13} />
            </span>
          </Tip>
        )}
      </span>
      <Choice {...props} />
    </div>
  );
}

export function SettingsList() {
  const desk = useDesk();
  const { settings } = desk;
  const drawn = graphicsOf(settings);
  const flips = (rows: Row[]) =>
    rows.map(([key, name, about]) => (
      <Switch
        key={key}
        name={name}
        tip={about}
        on={settings[key]}
        onChange={(on) => desk.choose({ [key]: on })}
      />
    ));
  return (
    <div className="settings">
      <Part name="Language">
        <Choice
          name="Language"
          options={LANGUAGES}
          value={LANGUAGES.findIndex((l) => l.key === settings.language)}
          onPick={(i) => desk.choose({ language: LANGUAGES[i].key })}
        />
        {settings.language !== "en" && (
          <p className="dim">Only a start: what has no translation yet is in English.</p>
        )}
      </Part>
      <Part name="Units">
        <Choice
          name="Units on the map"
          options={SHOWN}
          value={PIECES.indexOf(settings.pieces)}
          onPick={(i) => desk.choose({ pieces: PIECES[i] })}
        />
        {settings.pieces !== "models" && <SignPicker />}
        <Pick
          name="Unit names"
          more="Native: the name that each unit had in its own army, in its own language. The English name stands under it, or shows when you point at it."
          options={[{ name: "English" }, { name: "Native" }]}
          value={NAMES.indexOf(settings.names)}
          onPick={(i) => desk.choose({ names: NAMES[i] })}
        />
      </Part>
      <Part name="Map">{flips(MAP)}</Part>
      <Part name="Sound">
        <Slider
          name="Volume"
          value={settings.volume}
          text={percent(settings.volume)}
          onChange={(volume) => desk.choose({ volume })}
        />
        {flips([["voices", "Unit voices", "Your units answer in their own language, with subtitles."]])}
      </Part>
      <Part name="Help">
        {flips(HELP)}
        <button className="link" onClick={desk.forget}>
          {t("Teach me the basics again")}
        </button>
      </Part>
      <Part name="Controls">{flips(HANDS)}</Part>
      <Part name="Graphics">
        <Pick
          name="Quality"
          options={LEVEL}
          value={QUALITIES.findIndex((q) => q === settings.quality)}
          onPick={(i) => desk.choose({ quality: QUALITIES[i] })}
        />
        {PARTS.map(({ key, name, values, options }) => (
          <Pick
            key={key}
            name={name}
            options={options}
            value={values.findIndex((v) => v === drawn[key])}
            onPick={(i) => desk.choose({ ...drawn, quality: "own", [key]: values[i] })}
          />
        ))}
      </Part>
      <Part name="Screen">
        <Slider
          name="Brightness"
          value={settings.bright}
          text={percent(2 ** ((settings.bright - 0.5) * 1.6))}
          onChange={(bright) => desk.choose({ bright })}
        />
        <Pick
          name="Frame limit"
          options={SPEEDS}
          value={RATES.indexOf(settings.rate)}
          onPick={(i) => desk.choose({ rate: RATES[i] })}
        />
        {flips(GRAPHICS)}
      </Part>
    </div>
  );
}
