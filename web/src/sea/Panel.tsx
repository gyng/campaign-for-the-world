// Everything over the sea that is not the sea: the clock, the tons, squadrons, and the few orders there are.
import {
  Anchor,
  CornerUpLeft,
  CornerUpRight,
  Cloud,
  Crosshair,
  Info,
  LocateFixed,
  LogOut,
  Pause,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Play,
  Route,
  Shield,
  ShipWheel,
  Sparkles,
  Target,
  Undo2,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
import { Tooltip } from "radix-ui";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import { PROTOTYPE, SAYS } from "../data/narrows.ts";
import { Tip } from "../ui/kit.tsx";
import type { Bridge } from "./bridge.ts";
import type { Flight, Ship } from "./day.ts";
import type { Ear } from "./ear.ts";

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(Math.floor(minutes % 60)).padStart(2, "0")}`;
const tons = (n: number) => Math.round(n).toLocaleString("en-GB");
/** Seconds that a first word on a threat stays. */
const HINT = 14;

export function Panel({ bridge, ear }: { bridge: Bridge; ear: Ear }) {
  useSyncExternalStore(bridge.watch, bridge.now);
  const { day } = bridge;
  if (bridge.menu)
    return (
      <Provide>
        <Brief bridge={bridge} />
      </Provide>
    );
  if (day.hud.over)
    return (
      <Provide>
        <Ending bridge={bridge} />
      </Provide>
    );
  const picking = bridge.chosen.size > 0;
  const aiming = picking || bridge.smoking;
  return (
    <Provide>
      <Top bridge={bridge} ear={ear} />
      {!aiming && <News bridge={bridge} />}
      {!aiming && <Decision bridge={bridge} />}
      <div className="sea-low">
        <Squadrons bridge={bridge} />
        {picking ? <Send bridge={bridge} /> : <Orders bridge={bridge} />}
      </div>
    </Provide>
  );
}
const Provide = ({ children }: { children: ReactNode }) => (
  <Tooltip.Provider delayDuration={350}>
    <div className="sea">{children}</div>
  </Tooltip.Provider>
);
function Button({
  name,
  tip,
  keys,
  className = "",
  disabled,
  onClick,
  children,
}: {
  name: string;
  tip?: string;
  keys?: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tip text={tip ?? name} keys={keys}>
      <button className={className} aria-label={name} disabled={disabled} onClick={onClick}>
        {children}
      </button>
    </Tip>
  );
}
const About = () => (
  <Tip
    text={
      <ul className="sea-about">
        {SAYS.about.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    }
  >
    <button className="sea-info" aria-label="How to play">
      <Info size={16} />
    </button>
  </Tip>
);

function Brief({ bridge }: { bridge: Bridge }) {
  const [save] = useState(() => bridge.kept());
  return (
    <main className="sea-card sea-brief">
      <small className="sea-mark">{PROTOTYPE.tag}</small>
      <h1>{SAYS.title}</h1>
      <p className="when">{SAYS.when}</p>
      <p>{SAYS.brief}</p>
      <div className="row">
        {save && (
          <button className="main" onClick={() => bridge.resume()}>
            <Play size={16} /> {SAYS.goOn}
          </button>
        )}
        <button className={save ? "" : "main"} onClick={() => bridge.begin()}>
          <Anchor size={16} /> {save ? SAYS.again : SAYS.begin}
        </button>
        <a href="./">{SAYS.back}</a>
        <About />
      </div>
    </main>
  );
}

function Top({ bridge, ear }: { bridge: Bridge; ear: Ear }) {
  const { day } = bridge;
  const { hud, catalog } = day;
  const all = catalog.ships.reduce((sum, s) => sum + s.cargo, 0);
  const safe = hud.sails + hud.through;
  const lost = all - safe - hud.behind;
  const g = day.lead;
  let left = 0;
  let [x, y] = [g.x, g.y];
  for (const [px, py] of g.course) {
    left += Math.hypot(px - x, py - y);
    [x, y] = [px, py];
  }
  const share = (n: number) => ({ flexGrow: Math.max(n, 0) });
  return (
    <header className="sea-top">
      <Button name={SAYS.menu} onClick={() => (bridge.store(), (location.search = ""))}>
        <LogOut size={16} />
      </Button>
      <Button
        name={day.paused ? SAYS.play : SAYS.pause}
        keys="Space"
        className={day.paused ? "on" : ""}
        onClick={() => bridge.pause()}
      >
        {day.paused ? <Play size={16} /> : <Pause size={16} />}
      </Button>
      <b className="sea-clock">{clock(hud.minutes)}</b>
      <Button
        name={SAYS.slower}
        className={day.haste < 1 ? "on half" : "half"}
        onClick={() => {
          day.haste = day.haste < 1 ? 1 : 0.5;
          bridge.touch();
        }}
      >
        ½
      </Button>
      <div
        className="tons"
        role="img"
        aria-label={`${tons(safe)} t ${SAYS.safe}, ${tons(hud.behind)} t ${SAYS.behind}, ${tons(lost)} t ${SAYS.lost}`}
      >
        <span className="bar">
          <i className="safe" style={share(safe)} />
          <i className="behind" style={share(hud.behind)} />
          <i className="lost" style={share(lost)} />
        </span>
        <span className="words">
          <b>{tons(safe)} t</b> {SAYS.safe}
          {hud.behind > 0 && (
            <em className="behind">
              {" "}
              {tons(hud.behind)} t {SAYS.behind}
            </em>
          )}
          {lost > 1 && (
            <em className="lost">
              {" "}
              {tons(lost)} t {SAYS.lost}
            </em>
          )}
        </span>
      </div>
      <span className="togo">
        {Math.round(left)} km <span>{SAYS.togo}</span>
      </span>
      {!bridge.follow && (
        <Button name={SAYS.follow} keys="F" className="on" onClick={() => bridge.chase()}>
          <LocateFixed size={16} />
        </Button>
      )}
      <Button
        name={SAYS.sound}
        onClick={() => {
          ear.volume = ear.volume ? 0 : 0.8;
          bridge.touch();
        }}
      >
        {ear.volume ? <Volume2 size={16} /> : <VolumeX size={16} />}
      </Button>
      <About />
    </header>
  );
}

function News({ bridge }: { bridge: Bridge }) {
  const { hint } = bridge;
  const shown = hint && bridge.clock - hint.at < HINT ? hint : null;
  return (
    <div className="sea-news" role="status">
      {bridge.fresher.map((n) => (
        <p key={n.id} className={n.tone}>
          {n.text}
        </p>
      ))}
      {shown && <p className="hint">{shown.text}</p>}
    </div>
  );
}

/** What to do with a ship that cannot keep up. One at a time. */
function Decision({ bridge }: { bridge: Bridge }) {
  const { day } = bridge;
  const cargo = (s: Ship) => day.cargo(s.id);
  const ship = day.ships.filter((s) => s.side === 0 && s.asks > 0).toSorted((a, b) => cargo(b) - cargo(a))[0];
  if (!ship) return null;
  const { name } = day.catalog.ships[ship.id];
  const state = ship.flood > 0.54 ? 2 : ship.flood > 0.3 ? 1 : 0;
  return (
    <section className="sea-card sea-ask" aria-label={SAYS.asks(name)}>
      <b>{SAYS.asks(name)}</b>
      <p className={state > 1 ? "bad" : ""}>
        {SAYS.state[state]}, {Math.round(ship.knots)} kn, {tons(cargo(ship))} t
      </p>
      <div className="row">
        <Button name={SAYS.tow} tip={SAYS.towTip} onClick={() => bridge.decide("tow", ship.id)}>
          {SAYS.tow}
        </Button>
        <Button name={SAYS.coast} tip={SAYS.coastTip} onClick={() => bridge.decide("coast", ship.id)}>
          {SAYS.coast}
        </Button>
      </div>
    </section>
  );
}

function doing(f: Flight) {
  if (f.stand === "fuelling" || f.stand === "arming") return `${Math.ceil(f.wait / 60)} min`;
  if (f.stand === "ready") return "Ready";
  if (f.stand === "queued") return "Starting";
  if (f.stand === "gone") return "Lost";
  if (f.task === "raid" && f.fires) return "Firing";
  if (f.task === "raid" && f.out > 0) return "Turns";
  if (f.fights) return "Fighting";
  return { patrol: "Patrol", place: "Sent", raid: "Attack", home: "Landing", attack: "", escort: "" }[f.task];
}
/** Passes that the ammunition is enough for. */
const SHOTS = 5;
const shots = (f: Flight) => Math.min(Math.floor(f.rounds / 0.18 + 0.01), SHOTS);
function Squadrons({ bridge }: { bridge: Bridge }) {
  const { day, chosen } = bridge;
  const here = bridge.mine.filter((f) => f.stand !== "gone");
  if (!here.length) return null;
  return (
    <nav className="sea-wings" aria-label="Squadrons">
      {bridge.mine.map((f, i) => {
        const s = day.catalog.squadrons[f.id];
        const air = f.stand === "air";
        const level = air ? f.fuel : f.stand === "fuelling" ? 1 - f.wait / 840 : 1;
        return (
          <button
            key={f.id}
            className={`${chosen.has(f.id) ? "on" : ""} ${air ? "air" : ""}`}
            aria-pressed={chosen.has(f.id)}
            disabled={f.stand === "gone"}
            aria-label={`${s.name} Squadron, ${f.count} ${day.catalog.aircraft[f.craft].name}, ${doing(f)}`}
            title={`${day.catalog.aircraft[f.craft].name} (${i + 1})`}
            onClick={() => bridge.pick(f.id)}
          >
            <b>
              {s.name}
              <span>
                <Plane size={11} />
                {f.count}
              </span>
            </b>
            <small>
              {doing(f)}
              {air && (
                <span className="shots" aria-label={`${shots(f)} of ${SHOTS} passes of ammunition`}>
                  {Array.from({ length: SHOTS }, (_, k) => (
                    <u key={k} className={k < shots(f) ? "" : "used"} />
                  ))}
                </span>
              )}
            </small>
            <i>
              <i
                className={air && level < 0.25 ? "low" : ""}
                style={{ width: `${Math.round(level * 100)}%` }}
              />
            </i>
          </button>
        );
      })}
    </nav>
  );
}

/** Squadrons are in hand: how they attack, and the orders that need no target. */
function Send({ bridge }: { bridge: Bridge }) {
  const all = bridge.mine.filter((f) => bridge.chosen.has(f.id));
  const [up, below] = [all.some((f) => f.stand === "air"), all.some((f) => f.stand === "ready")];
  return (
    <div className="sea-orders" aria-label={SAYS.aim}>
      <div className="pair" role="group">
        <Button
          name={SAYS.above}
          tip={SAYS.aboveTip}
          keys="C"
          className={bridge.above ? "on" : ""}
          onClick={() => ((bridge.above = true), bridge.touch())}
        >
          {SAYS.above}
        </Button>
        <Button
          name={SAYS.straight}
          tip={SAYS.straightTip}
          keys="C"
          className={bridge.above ? "" : "on"}
          onClick={() => ((bridge.above = false), bridge.touch())}
        >
          {SAYS.straight}
        </Button>
      </div>
      {below && (
        <Button name={SAYS.start} onClick={bridge.start}>
          <PlaneTakeoff size={16} /> <span>{SAYS.start}</span>
        </Button>
      )}
      {up && (
        <Button name={SAYS.land} onClick={bridge.land}>
          <PlaneLanding size={16} /> <span>{SAYS.land}</span>
        </Button>
      )}
      <Button name={SAYS.free} onClick={bridge.free}>
        <Undo2 size={16} />
      </Button>
      <p className="aim">
        <Crosshair size={14} /> {SAYS.aim}
      </p>
    </div>
  );
}
/** For the evening, when there are no fighters any more. */
function Evening({ bridge }: { bridge: Bridge }) {
  const { hud } = bridge.day;
  const dark = hud.gloom > 0;
  if (!bridge.prey && !dark) return null;
  return (
    <div className="sea-dusk">
      {bridge.prey && (
        <Button name={SAYS.hunt} tip={SAYS.huntTip} keys="H" onClick={() => bridge.hunt()}>
          <Target size={18} /> <span>{SAYS.hunt}</span>
        </Button>
      )}
      {dark && (
        <Button
          name={SAYS.star}
          tip={SAYS.starTip}
          keys="G"
          disabled={!bridge.boat || !!hud.star || !hud.shells}
          onClick={() => bridge.star()}
        >
          <Sparkles size={18} /> <b>{hud.shells}</b>
        </Button>
      )}
      {dark && (
        <Button
          name={SAYS.smoke}
          tip={SAYS.smokeTip}
          keys="V"
          className={bridge.smoking ? "on" : ""}
          disabled={!hud.pots || hud.walls.length > 0}
          onClick={() => bridge.aimSmoke()}
        >
          <Cloud size={18} /> <b>{hud.pots}</b>
        </Button>
      )}
    </div>
  );
}
function Orders({ bridge }: { bridge: Bridge }) {
  const g = bridge.day.lead;
  // Once the ships turn along the tracks there is no more to do about them.
  const comb = g.comb && !(g.turn && g.tx * g.comb[0] + g.ty * g.comb[1] > 0.94);
  return (
    <div className="sea-orders">
      {bridge.smoking && (
        <p className="aim">
          <Crosshair size={14} /> {SAYS.side}
        </p>
      )}
      <Evening bridge={bridge} />
      <Button name={SAYS.left} keys="Q" onClick={() => bridge.turn(-45)}>
        <CornerUpLeft size={18} />
      </Button>
      {comb ? (
        <Button name={SAYS.comb} keys="T" className="comb" onClick={() => bridge.comb()}>
          <Waves size={18} /> <span>{SAYS.comb}</span>
        </Button>
      ) : (
        <Button name={SAYS.resume} keys="R" disabled={!g.turn} onClick={() => bridge.resumeCourse()}>
          <Route size={18} /> <span>{SAYS.resume}</span>
        </Button>
      )}
      <Button name={SAYS.right} keys="E" onClick={() => bridge.turn(45)}>
        <CornerUpRight size={18} />
      </Button>
      <Button name={SAYS.round} disabled={g.tight < 0.05} onClick={() => bridge.screen([g.fx, g.fy], 0)}>
        <Shield size={18} />
      </Button>
    </div>
  );
}

function Ending({ bridge }: { bridge: Bridge }) {
  const { day } = bridge;
  const { hud, catalog } = day;
  const cargo = day.ships.filter((s) => catalog.ships[s.id].cargo > 0);
  const through = cargo.filter((s) => s.fate === "through").length;
  return (
    <main className="sea-card sea-end">
      <h1>{SAYS.over(through)}</h1>
      <p className="big">
        <b>{tons(hud.through)}</b> {SAYS.landed}
        <b>
          {through} / {cargo.length}
        </b>{" "}
        {SAYS.count}
      </p>
      <ul>
        {cargo.map((s) => (
          <li key={s.id} className={s.fate}>
            <span>{catalog.ships[s.id].name}</span>
            <small>{SAYS.fate[s.fate]}</small>
          </li>
        ))}
      </ul>
      <p className="record">
        {SAYS.record}{" "}
        <Tip text={SAYS.sources}>
          <button className="sea-info" aria-label="Sources">
            <Info size={14} />
          </button>
        </Tip>
      </p>
      <div className="row">
        <button className="main" onClick={() => bridge.begin()}>
          <ShipWheel size={16} /> {SAYS.again}
        </button>
        <a href="./">{SAYS.back}</a>
      </div>
    </main>
  );
}
