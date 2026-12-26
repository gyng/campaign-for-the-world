// The signs that each army's own staffs drew, as strokes in a square of 100. The counters and the small icons share them.
// Drawn anew after the wartime manuals:
// - German: "German Military Symbols", US War Department, January 1944, with the older signs beside the current ones.
// - British: Field Service Pocket Book, Part I, Pamphlet No. 6A, "Conventional Military Symbols", July 1943.
// - Japanese: TM-E 30-480, chapter XII, after the Japanese Field Service Regulations of August 1940.
// - American: FM 21-30, October 1943. These are the boxes that NATO took over.
// - Italian and Turkish: FM 30-22, "Foreign Conventional Signs and Symbols", July 1942.
// - Soviet: "Handbook on USSR Military Forces", TM 30-430, chapter XII, October 1946.
// Ship and aircraft profiles after ONI 201, ONI 223 and the Army–Navy Aircraft Recognition Manual.
// Air staffs also after the 1943 Pocket Book on the German Army §47 and FM 30-22. RAF plaques after
// Historic England, Military Command and Control, vol. 3 §10.4. NATO tracks after MIL-STD-2525B Change 2.
import type { Face } from "./face.ts";

export type Stroke = { d: string; solid?: boolean };
export type Arm = Exclude<Face["symbol"], "ships" | "plane">;
type Style = "nato" | "box" | "german" | "british" | "italian" | "japanese" | "soviet" | "turkish";

/** Whose signs a nation's units wear. An army that is not here has NATO's: we found no manual of its own. */
const STAFF: Record<string, Style> = {
  german: "german",
  italian: "italian",
  commonwealth: "british",
  british: "british",
  japanese: "japanese",
  american: "box",
  soviet: "soviet",
  turkish: "turkish",
};

/** Wars from this day on are drawn with the boxes of NATO, whoever fights. */
const MODERN = "1946";
let modern = false;
/** Says on which day the war begins. */
export const staffs = (from: string) => void (modern = from >= MODERN);
/** Whose signs a nation wears in this war. */
export const styleOf = (nation: string): Style => (modern ? "nato" : (STAFF[nation] ?? "nato"));

/** What stands in a box. */
export type Part = "slash" | "back" | "middle" | "oval" | "dot";
const BOX: Record<Arm, Part[]> = {
  armour: ["oval"],
  recon: ["slash"],
  foot: ["slash", "back"],
  motor: ["slash", "back", "middle"],
  guns: ["dot"],
};
/** In 1943 trucks were only a note beside the box, and cavalry in vehicles had the oval of armour too. */
const BOX_1943 = { ...BOX, motor: BOX.foot, recon: ["slash", "oval"] as Part[] };

const line = (d: string): Stroke => ({ d });
const solid = (d: string): Stroke => ({ d, solid: true });
const ring = (x: number, y: number, r: number) =>
  line(`M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`);

/** A headquarters flag on its pole. The flag tells the size, and the arm stands at the foot. */
function german(arm: Arm, size: string): Stroke[] {
  // A ring and a ribbon on top mark the parts of a panzer division.
  const part = !size.startsWith("XX") && (arm === "armour" || arm === "recon");
  const y = part ? 20 : 8;
  const flag =
    size === "XXXX"
      ? [
          line(`M34 ${y}H84V${y + 46}H34Z`),
          solid(`M34 ${y}H59V${y + 23}H34Z`),
          solid(`M59 ${y + 23}H84V${y + 46}H59Z`),
        ]
      : size === "XXX"
        ? [
            line(`M34 ${y}H84V${y + 46}H34Z`),
            solid(`M34 ${y}H84L59 ${y + 23}Z`),
            solid(`M34 ${y + 46}H84L59 ${y + 23}Z`),
          ]
        : size === "XX"
          ? [
              line(`M34 ${y}L92 ${y + 23}L34 ${y + 46}`),
              solid(`M34 ${y}L92 ${y + 23}L34 ${y + 15}Z`),
              solid(`M34 ${y + 46}L92 ${y + 23}L34 ${y + 31}Z`),
            ]
          : size === "X"
            ? [line(`M34 ${y}L90 ${y + 21}L34 ${y + 42}M34 ${y + 21}H90`)]
            : size === "III"
              ? [solid(`M34 ${y}H78V${y + 36}H34Z`)]
              : [solid(`M34 ${y}L82 ${y + 19}L34 ${y + 38}Z`)];
  const foot: Record<Arm, Stroke[]> = {
    foot: [line(`M34 ${y}V96`)],
    armour: [line(`M34 ${y}V72M8 72H48L62 94H22Z`)],
    motor: [line(`M34 ${y}V96`), ring(24, 80, 9), ring(44, 80, 9)],
    guns: [line(`M34 ${y}V97M20 70V90M48 70V90`)],
    recon: [line(`M34 ${y}V74M6 95C6 84 16 80 26 80C30 69 54 68 60 80V95Z`)],
  };
  const top = part ? [ring(34, 12, 7), line("M42 12q6-7 12 0t12 0")] : [];
  return [...top, ...flag, ...foot[arm]];
}

/** A flag for the size, with the arm on top of its corner. Regiments and battalions share a flag. */
function british(arm: Arm, size: string): Stroke[] {
  const flag = size.startsWith("XX")
    ? "M20 46H92L74 70L92 94H20Z"
    : size === "X"
      ? "M20 46L92 70L20 94Z"
      : "M20 46H92V94H20ZM56 46V94M20 70H92";
  const top: Record<Arm, Stroke[]> = {
    foot: [line("M20 46V10")],
    motor: [line("M20 46V28"), ring(11, 14, 7), ring(31, 14, 7)],
    armour: [line("M20 46V20H46V46Z")],
    recon: [line("M10 46L28 14L46 46ZM10 46L37 30")],
    guns: [line("M20 46V6M8 14V34M32 14V34")],
  };
  return [line(flag), ...top[arm]];
}

const STAR = "M50 36L73 76H27ZM50 90L27 50H73Z";
/** A flag on a circle, or a star for a brigade. Tanks have a diamond, and wheels at the sides mean trucks. */
function japanese(arm: Arm, size: string): Stroke[] {
  const gun = "M50 40V6M26 22H74M20 8Q32 22 20 36M80 8Q68 22 80 36";
  const horse = [line("M50 38V6"), solid("M50 6L80 12L50 20Z")];
  if (size === "X") {
    if (arm === "armour") return [line(STAR), line("M50 2L62 19L50 36L38 19Z")];
    if (arm === "guns") return [line(STAR), line(gun)];
    if (arm === "recon") return [line(STAR), ...horse];
    return arm === "motor" ? [line(STAR), ring(12, 63, 8), ring(88, 63, 8)] : [line(STAR)];
  }
  // A division on wheels has a sign of its own.
  if (size === "XX" && arm === "motor")
    return [
      line("M26 62H74V88H26ZM14 64Q8 75 14 86M86 64Q92 75 86 86M50 62V4L94 18L50 32"),
      solid("M70 11L94 18L70 26Z"),
    ];
  const base = arm === "armour" ? [line("M50 50L66 73L50 96L34 73Z")] : [ring(50, 74, 20)];
  if (size === "III" && arm !== "armour") base.push(solid("M43 74a7 7 0 1 0 14 0a7 7 0 1 0-14 0Z"));
  if (arm === "motor") base.push(ring(14, 74, 8), ring(86, 74, 8));
  const pole = arm === "armour" ? 50 : 54;
  if (size === "XX") return [...base, line(`M50 ${pole}V4L94 18L50 32`), solid("M70 11L94 18L70 26Z")];
  if (arm === "guns") return [...base, line(gun), line("M50 40V54")];
  if (arm === "recon") return [...base, ...horse, line("M50 38V54")];
  return [...base, line(`M50 ${pole}V6H90V32H50`)];
}

/** A flag for the size: bars along an army's, bars at both ends of a corps's, a swallow's tail for a division or a
 * brigade, a plain one for a regiment and a pennant below that. Cavalry has the lower half black. The manual tells the
 * other arms apart by letters. Here they have its signs for tanks, guns and cars under the flag. */
function soviet(arm: Arm, size: string): Stroke[] {
  const flag =
    size === "XXXX"
      ? "M24 6H92V50H24ZM24 15H92M24 41H92"
      : size === "XXX"
        ? "M24 6H92V50H24ZM35 6V50M81 6V50"
        : size === "XX" || size === "X"
          ? "M24 6H92L74 28L92 50H24Z"
          : size === "III"
            ? "M24 6H92V50H24Z"
            : "M24 6L86 28L24 50Z";
  const foot: Record<Arm, Stroke[]> = {
    foot: [],
    armour: [line("M40 76L64 60L88 76L64 92Z")],
    motor: [line("M36 68H92"), ring(49, 79, 8), ring(79, 79, 8)],
    guns: [line("M52 62V92M64 56V98M76 62V92")],
    recon: [line("M42 62H74a14 14 0 0 1 0 28H42Z")],
  };
  return [line("M24 6V96M14 96H34"), line(flag), ...foot[arm]];
}

/** An army or a corps has a banner that hangs from a bar, a division a swallow's tail, and a regiment a pennant. The fast
 * divisions had the lower half black. Guns have two ticks at the top of the pole, tanks a dome at its foot, and
 * motorized troops an axle. */
function italian(arm: Arm, size: string): Stroke[] {
  const fast = arm === "recon";
  const top = arm === "guns" ? [line("M18 4V18M38 4V18")] : [];
  const foot: Record<Arm, Stroke[]> = {
    foot: [],
    recon: [],
    guns: [],
    armour: [solid("M10 96a18 14 0 0 1 36 0Z")],
    motor: [line("M10 92H46M10 86V98M46 86V98")],
  };
  if (size === "XXXX" || size === "XXX") {
    const hung = size === "XXXX" ? "M26 24H74V84L50 66L26 84Z" : "M26 24H74V74H26Z";
    return [
      line(`M50 4L16 24H84ZM50 ${size === "XXXX" ? 66 : 74}V92`),
      line(hung),
      ...(fast ? [solid(size === "XXXX" ? "M74 24V84L50 66L38 75Z" : "M74 24V74H26Z")] : []),
      ...(arm === "motor"
        ? [line("M32 92H68M32 86V98M68 86V98")]
        : arm === "armour"
          ? [solid("M32 97a18 14 0 0 1 36 0Z")]
          : []),
      ...(arm === "guns" ? [line("M40 2V14M60 2V14")] : []),
    ];
  }
  const pole = line("M28 4V96");
  if (size === "XX" || size === "X")
    return [
      pole,
      ...top,
      line("M28 18H92L68 40L92 62H28Z"),
      ...(fast ? [solid("M28 62L68 40L92 62Z")] : []),
      ...foot[arm],
    ];
  const flag = size === "III" ? [line("M28 16L86 40L28 64Z")] : [solid("M28 16H84L28 58Z")];
  return [
    pole,
    ...top,
    ...flag,
    ...(fast && size === "III" ? [solid("M28 40H86L28 64Z")] : []),
    ...foot[arm],
  ];
}

/** Black and white flags: a square for an army or a regiment, a swallow's tail for a corps, and a pennant for the rest.
 * Tanks have a slab at the foot, trucks wheels, guns two lines, and cavalry a streamer at the top. */
function turkish(arm: Arm, size: string): Stroke[] {
  const flag: Record<string, Stroke[]> = {
    XXXX: [line("M30 14H86V62H30Z"), solid("M30 14H86L58 38Z"), solid("M30 62H86L58 38Z")],
    XXX: [line("M30 14H92L74 38L92 62H30Z"), solid("M30 14H92L74 38H30Z")],
    XX: [line("M30 14L86 38L30 62Z"), solid("M30 14L86 38H30Z")],
    X: [line("M30 14L86 38L30 62Z"), solid("M30 14L72 32H30Z"), solid("M30 62L72 44H30Z")],
    III: [solid("M30 14H80V56H30Z")],
  };
  const extra: Record<Arm, Stroke[]> = {
    foot: [],
    recon: [line("M30 6q8 6 18-1")],
    guns: [line("M18 66V90M42 66V90")],
    armour: [solid("M12 86H52L46 97H6Z")],
    motor: [line("M8 82H52"), ring(15, 90, 6), ring(45, 90, 6)],
  };
  return [line("M30 6V96"), ...(flag[size] ?? [solid("M30 14L82 36L30 58Z")]), ...extra[arm]];
}

export type Look = Pick<Face, "signs" | "size"> & { nation: string; symbol: Arm };
const DRAW = { german, british, italian, japanese, soviet, turkish };

/** The strokes of a period sign, or the parts of a box. */
export function signOf({
  signs,
  nation,
  symbol,
  size: whole,
}: Look): { strokes: Stroke[] } | { box: Part[] } {
  const one = signs === "american" ? "box" : signs;
  const style = one === "period" ? styleOf(nation) : one;
  if (style === "nato") return { box: BOX[symbol] };
  // We have no Japanese sign above a division.
  const size = style === "japanese" && whole.startsWith("XX") ? "XX" : whole;
  return style === "box" ? { box: BOX_1943[symbol] } : { strokes: DRAW[style](symbol, size) };
}
