// The whole sea in a corner, as on land. Click or drag on it to look there.
import { type PointerEvent, useEffect, useRef } from "react";
import { SEA_LOOK, SIDE_LINES } from "../data/narrows.ts";
import type { Bridge } from "./bridge.ts";
import type { Point } from "./day.ts";
import { KM } from "./water.ts";

/** The most room that it takes, in pixels, as on land. */
const [MOST_WIDE, MOST_TALL] = [246, 170];
/** Seconds between two pictures of it. */
const REST = 0.1;

export function Mini({ bridge }: { bridge: Bridge }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [wide, high] = bridge.day.catalog.size;
  /** Pixels to a kilometre. */
  const K = Math.min(MOST_WIDE / wide, MOST_TALL / high);
  const [w, h] = [Math.round(wide * K), Math.round(high * K)];
  // The buttons stand on top of it.
  useEffect(() => document.documentElement.style.setProperty("--mini", `${h}px`), [h]);

  useEffect(() => {
    let [next, last] = [0, 0];
    const turn = (now: number) => {
      next = requestAnimationFrame(turn);
      const g = canvas.current?.getContext("2d");
      // It is hidden on a small screen.
      if (!g || !canvas.current?.offsetParent || now - last < REST * 1000) return;
      last = now;
      paint(g, bridge, K, w, h);
    };
    next = requestAnimationFrame(turn);
    return () => cancelAnimationFrame(next);
  }, [bridge, K, w, h]);

  const look = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.type === "pointermove" && !(e.buttons & 1)) return;
    const box = e.currentTarget.getBoundingClientRect();
    bridge.goToSea((e.clientX - box.left) / K, (e.clientY - box.top) / K);
  };
  return (
    <canvas
      id="mini"
      ref={canvas}
      width={w * 2}
      height={h * 2}
      style={{ width: w, height: h }}
      aria-label="Map of the whole sea"
      onPointerDown={look}
      onPointerMove={look}
    />
  );
}

function paint(g: CanvasRenderingContext2D, bridge: Bridge, K: number, w: number, h: number) {
  const { day, view } = bridge;
  const { catalog } = day;
  const line = (points: Point[]) => {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x * K, y * K) : g.moveTo(x * K, y * K)));
  };
  const box = (x: number, y: number, size: number, colour: string) => {
    g.fillStyle = "#14130f";
    g.fillRect(x * K - size / 2 - 1, y * K - size / 2 - 1, size + 2, size + 2);
    g.fillStyle = colour;
    g.fillRect(x * K - size / 2, y * K - size / 2, size, size);
  };
  const dot = (x: number, y: number, size: number, colour: string) => {
    g.beginPath();
    g.arc(x * K, y * K, size, 0, 7);
    g.fillStyle = colour;
    g.fill();
  };
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#17323cd9";
  g.fillRect(0, 0, w, h);
  for (const { points, shoal } of catalog.coasts) {
    if (shoal) continue;
    line(points);
    g.fillStyle = "#8a7a55";
    g.fill();
  }
  for (const cell of day.squalls) {
    const x = (cell.x + cell.wx * day.since) * K,
      y = (cell.y + cell.wy * day.since) * K,
      r = cell.radius * K;
    const mist = g.createRadialGradient(x, y, 0, x, y, r);
    mist.addColorStop(0, "#dae1e8cc");
    mist.addColorStop(0.75, "#b4bec9a0");
    mist.addColorStop(1, "#b4bec900");
    g.fillStyle = mist;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // The course, and where it ends.
  const { lead } = day;
  line([[lead.x, lead.y], ...lead.course]);
  g.lineWidth = 1;
  g.strokeStyle = `${SEA_LOOK.course}90`;
  g.stroke();
  g.beginPath();
  g.arc(catalog.goal[0] * K, catalog.goal[1] * K, 3.5, 0, 7);
  g.strokeStyle = SEA_LOOK.turn;
  g.stroke();
  // Only what has been sighted, and as large as the doubt about where it is.
  for (const c of day.contacts) {
    if (c.harmless) continue;
    if (c.wide * K > 3) {
      g.beginPath();
      g.arc(c.x * K, c.y * K, c.wide * K, 0, 7);
      g.strokeStyle = `${SIDE_LINES[1]}a0`;
      g.stroke();
    }
    box(c.x, c.y, 4, SIDE_LINES[1]);
  }
  for (const s of day.ships) {
    if (day.crew(s.id).water) dot(s.x, s.y, 2.5, SEA_LOOK.danger);
    if (s.fate !== "sails" && s.fate !== "behind") continue;
    if (catalog.groups[catalog.ships[s.id].group].side) continue;
    if (s.fate === "behind") dot(s.x, s.y, 2, SEA_LOOK.turn);
    else dot(s.x, s.y, 1.2, "#fff4dc");
  }
  box(lead.x, lead.y, 4, SIDE_LINES[0]);
  for (const f of bridge.mine) if (f.stand === "air") dot(f.x, f.y, 1.5, SIDE_LINES[0]);
  // What the screen shows.
  const { camera } = view;
  const corners = [
    [0, 0],
    [innerWidth, 0],
    [innerWidth, innerHeight],
    [0, innerHeight],
  ].map(([x, y]) => camera.ground(x, y));
  if (corners.some((p) => !p)) return;
  line(corners.map((p): Point => [(p?.x ?? 0) / KM, (p?.z ?? 0) / KM]));
  g.closePath();
  g.strokeStyle = "#fff4dc";
  g.stroke();
}
