// Every unit you have, along the bottom.
import { useRef } from "react";
import { STATES, fullName, percent } from "../data/words.ts";
import { useDesk } from "./desk.ts";
import { faceOf, picture } from "./faces.ts";
import { Gear, Tip } from "./kit.tsx";
import { TipName } from "./UnitName.tsx";
import { worry } from "./worry.ts";

export function Strip() {
  const desk = useDesk();
  const { session } = desk;
  const { catalog } = session;
  const all = desk.order();
  /** Each unit's strength when it was last drawn, and how often it has been hit. */
  const known = useRef(new Map<number, { strength: number; hits: number }>());
  const hits = (id: number, strength: number) => {
    const was = known.current.get(id) ?? { strength, hits: 0 };
    if (strength < was.strength - 0.004) was.hits++;
    was.strength = strength;
    known.current.set(id, was);
    return was.hits;
  };
  /** The key that picks it: its group's, or its place in the row if no group has that key. */
  const number = (id: number, place: number) => {
    const group = desk.groups.findIndex((g) => g?.includes(id));
    if (group >= 0) return group + 1;
    const taken = desk.groups[place]?.some((g) => session.units.has(g));
    return place < 9 && !taken ? place + 1 : 0;
  };
  return (
    <nav
      id="strip"
      aria-label="Units"
      className={all.length > 26 ? "many crowd" : all.length > 15 ? "many" : ""}
    >
      {all.map((u, i) => {
        const bad = worry(u, catalog.states, catalog.brokenAt);
        const hit = hits(u.id, u.strength);
        const side = i > 0 && all[i - 1].side !== u.side ? "apart" : "";
        return (
          <Tip
            key={u.id}
            text={
              <>
                <TipName id={u.id} />
                {bad?.text ?? STATES[catalog.states[u.state]]}, {percent(u.strength)} strong
                {u.delegated ? ", led by its commander" : ""}
              </>
            }
          >
            <button
              className={`${side} ${desk.picked.includes(u.id) ? "on" : ""} `}
              aria-label={fullName(session, u.id)}
              onClick={(e) => desk.pick(u.id, e.shiftKey)}
              onDoubleClick={() => desk.goTo(u.x, u.z, 22)}
            >
              <img
                key={hit}
                className={hit ? "hit" : ""}
                src={picture(faceOf(desk, u))}
                alt=""
                draggable={false}
              />
              {u.delegated > 0 && !session.watching && <Gear on />}
              {number(u.id, i) > 0 && !session.watching && <kbd>{number(u.id, i)}</kbd>}
            </button>
          </Tip>
        );
      })}
    </nav>
  );
}
