import { type ReactNode, useState } from "react";
import { Tip } from "./kit.tsx";

type Problem = { id: string; title: ReactNode; how: string; grave: number; go: () => void };
export function Checklist({
  folded,
  fold,
  title = "To do",
  extra,
  problems: bad,
  children,
  compact,
  issuesTitle = "Issues",
}: {
  folded: boolean;
  fold: () => void;
  title?: string;
  extra?: ReactNode;
  problems: Problem[];
  children: ReactNode;
  compact?: ReactNode;
  issuesTitle?: string;
}) {
  const [wrong, look] = useState(false);
  const [asked, ask] = useState("");
  const told = bad.find((i) => i.id === asked) ?? bad[0];
  return (
    <section id="todo" aria-label="To do">
      <header>
        <Tip text={folded ? "Show what to do next" : "Hide the list"}>
          <button
            aria-expanded={!folded}
            aria-pressed={!wrong}
            onClick={wrong && !folded ? () => look(false) : fold}
          >
            {title}
          </button>
        </Tip>
        <Tip text="The worst things wrong right now">
          <button
            aria-pressed={wrong}
            onClick={() => {
              if (folded) fold();
              look(folded || !wrong);
            }}
          >
            {issuesTitle}
            {bad.length > 0 && <b className="count">{bad.length}</b>}
          </button>
        </Tip>
        {!folded && !wrong && extra}
      </header>
      {!folded && wrong && (
        <ul>
          {bad.map((i, n) => (
            <li key={i.id} className={`issue ${i.grave >= 70 ? "urgent" : ""}`}>
              <span className="dim">{n + 1}</span>
              <Tip text={i.how}>
                <button onClick={() => (ask(i.id), i.go())}>
                  <b>{i.title}</b>
                  {i === told && <p>{i.how}</p>}
                </button>
              </Tip>
            </li>
          ))}
          {!bad.length && <li className="ask">Nothing is wrong just now</li>}
        </ul>
      )}

      {folded ? compact && <ul>{compact}</ul> : !wrong && <ul>{children}</ul>}
    </section>
  );
}

export function Check({ done, urgent, children }: { done: boolean; urgent?: boolean; children: ReactNode }) {
  return (
    <li className={`${done ? "done" : ""} ${urgent ? "urgent" : ""}`}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <rect x="1.5" y="1.5" width="13" height="13" rx="2" />
        {done && <path d="M4 8.300l2.800 2.900L12.300 4.800" />}
      </svg>
      {children}
    </li>
  );
}
export function Progress({
  safe,
  behind,
  lost,
  label,
}: {
  safe: number;
  behind: number;
  lost: number;
  label: string;
}) {
  return (
    <span className="progress" role="img" aria-label={label}>
      {[safe, behind, lost].map((n, i) => (
        <i key={i} style={{ flex: Math.max(0, n) }} />
      ))}
    </span>
  );
}
