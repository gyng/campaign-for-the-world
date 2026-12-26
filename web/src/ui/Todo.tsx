import { Check, Checklist } from "./Checklist.tsx";
// The list `steps.ts` works out, with boxes to tick. When a chain is finished the player picks the next one.
import { useEffect, useState } from "react";
import { hint } from "../data/touch.ts";
import { NEXT, OTHER } from "../data/todo.ts";
import { useDesk } from "./desk.ts";
import { MOST, issues } from "./issues.ts";
import { Tip } from "./kit.tsx";
import { Rich } from "./Rich.tsx";
import { type Chain, type Step, steps } from "./steps.ts";

const LINES = 3;
/** Seconds a finished line stays, struck out. */
const LINGER = 4;
const FOLD = "africa.todo";

export function Todo() {
  const desk = useDesk();
  const [folded, setFolded] = useState(localStorage.getItem(FOLD) === "folded");
  /** The chain in hand, or none while the player picks. */
  const { chores } = desk;
  const { picked } = chores;
  const pick = (id: string | null) => {
    chores.picked = id;
    desk.touch();
  };

  const now = performance.now() / 1000;
  const { trouble, first, more, goal } = steps(desk);
  const chains = [first, ...more];
  const isDone = (s: Step) => chores.done.has(s.id);
  const open = (c: Chain) => c.steps.some((s) => !isDone(s));
  let ticked = false;
  let mine = chains.find((c) => c.id === picked);
  for (const s of [...chains.flatMap((c) => c.steps), goal]) {
    if (s.have < s.want || isDone(s)) continue;
    chores.done.set(s.id, chores.fresh ? -LINGER : now);
    ticked ||= !chores.fresh && !!mine?.steps.includes(s);
  }
  chores.fresh = false;
  const lingers = (s: Step) => isDone(s) && now - (chores.done.get(s.id) ?? 0) < LINGER;
  // A finished chain stays until its last tick has been seen.
  if (mine && !open(mine) && !mine.steps.some(lingers)) mine = undefined;
  const offers = mine ? [] : more.filter(open).slice(0, LINES);

  const just = mine?.steps.filter(lingers) ?? [];
  const todo = [...trouble, ...(mine?.steps ?? [])]
    .filter((s) => !isDone(s))
    .slice(0, Math.max(1, LINES - just.length));
  const inHand = todo[0];
  const shown = [...trouble, ...(mine?.steps ?? [])].filter((s) => todo.includes(s) || just.includes(s));

  useEffect(() => {
    if (ticked) desk.sound("done");
    desk.step = folded ? null : (inHand ?? null);
    for (const el of document.querySelectorAll<HTMLElement>("[data-for]"))
      el.classList.toggle("lit", !!desk.step?.lights && el.dataset.for === desk.step.lights);
  });

  const fold = () => {
    localStorage.setItem(FOLD, folded ? "open" : "folded");
    setFolded(!folded);
  };
  return (
    <Checklist
      folded={folded}
      fold={fold}
      title={mine?.title}
      problems={issues(desk)
        .slice(0, MOST)
        .map((i) => ({ ...i, title: <Rich text={i.title} /> }))}
      extra={
        mine && (
          <Tip text="Follow something else">
            <button className="other" onClick={() => pick(null)}>
              {OTHER}
            </button>
          </Tip>
        )
      }
    >
      {" "}
      {shown.map((s) => (
        <Line key={s.id} step={s} done={isDone(s)} how={s === inHand} urgent={trouble.includes(s)} />
      ))}
      {offers.length > 0 && <li className="ask">{NEXT}</li>}
      {offers.map((c) => (
        <li key={c.id} className="offer">
          <button onClick={() => pick(c.id)}>
            <b>{c.title}</b>
            <span className="dim">{c.why}</span>
          </button>
        </li>
      ))}
      <Line step={goal} done={isDone(goal)} />
    </Checklist>
  );
}
function Line({ step, done, how, urgent }: { step: Step; done: boolean; how?: boolean; urgent?: boolean }) {
  const desk = useDesk();
  const { where, have, want } = step;
  const text = (
    <button disabled={!where} onClick={() => where && desk.goTo(where.x, where.z)}>
      <b>
        <Rich text={step.title} />
      </b>
      {want > 1 && (
        <span className="dim">
          {" "}
          {done ? want : have} of {want}
        </span>
      )}
      {how && <p>{hint(step.how)}</p>}
    </button>
  );
  return (
    <Check done={done} urgent={urgent}>
      {where ? <Tip text="Look there">{text}</Tip> : text}
    </Check>
  );
}
