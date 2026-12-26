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
import { type ReactNode, useRef, useState, useSyncExternalStore } from "react";
import { clock, number, arrival } from "../data/battles.ts";
import { Check, Checklist, Progress } from "../ui/Checklist.tsx";
import { aim, tasks, lines, escort, water, available, type Task } from "./tasks.ts";
import { date } from "../data/words.ts";
import { planes } from "../data/tracks.ts";
import { SIGNS, writeSettings, type Signs } from "../ui/settings.ts";
import { shipCounter } from "./faces.ts";
import type { Face } from "../render/face.ts";
import { picture, squadronFace } from "../ui/faces.ts";
import { Icon, Tip } from "../ui/kit.tsx";
import { Mini } from "./Mini.tsx";
import type { Bridge } from "./bridge.ts";
import type { Flight, Ship } from "./day.ts";
import type { Ear } from "./ear.ts";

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
      <div className="sea-low">
        <nav id="strip" className="many" aria-label="Squadrons and ships">
          <Squadrons bridge={bridge} />
          <Ships bridge={bridge} />
        </nav>
        {picking && <Send bridge={bridge} />}
        <div className="sea-side">
          {!picking && <Orders bridge={bridge} />}
          {!aiming && <Decision bridge={bridge} />}
        </div>
      </div>
      <Mini bridge={bridge} />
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
      <button
        className={className}
        aria-keyshortcuts={keys}
        aria-label={name}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </button>
    </Tip>
  );
}
const About = ({ bridge }: { bridge: Bridge }) => (
  <Tip
    text={
      <ul className="sea-about">
        {bridge.battle.says.about.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    }
  >
    <button className="icon" aria-label="How to play">
      <Info size={16} />
    </button>
  </Tip>
);

function Brief({ bridge }: { bridge: Bridge }) {
  const { says: SAYS, shelf: PROTOTYPE } = bridge.battle;
  const [save] = useState(() => bridge.kept());
  return (
    <main className="sea-card sea-brief">
      <small className="sea-mark">{PROTOTYPE.tag}</small>
      <h1>{SAYS.title}</h1>
      <p className="when">
        {SAYS.when}, {date(0, 0, bridge.day.catalog.from)}
      </p>
      <p>{SAYS.brief}</p>
      <label className="sea-signs">
        Counter signs{" "}
        <select
          value={bridge.settings.signs}
          onChange={(e) => {
            bridge.settings.signs = e.target.value as Signs;
            bridge.touch();
            writeSettings(bridge.settings);
          }}
        >
          {SIGNS.map((k) => (
            <option key={k} value={k}>
              {k === "nato" ? "NATO" : k[0].toUpperCase() + k.slice(1)}
            </option>
          ))}
        </select>
      </label>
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
        <About bridge={bridge} />
      </div>
    </main>
  );
}

function Top({ bridge, ear }: { bridge: Bridge; ear: Ear }) {
  const { day } = bridge;
  const { hud, catalog } = day;
  const SAYS = bridge.battle.says;
  return (
    <header className="sea-top">
      <h2 id="when">
        <span className="day">{date(hud.minutes / 1440, 0, catalog.from, 1)}</span>
        <time>{clock(hud.minutes)}</time>
      </h2>
      <SeaTodo bridge={bridge} />
      <nav id="tools" aria-label="Game controls">
        <Icon
          name={day.paused ? SAYS.play : SAYS.pause}
          keys="Space"
          on={day.paused}
          onClick={() => bridge.pause()}
        >
          {day.paused ? <Play /> : <Pause />}
        </Icon>
        <Icon
          name={SAYS.slower}
          on={day.haste < 1}
          onClick={() => {
            day.haste = day.haste < 1 ? 1 : 0.5;
            bridge.touch();
          }}
        >
          <b>½</b>
        </Icon>
        {!bridge.follow && (
          <Icon name={SAYS.follow} keys="F" onClick={() => bridge.chase()}>
            <LocateFixed />
          </Icon>
        )}
        <Icon
          name={SAYS.sound}
          onClick={() => {
            ear.volume = ear.volume ? 0 : 0.8;
            bridge.touch();
          }}
        >
          {ear.volume ? <Volume2 /> : <VolumeX />}
        </Icon>
        <About bridge={bridge} />
        <Icon name={SAYS.menu} onClick={() => (bridge.store(), (location.search = ""))}>
          <LogOut />
        </Icon>
      </nav>
    </header>
  );
}

function News({ bridge }: { bridge: Bridge }) {
  return (
    <div className="sea-news" role="status">
      {bridge.fresher.map((n) => (
        <p key={n.id} className={n.tone}>
          {n.text}
        </p>
      ))}
    </div>
  );
}

function SeaTodo({ bridge }: { bridge: Bridge }) {
  const { day, battle } = bridge;
  const [folded, fold] = useState(() => matchMedia("(max-width:760px),(max-height:480px)").matches);
  const last = useRef<Task[]>([]);
  const list = lines(tasks(day, bridge.answered), last.current, bridge.clock);
  last.current = list;
  const goal = aim(day);
  const problems = day.ships
    .filter(
      (s) =>
        s.side === 0 &&
        (s.fire || s.flood || s.fate === "behind") &&
        (s.fate === "sails" || s.fate === "behind"),
    )
    .sort((a, b) => b.flood - a.flood)
    .slice(0, 5)
    .map((s) => ({
      id: String(s.id),
      title: day.catalog.ships[s.id].name,
      grave: s.flood * 150,
      how: shipCounter(bridge, s).lines.slice(1).join(" · "),
      go: () => bridge.goToShip(s),
    }));
  const rows = (n: number) => (
    <>
      <Check done={false}>
        <button onClick={() => bridge.chase()}>
          <b>{battle.aim}</b>
          <span className="passage">
            {goal.label} · {goal.km}
          </span>
          <Progress
            {...goal}
            label={
              number(goal.behind) +
              " behind, " +
              number(goal.lost) +
              (battle.cargo ? " lost" : " unaccounted for")
            }
          />
        </button>
      </Check>
      {list.slice(0, n).map((t) => (
        <Check key={t.id} done={t.done !== undefined} urgent={t.urgent}>
          <button disabled={t.done !== undefined} onClick={() => bridge.act(t)}>
            <b>{t.title}</b>
          </button>
        </Check>
      ))}
      {!list.length && <li className="ask dim">All quiet</li>}
    </>
  );
  return (
    <div id="left">
      <Checklist
        folded={folded}
        fold={() => fold(!folded)}
        problems={problems}
        issuesTitle="Not going well"
        compact={rows(1)}
      >
        {rows(3)}
      </Checklist>
    </div>
  );
}
function Decision({ bridge }: { bridge: Bridge }) {
  const {
    day,
    choice,
    casualty: s,
    battle: { says },
  } = bridge;
  if (!choice && !s) return null;
  const rescue = s && !s.asks;
  const name = s && day.catalog.ships[s.id].name;
  const title = choice?.title ?? (rescue ? name : says.asks(name!));
  const labels = choice
    ? choice.first
      ? [choice.yes, choice.no]
      : [choice.no, choice.yes]
    : rescue
      ? ["Pick up survivors"]
      : [says.tow, says.coast];
  const card = s && shipCounter(bridge, s);
  return (
    <section className={rescue ? "sea-card sea-ask pickup" : "sea-card sea-ask"} aria-label={title}>
      {!choice && s && card && (
        <>
          <img width="80" height="80" src={picture(card.face)} alt={card.lines.join(", ")} />
          <b>{title}</b>
          <p className={s.flood > (card.face.limit ?? bridge.harm.lost) ? "bad" : ""}>
            {rescue
              ? water(day, s.id)
              : Math.round(s.flood * 100) +
                "% flooded, " +
                Math.round(s.knots) +
                " kn" +
                (bridge.battle.cargo ? ", " + number(day.cargo(s.id)) + " t" : "")}
          </p>
        </>
      )}
      {choice && <b>{title}</b>}
      <div className="row">
        {labels.map((label, i) => (
          <Button
            key={label}
            name={label}
            keys={i ? "D" : "A"}
            disabled={!choice && !!s && !i && !available(day, s)}
            tip={choice || rescue ? label : i ? says.coastTip : says.towTip}
            onClick={() => bridge.answer(!i)}
          >
            <kbd>{i ? "D" : "A"}</kbd>
            {label}
          </Button>
        ))}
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
  const here = bridge.mine;
  const shore = !bridge.battle.carriers;
  if (shore && !day.passage[7]) return null;
  if (!here.some((f) => f.stand !== "gone")) return null;
  return (
    <div className={shore ? "sea-wings shore" : "sea-wings"} aria-label="Squadrons">
      {here.map((f, i) => {
        const s = day.catalog.squadrons[f.id];
        const nation = day.catalog.flags[f.side] as Face["nation"];
        const face = squadronFace(nation, s.name, f.count / s.count, {
          symbol: "plane",
          craft: planes[nation][day.catalog.aircraft[f.craft].name],
        });
        face.signs = bridge.settings.signs;
        face.count = s.count;
        face.mark = String(f.count);
        const air = f.stand === "air";
        const state =
          shore && f.stand === "ready" ? (day.hud.tick < day.passage[7] ? arrival(day) : "Home") : doing(f);
        const level = air ? f.fuel : f.stand === "fuelling" ? 1 - f.wait / 840 : 1;
        return (
          <button
            key={f.id}
            className={chosen.has(f.id) ? "on" : ""}
            aria-keyshortcuts={shore ? undefined : String(i + 1)}
            aria-pressed={chosen.has(f.id)}
            disabled={f.stand === "gone"}
            aria-label={`${s.name} Squadron, ${f.count} ${day.catalog.aircraft[f.craft].name}, ${state}`}
            title={day.catalog.aircraft[f.craft].name + (shore ? "" : " (" + (i + 1) + ")")}
            onClick={() => (shore ? bridge.fix() : bridge.pick(f.id))}
          >
            <img src={picture(face)} alt="" draggable={false} />
            <small>
              {!shore && <kbd>{i + 1}</kbd>} {state}
            </small>
            <span className="stores">
              {air && (
                <span className="shots" aria-label={`${shots(f)} of ${SHOTS} passes of ammunition`}>
                  {Array.from({ length: SHOTS }, (_, k) => (
                    <u key={k} className={k < shots(f) ? "" : "used"} />
                  ))}
                </span>
              )}
              <i aria-label={`Fuel ${Math.round(level * 100)}%`}>
                <i
                  className={air && level < 0.25 ? "low" : ""}
                  style={{ width: `${Math.round(level * 100)}%` }}
                />
              </i>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Ships({ bridge }: { bridge: Bridge }) {
  const { day, asked, clock } = bridge;
  const { ships, catalog } = day;
  const escorts = ships.filter(
    (s) =>
      s.side === 0 &&
      catalog.classes[catalog.ships[s.id].class].screen &&
      (s.group === day.lead.id || day.groups[s.group].joined),
  );
  const ring = escorts.filter((s) => s.fate === "sails" && s.beside < 0 && s.hunts < 0);
  const counter = (s: Ship, screen = false) => {
    const picked =
      clock < asked.until && (screen ? ring.some((d) => d.id === asked.ship) : asked.ship === s.id);
    const { face, lines } = shipCounter(
      bridge,
      s,
      screen ? { ready: ring.length, all: escorts.length } : undefined,
    );
    const label = lines.join(", ");
    return (
      <Tip key={s.id} text={<span style={{ whiteSpace: "pre-line" }}>{lines.join("\n")}</span>}>
        <button
          aria-keyshortcuts={bridge.battle.individual ? String(s.id + 1) : undefined}
          className={`${bridge.battle.individual && !escort(day, s) ? "capital" : ""} ${screen ? "screen" : s.fate} ${picked ? "on" : ""}`}
          aria-label={label}
          onClick={() => bridge.goToShip(s)}
        >
          <img src={picture(face)} alt="" draggable={false} />
        </button>
      </Tip>
    );
  };
  return (
    <div className="sea-ships" aria-label="Ships">
      {bridge.battle.individual ? (
        ships.filter((s) => !s.side).map((s) => counter(s))
      ) : (
        <>
          {ring.length > 0 && counter(ring[0], true)}
          {ships.filter((s) => day.cargo(s.id) > 0).map((s) => counter(s))}
        </>
      )}
    </div>
  );
}

/** Squadrons are in hand: how they attack, and the orders that need no target. */
function Send({ bridge }: { bridge: Bridge }) {
  const SAYS = bridge.battle.says;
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
  const SAYS = bridge.battle.says;
  const { hud } = bridge.day;
  const dark = bridge.battle.night && hud.gloom > 0;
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
  const SAYS = bridge.battle.says;
  const g = bridge.day.lead;
  // Once the ships turn along the tracks there is no more to do about them.
  const comb = bridge.battle.individual
    ? bridge.helm
    : g.comb && !(g.turn && g.tx * g.comb[0] + g.ty * g.comb[1] > 0.94);
  return (
    <div className="sea-orders">
      {bridge.smoking && (
        <p className="aim">
          <Crosshair size={14} /> {SAYS.side}
        </p>
      )}
      {bridge.signal && (
        <Button name={bridge.signal.label} tip={bridge.signal.tip} keys="B" onClick={() => bridge.call()}>
          <kbd>B</kbd>
          {bridge.signal.label}
        </Button>
      )}
      <Evening bridge={bridge} />
      <Button className="icon" name={SAYS.left} keys="Q" onClick={() => bridge.turn(-45)}>
        <CornerUpLeft size={18} />
      </Button>
      {comb ? (
        <Button
          name={SAYS.comb}
          tip={bridge.helm ? bridge.day.catalog.ships[bridge.helm.id].name + " · " + SAYS.comb : undefined}
          keys="T"
          className="comb"
          onClick={() => (bridge.battle.individual ? bridge.steer() : bridge.comb())}
        >
          <Waves size={18} />{" "}
          {bridge.battle.individual ? (
            <>
              <kbd>T</kbd>
              {SAYS.comb}
            </>
          ) : (
            <span>{SAYS.comb}</span>
          )}
        </Button>
      ) : (
        !!g.turn && (
          <Button className="icon" name={SAYS.resume} keys="R" onClick={() => bridge.resumeCourse()}>
            <Route size={18} />
          </Button>
        )
      )}
      <Button className="icon" name={SAYS.right} keys="E" onClick={() => bridge.turn(45)}>
        <CornerUpRight size={18} />
      </Button>
      <Button
        className="icon"
        name={SAYS.round}
        keys="S"
        disabled={g.tight < 0.05}
        onClick={() => bridge.screen([g.fx, g.fy], 0)}
      >
        <Shield size={18} />
      </Button>
    </div>
  );
}

function Ending({ bridge }: { bridge: Bridge }) {
  const { day } = bridge;
  const { hud, catalog } = day;
  const { says: SAYS, source } = bridge.battle;
  const cargo = day.ships.filter((s) => (bridge.battle.cargo ? catalog.ships[s.id].cargo > 0 : !s.side));
  const through = cargo.filter((s) => s.fate === "through").length;
  return (
    <main className="sea-card sea-end">
      <h1>{SAYS.over(through)}</h1>
      <p className="big">
        <b>{number(bridge.battle.cargo ? hud.through : day.passage[2])}</b> {SAYS.landed}
        <b>
          {through} / {cargo.length}
        </b>{" "}
        {SAYS.count}
      </p>
      {"results" in SAYS && (
        <ul className="totals">
          {SAYS.results(day).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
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
        {source ? (
          <a href={source} target="_blank" rel="noreferrer">
            Sources
          </a>
        ) : (
          <Tip text={SAYS.sources}>
            <button className="sea-info" aria-label="Sources">
              <Info size={14} />
            </button>
          </Tip>
        )}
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
