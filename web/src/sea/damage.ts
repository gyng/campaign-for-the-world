import type { Ship } from "./day.ts";

export type Harm = { lost: number; saved: number; strained: number };
export const limitOf = (harm: Harm, coast: boolean, towed: boolean) =>
  towed ? harm.saved : coast ? harm.strained : harm.lost;
export const level = (flood: number) =>
  flood <= 0 ? 0 : Math.min(1, Math.max(1, Math.round(flood * 20)) / 20);
export const trendOf = (before: number, now: number) => (now > 0 ? Math.sign(now - before) : 0);
export const shortShip = (name: string) => name.replace(/^H(MA|M)S /, "").split(" ")[0];

export function report(s: Ship, name: string, kind: string, tow: string | undefined, trend: number) {
  const lines = [name + ", " + kind];
  if (s.fate === "sunk") return [...lines, "Sunk"];
  if (s.fire > 0) lines.push("On fire");
  if (s.flood > 0)
    lines.push(
      Math.max(1, Math.round(s.flood * 100)) +
        "% flooded" +
        (trend < 0 ? ", crew is winning" : trend > 0 ? ", crew is losing" : ""),
    );
  if (tow) lines.push("Towed by " + tow);
  else if (s.coast) lines.push("By the coast");
  else if (s.fate === "behind") lines.push("Falling behind");
  const knots = Math.round(s.knots);
  return [...lines, knots + (knots === 1 ? " knot" : " knots")];
}
