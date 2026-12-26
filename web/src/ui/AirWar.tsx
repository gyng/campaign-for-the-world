// The air war of a campaign with airfields: how many aircraft there are, where they are based, what they do, and what they bomb.
// See skies.rs in the sim.
import { Bomb, Crosshair, Info, Minus, Plus, X } from "lucide-react";
import { trackSign } from "../render/tracks.ts";
import type { ReactNode } from "react";
import { TOUCH } from "../data/touch.ts";
import { MISSIONS, days, mention, percent } from "../data/words.ts";
import type { Airfield, Session, Target } from "../sim/session.ts";
import { JOBS, effect } from "./air.ts";
import { useDesk } from "./desk.ts";
import { Tip } from "./kit.tsx";
import { Rich } from "./Rich.tsx";

const RULES =
  "Aircraft fly from real airfields, and only so far. Who has more fighters over a place has the sky there, and bombers do more under it. Escorts keep bombers alive, and fighters on guard keep the enemy's away. Bombs on an airfield keep its aircraft down. Lost aircraft are replaced slowly.";
const TARGETS =
  "Three targets at most, and each takes a share of the bombers. The staff pick for you, and keep what you pick. Troops lose most on the move and least dug in, in forts and in towns.";

export const fieldName = (session: Session, f: Airfield) => session.catalog.airfields[f.row].name;
/** What is on a field, as "120 fighters, 40 bombers". */
export const parked = (f: Airfield) =>
  [
    [Math.round(f.fighters), "fighter"],
    [Math.round(f.bombers), "bomber"],
  ]
    .filter(([n]) => n)
    .map(([n, what]) => `${n} ${what}${n === 1 ? "" : "s"}`)
    .join(", ") || "Empty";
const state = (f: Airfield) =>
  f.open < 0
    ? "Not built yet"
    : !f.open
      ? "Being cleared"
      : f.fit < 0.95
        ? `${percent(1 - f.fit)} cratered`
        : "";

function About({ name, text }: { name: string; text: string }) {
  return (
    <Tip text={text}>
      <button className="link" aria-label={name}>
        <Info size={15} />
      </button>
    </Tip>
  );
}

/** What a target is, and what the bombers do to it. */
function named(session: Session, t: Target): [what: ReactNode, does: string] {
  const { catalog, airfields } = session;
  switch (catalog.aims[t.aim]) {
    case "unit":
      return [<Rich key="unit" text={mention(t.at)} />, `−${percent(t.does)}`];
    case "field":
      return [`${fieldName(session, airfields[t.at])} airfield`, `−${percent(t.does)} aircraft`];
    case "port":
      return [`${catalog.towns[t.at].name} port`, `−${t.does.toFixed(1)} levels`];
    case "town":
      return [`${catalog.towns[t.at].name}`, `−${percent(t.does)} goods`];
    default:
      return ["Road", `${percent(Math.min(t.does, 1))} of columns hit`];
  }
}

function Targets() {
  const desk = useDesk();
  const { session } = desk;
  const { targets, catalog, watching } = session;
  return (
    <>
      <h3 className="aim">
        Targets <small>in {days(1)}</small> <About name="How bombing works" text={TARGETS} />
      </h3>
      <ul className="raids">
        {targets.map((t, i) => {
          const [what, does] = named(session, t);
          return (
            <li key={`${t.aim}.${t.at}`}>
              <button className="link" onClick={() => desk.goTo(t.x, t.z)}>
                {what}
              </button>
              <b>{does}</b>
              {t.chosen > 0 && !watching ? (
                <button
                  className="icon"
                  aria-label="Call it off"
                  onClick={() => desk.send("target", catalog.aims.length, i)}
                >
                  <X />
                </button>
              ) : (
                <small>Staff</small>
              )}
            </li>
          );
        })}
      </ul>
      {!targets.length && <p className="dim">None</p>}
      {!watching && (
        <button className="big pick" aria-pressed={desk.bombing} onClick={() => desk.bomber()}>
          <Crosshair size={15} />{" "}
          {desk.bombing ? `${TOUCH ? "Tap" : "Click"} a target on the map` : "Pick a target"}
        </button>
      )}
    </>
  );
}

function Share({ job, name, about }: { job: number; name: string; about: ReactNode }) {
  const desk = useDesk();
  const { hud } = desk.session;
  const now = hud[JOBS[job]];
  const others = JOBS.slice(1).reduce((sum, k) => sum + hud[k], 0);
  const free = job ? 10 - others : 10 - now;
  const set = (n: number) => desk.send("air", job, n) && n > now && desk.learn("wing");
  return (
    <div className="job">
      <Tip text={about}>
        <span tabIndex={0}>{name}</span>
      </Tip>
      <button className="icon" aria-label={`Fewer: ${name}`} disabled={now < 1} onClick={() => set(now - 1)}>
        <Minus />
      </button>
      <b>{now * 10}%</b>
      <button className="icon" aria-label={`More: ${name}`} disabled={free < 1} onClick={() => set(now + 1)}>
        <Plus />
      </button>
    </div>
  );
}

/** The bases of this side with somebody on them, the fullest first. */
function Bases() {
  const desk = useDesk();
  const { session } = desk;
  const many = (f: Airfield) => f.fighters + f.bombers;
  const mine = session.airfields.filter((f) => f.side === (session.watching ? 0 : session.side));
  const used = mine.filter((f) => many(f) >= 1).toSorted((a, b) => many(b) - many(a));
  const { stranded } = session.hud;
  return (
    <>
      <h3>Airfields</h3>
      <ul className="raids">
        {used.map((f) => (
          <li key={f.row}>
            <button className="link" disabled={f.hex < 0} onClick={() => desk.goTo(f.x, f.z)}>
              {fieldName(session, f)}
            </button>
            <Tip text={[parked(f), state(f)].filter(Boolean).join(". ")}>
              <b tabIndex={0} className={f.fit < 0.8 ? "bad" : ""}>
                {Math.round(f.fighters)} + {Math.round(f.bombers)}
              </b>
            </Tip>
          </li>
        ))}
        {stranded >= 5 && (
          <li>
            <span>On the move, or no field</span>
            <b className="bad">{Math.round(stranded)}</b>
          </li>
        )}
      </ul>
    </>
  );
}

/** The panel for the aircraft. */
export function AirWar() {
  const { session, settings } = useDesk();
  const icon = (craft: "fighter" | "levelBomber") => {
    const sign = trackSign({ symbol: "plane", craft }, settings.signs);
    return (
      <svg width="18" height="18" viewBox="0 0 100 100" aria-hidden="true">
        {sign.strokes.map((s) => (
          <path
            key={s.d}
            d={s.d}
            stroke="currentColor"
            strokeWidth={sign.pen}
            fill={s.solid ? "currentColor" : "none"}
          />
        ))}
      </svg>
    );
  };
  const { hud, catalog, watching } = session;
  const n = Math.round;
  const lost = [
    ["In air fights", hud.lostFights],
    ["To guns", hud.lostGuns],
    ["On the ground", hud.lostGround],
    ["Accidents and wear", hud.lostWear],
  ] as const;
  const all = lost.reduce((sum, [, v]) => sum + v, 0);
  return (
    <>
      <h2>
        Aircraft <About name="How the air war works" text={RULES} />
      </h2>
      {hud.sky > 1 && <p className="bad">The weather keeps two in five on the ground</p>}
      <table className="fleet">
        <thead>
          <tr>
            <th scope="col" aria-label="Side" />
            <th scope="col">Fighters</th>
            <th scope="col">Bombers</th>
            <th scope="col">Lost</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{watching ? session.theatre.sides[0] : "Ours"}</th>
            <td>
              {n(hud.fighters)} {hud.fighters < hud.fightersFull && <small>of {n(hud.fightersFull)}</small>}
            </td>
            <td>
              {n(hud.bombers)} {hud.bombers < hud.bombersFull && <small>of {n(hud.bombersFull)}</small>}
            </td>
            <td>
              <Tip
                text={lost.map(([what, v]) => (
                  <span key={what} className="line">
                    {what} <b>{n(v)}</b>
                  </span>
                ))}
              >
                <b tabIndex={0}>{n(all)}</b>
              </Tip>
            </td>
          </tr>
          <tr>
            <th scope="row">{watching ? session.theatre.sides[1] : "Enemy, about"}</th>
            <td>{n(hud.foeFighters)}</td>
            <td>{n(hud.foeBombers)}</td>
            <td>{n(hud.foeLost)}</td>
          </tr>
        </tbody>
      </table>
      <p>
        Sky over the front{" "}
        <b className={hud.skyShare > 0.55 ? "good" : hud.skyShare < 0.45 ? "bad" : ""}>
          {percent(hud.skyShare)} {watching ? session.theatre.sides[0] : "ours"}
        </b>
      </p>
      {!watching && (
        <>
          <h3>{icon("fighter")} Fighters</h3>
          <Share
            job={0}
            name="On guard"
            about="They keep enemy bombers off your troops. The others escort your bombers."
          />
          <h3>{icon("levelBomber")} Bombers</h3>
          {JOBS.slice(1).map((k, i) => (
            <Share
              key={k}
              job={i + 1}
              name={catalog.missions[i + 1]}
              about={
                <>
                  {MISSIONS[i + 1]}
                  <br />
                  <b>Now:</b> {effect(catalog, k, hud[`fly${i + 1}` as "fly1"])}.
                </>
              }
            />
          ))}
        </>
      )}
      <Targets />
      <Bases />
    </>
  );
}

/** On the card of a unit or a town of the enemy: sends the bombers there. */
export function Raid({
  aim,
  at,
  name,
}: {
  aim: "unit" | "port" | "field" | "town";
  at: number;
  name: string;
}) {
  const desk = useDesk();
  const { session } = desk;
  const { hud, catalog, targets } = session;
  if (session.watching || !hud.airfields || hud.bombers < 1) return null;
  const row = catalog.aims.indexOf(aim);
  const i = targets.findIndex((t) => t.aim === row && t.at === at);
  if (i >= 0 && targets[i].chosen)
    return (
      <p className="dim">
        Our bombers go for {aim === "unit" ? "it" : named(session, targets[i])[0]}:{" "}
        <b>{named(session, targets[i])[1]}</b> in {days(1)}.{" "}
        <button className="link" onClick={() => desk.send("target", catalog.aims.length, i)}>
          Stop
        </button>
      </p>
    );
  return (
    <button className="big" onClick={() => desk.send("target", row, at) && desk.learn("wing")}>
      <Bomb size={15} /> {name}
    </button>
  );
}

/** The airfield of a town, and what bombs could do there. */
export function TownField({ id }: { id: number }) {
  const { session } = useDesk();
  const { catalog, towns, airfields } = session;
  const at = airfields.findIndex((f) => f.hex === towns[id].hex);
  const f = airfields[at];
  const foe = towns[id].side !== session.side;
  const { port, size } = catalog.towns[id];
  return (
    <>
      {f && (
        <p>
          {fieldName(session, f)} airfield{" "}
          <b>{f.open > 0 ? `${foe && f.fighters + f.bombers >= 1 ? "about " : ""}${parked(f)}` : ""}</b>
          {state(f) && <span className="dim"> {state(f)}</span>}
        </p>
      )}
      {foe && f && f.open >= 0 && <Raid aim="field" at={at} name="Bomb the airfield" />}
      {foe && port > 0 && size < 4 && <Raid aim="port" at={id} name="Bomb the port" />}
      {foe && <Raid aim="town" at={id} name="Bomb the town" />}
    </>
  );
}
