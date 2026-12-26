// Aircraft that pass over a battle. Ju 87 B: 11 m long, 13.8 m span. Hurricane I: 9.6 m long, 12.2 m span.
// Bf 109 F: 8.9 and 9.9. Il-2: 11.6 and 14.6.
// A5M4: 7.56 m long, 11 m span. I-16: 6.07 m long, 9 m span.
import { DUSTED, GLASS, Kit, PLAIN, RUBBER, STEEL, both, circle } from "./kit.ts";

export type Edge = [front: number, back: number, y: number, z: number, thick: number];
/** A wing panel between two cuts. */
export function panel(k: Kit, a: Edge, b: Edge, coat: string | number = 1) {
  for (const s of both) {
    const cut = ([front, back, y, z, t]: Edge) => {
      const mid = front - (front - back) * 0.3;
      return [
        [front, y, s * z],
        [mid, y + t / 2, s * z],
        [back, y, s * z],
        [mid, y - t / 2, s * z],
      ] as [number, number, number][];
    };
    const [p, q] = s > 0 ? [cut(a), cut(b)] : [cut(b), cut(a)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const low = i > 1 && coat === 1 ? "#9fb0b5" : coat;
      k.quad(p[i], p[j], q[j], q[i], low);
    }
    k.quad(q[0], q[1], q[2], q[3], coat);
  }
}
export function blades(k: Kit, x: number, y: number, long: number, count = 3) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.4;
    k.rod([x, y, 0], [x - 0.02, y + Math.cos(a) * long, Math.sin(a) * long], 0.1, 0.05, 4, RUBBER);
  }
}
type Flat = [number, number][];
/** A shape painted on top of both wings. `a` and `b` are the cuts of that panel. It lies on the wing, so it is cut
 * where the wing is thickest, and at its front and back edge. */
export function painted(
  k: Kit,
  a: Edge,
  b: Edge,
  shape: Flat,
  coat: string,
  lift = 0.02,
  sides: readonly number[] = both,
) {
  const at = (z: number) => {
    const t = (z - a[3]) / (b[3] - a[3]);
    const [front, back, y, , thick] = a.map((v, i) => v + (b[i] - v) * t);
    return { front, back, ridge: front - (front - back) * 0.3, y, top: y + thick / 2 };
  };
  // Keeps what is on one side of a line along the wing.
  const cut = (from: Flat, side: (x: number, z: number) => number) => {
    const kept: Flat = [];
    from.forEach((p, i) => {
      const q = from[(i + 1) % from.length];
      const [d, e] = [side(...p), side(...q)];
      if (d >= 0) kept.push(p);
      if (d >= 0 === e >= 0) return;
      const t = d / (d - e);
      kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    });
    return kept;
  };
  const fore = cut(
    cut(shape, (x, z) => x - at(z).ridge),
    (x, z) => at(z).front - x,
  );
  const aft = cut(
    cut(shape, (x, z) => at(z).ridge - x),
    (x, z) => x - at(z).back,
  );
  for (const [part, edge] of [
    [fore, "front"],
    [aft, "back"],
  ] as const) {
    if (part.length < 3) continue;
    const area = part.reduce((sum, [x, z], i) => {
      const [nx, nz] = part[(i + 1) % part.length];
      return sum + x * nz - nx * z;
    }, 0);
    for (const s of sides) {
      const p = part.map(([x, z]): [number, number, number] => {
        const w = at(z);
        const y = w.top + ((x - w.ridge) / (w[edge] - w.ridge)) * (w.y - w.top);
        return [x, y + lift, s * z];
      });
      if (area * s > 0) p.reverse();
      for (let i = 1; i < p.length - 1; i++) k.tri(p[0], p[i], p[i + 1], coat);
    }
  }
}
const oblong = (long: number, wide: number, x = 0, z = 0): Flat => [
  [x - long / 2, z - wide / 2],
  [x + long / 2, z - wide / 2],
  [x + long / 2, z + wide / 2],
  [x - long / 2, z + wide / 2],
];
const disc = (r: number, sides: number, x = 0, z = 0): Flat =>
  circle(r, sides).map(([a, b]) => [a + x, b + z]);
/** The four-sided points of a star. */
const star = (r: number, x = 0, z = 0): Flat[] =>
  Array.from({ length: 5 }, (_, i) => {
    const spot = (n: number, far: number): [number, number] => {
      const a = (n / 10) * Math.PI * 2;
      return [x + Math.cos(a) * far, z + Math.sin(a) * far];
    };
    return [[x, z], spot(i * 2 - 1, r * 0.4), spot(i * 2, r), spot(i * 2 + 1, r * 0.4)];
  });
export type Badge = [shape: Flat, coat: string][];
const [BLUE, RED, PALE, BLACK] = ["#2f4468", "#a83226", "#e9e4d2", "#1e1d1b"];
/** Red and blue on top of the wings of the RAF. */
export const roundel = (r: number, x: number, z: number): Badge => [
  [disc(r, 12, x, z), BLUE],
  [disc(r * 0.4, 8, x, z), RED],
];
/** On its sides: a yellow ring round the blue, then white and red. */
export const flank = (r: number, x: number, y: number): Badge => [
  [disc(r, 10, x, y), "#c9a637"],
  [disc(r * 0.84, 10, x, y), BLUE],
  [disc(r * 0.5, 8, x, y), PALE],
  [disc(r * 0.34, 8, x, y), RED],
];
/** In the Far East two blues and no red, which might be taken for a sun. */
export const eastern = (r: number, x: number, z: number): Badge => [
  [disc(r, 12, x, z), "#26406e"],
  [disc(r * 0.45, 9, x, z), "#9dc0d8"],
];
export const sun = (r: number, x: number, z: number): Badge => [[disc(r, 12, x, z), "#b5321f"]];
/** The German cross: black, with white along its arms and not at their ends. */
export const cross = (big: number, x: number, z: number): Badge => [
  [oblong(big, big * 0.46, x, z), PALE],
  [oblong(big * 0.46, big, x, z), PALE],
  [oblong(big, big * 0.25, x, z), BLACK],
  [oblong(big * 0.25, big, x, z), BLACK],
];
export const redStar = (r: number, x: number, z: number): Badge =>
  star(r, x, z).map((p): Badge[number] => [p, "#b3261c"]);
/** On a blue disc, with a red centre: the mark of American aircraft up to May 1942. */
export const starDisc = (r: number, x: number, z: number): Badge => [
  [disc(r, 12, x, z), "#2f4a86"],
  ...star(r * 0.96, x, z).map((p): Badge[number] => [p, PALE]),
  [disc(r * 0.3, 8, x, z), RED],
];
/** A white star between two bars. */
export const starBar = (r: number, x: number, z: number, along: boolean): Badge => [
  ...star(r, x, z).map((p): Badge[number] => [p, PALE]),
  ...[-1, 1].map((s): Badge[number] => [
    along ? oblong(r * 0.9, r * 0.5, x + s * r * 1.5, z) : oblong(r * 0.5, r * 0.9, x, z + s * r * 1.5),
    PALE,
  ]),
];
export function onWings(k: Kit, a: Edge, b: Edge, badge: Badge, sides: readonly number[] = both) {
  badge.forEach(([shape, coat], i) => painted(k, a, b, shape, coat, 0.02 + i * 0.008, sides));
}
/** On both sides of the body, `z` from its middle at the badge, and `lean` closer for each metre forward. */
export function onSides(k: Kit, badge: Badge, z: number, lean = 0, x0 = 0) {
  badge.forEach(([shape, coat], n) => {
    const area = shape.reduce((sum, [x, y], i) => {
      const [nx, ny] = shape[(i + 1) % shape.length];
      return sum + x * ny - nx * y;
    }, 0);
    for (const s of both) {
      const p = shape.map(([x, y]): [number, number, number] => [
        x,
        y,
        s * (z + (x - x0) * lean + n * 0.012),
      ]);
      if (area * s < 0) p.reverse();
      for (let i = 1; i < p.length - 1; i++) k.tri(p[0], p[i], p[i + 1], coat);
    }
  });
}
/** Red, white and blue on the fin, or two blues. */
export function flash(k: Kit, x: number, y: number, z: number, high: number, east = false) {
  const strips = east ? ["#9dc0d8", "#26406e"] : [RED, PALE, BLUE];
  strips.forEach((coat, i) => onSides(k, [[oblong(0.22, high, x - i * 0.22, y), coat]], z));
}
/** White round the tail over Africa, yellow over Russia. */
function stuka(band: string) {
  const k = new Kit(DUSTED);
  k.tube([
    [5.0, 0.0, 0.42, 0.34],
    [4.2, 0.0, 0.72, 0.5],
    [2.0, 0.1, 0.82, 0.56],
    [-0.5, 0.1, 0.78, 0.54],
    [-3.5, 0.18, 0.46, 0.34],
    [-5.6, 0.28, 0.16, 0.1],
  ]);
  k.box(1.2, 0.5, 0.5, 4.0, -0.7, 0, 0.8);
  k.rod([5.0, 0, 0], [5.6, 0, 0], 0.32, 0.06, 8, "#e6e0cc");
  blades(k, 5.25, 0, 1.7);
  // The long greenhouse, and a gun pointing back out of it.
  k.hull(
    [
      [1.9, 0.75, 0.42],
      [1.3, 1.28, 0.3],
      [-0.9, 1.32, 0.28],
      [-1.9, 0.75, 0.36],
    ],
    GLASS,
  );
  k.rod([-1.4, 1.1, 0], [-2.3, 1.4, 0], 0.04, 0.03, 4, STEEL);
  // The bent wing: down to the wheels, then up again.
  panel(k, [2.1, -1.2, -0.35, 0.4, 0.5], [2.0, -1.1, -0.95, 2.3, 0.44]);
  panel(k, [2.0, -1.1, -0.95, 2.3, 0.44], [1.1, -0.7, -0.1, 6.9, 0.14]);
  for (const s of both) {
    k.tube(
      [
        [2.3, -1.9, 0.3, 0.16],
        [1.6, -1.75, 0.62, 0.24],
        [0.6, -1.8, 0.5, 0.2],
        [-0.3, -1.9, 0.12, 0.06],
      ],
      7,
      0.92,
      s * 2.3,
    );
    k.rod([1.35, -1.2, s * 2.3], [1.35, -2.42, s * 2.3], 0.3, 0.3, 7, RUBBER);
  }
  onWings(k, [2.0, -1.1, -0.95, 2.3, 0.44], [1.1, -0.7, -0.1, 6.9, 0.14], cross(1.25, 0.35, 5.1));
  onSides(k, cross(0.72, -2.3, 0.16), 0.44, 0.08, -2.3);
  panel(k, [-4.1, -5.5, 0.42, 0.1, 0.16], [-4.3, -5.4, 0.42, 2.5, 0.08]);
  k.side(
    [
      [-4.2, 0.4],
      [-4.9, 1.7],
      [-5.6, 1.7],
      [-5.9, 0.2],
    ],
    -0.06,
    0.06,
  );
  k.side(
    [
      [-3.0, 0.62],
      [-3.0, -0.35],
      [-3.5, -0.3],
      [-3.5, 0.6],
    ],
    -0.4,
    0.4,
    band,
  );
  k.tube(
    [
      [2.6, -1.1, 0.06, 0.06],
      [2.0, -1.1, 0.26, 0.26],
      [0.6, -1.1, 0.24, 0.24],
      [-0.2, -1.1, 0.05, 0.05],
    ],
    7,
    "#55584c",
  );
  // Two dark greens over pale blue, in every theatre.
  return k.own("#66705c");
}
/** `east` is for Burma. In the desert it also had a filter against the dust under its nose. */
export function hurricane(east: boolean) {
  const k = new Kit(PLAIN);
  k.tube([
    [4.2, 0, 0.42, 0.36],
    [3.4, 0.02, 0.62, 0.46],
    [1.2, 0.1, 0.78, 0.5],
    [-0.6, 0.18, 0.82, 0.48],
    [-3.0, 0.16, 0.5, 0.3],
    [-5.1, 0.2, 0.14, 0.08],
  ]);
  k.rod([4.2, 0, 0], [4.9, 0, 0], 0.34, 0.05, 8, "#a3402f");
  blades(k, 4.45, 0, 1.65);
  k.hull(
    [
      [1.2, 0.8, 0.34],
      [0.7, 1.24, 0.24],
      [-0.3, 1.26, 0.24],
      [-0.9, 0.95, 0.28],
    ],
    GLASS,
  );
  // The belly radiator, and the deep Hawker wing.
  k.box(1.5, 0.45, 0.6, -0.3, -0.85, 0, 0.8);
  const [root, mid, tip]: Edge[] = [
    [2.2, -0.5, -0.4, 0.3, 0.44],
    [1.9, -0.45, -0.36, 2.2, 0.4],
    [1.15, -0.2, 0.0, 5.9, 0.14],
  ];
  panel(k, root, mid);
  panel(k, mid, tip);
  if (!east)
    k.hull(
      [
        [4.1, -0.3, 0.26],
        [4.0, -0.72, 0.22],
        [2.7, -0.62, 0.2],
        [2.6, -0.4, 0.3],
      ],
      0.9,
    );
  // Dark earth over the lighter paint, in slanting bands.
  const EARTH = east ? "#5d4a35" : "#77593a";
  const patch: Flat = [
    [2.2, 2.7],
    [2.2, 3.7],
    [-0.6, 3.0],
    [-0.6, 2.25],
  ];
  painted(k, mid, tip, patch, EARTH, 0.012);
  painted(
    k,
    mid,
    tip,
    patch.map(([x, z]) => [x, z + 2.2]),
    EARTH,
    0.012,
  );
  onSides(
    k,
    [
      [
        [
          [0.4, -0.2],
          [1.6, -0.2],
          [0.9, 0.36],
          [-0.3, 0.36],
        ],
        EARTH,
      ],
    ],
    0.5,
  );
  onWings(k, mid, tip, east ? eastern(0.6, 0.55, 4.4) : roundel(0.72, 0.55, 4.4));
  onSides(k, east ? eastern(0.3, -2.4, 0.18) : flank(0.44, -2.4, 0.18), 0.4, 0.08, -2.4);
  flash(k, -4.3, 0.85, 0.07, 0.6, east);
  panel(k, [-3.7, -5.0, 0.3, 0.08, 0.14], [-3.95, -4.9, 0.3, 1.7, 0.07]);
  k.side(
    [
      [-3.6, 0.4],
      [-4.4, 1.5],
      [-5.0, 1.45],
      [-5.35, 0.1],
    ],
    -0.05,
    0.05,
  );
  return k;
}
/** The Friedrich of 1941, with round wing tips and a round nose. */
function bf109(east: boolean) {
  const k = new Kit(DUSTED);
  k.tube([
    [3.35, 0.0, 0.34, 0.32],
    [2.6, 0.02, 0.5, 0.42],
    [1.1, 0.1, 0.64, 0.42],
    [-0.4, 0.16, 0.66, 0.4],
    [-2.4, 0.2, 0.36, 0.24],
    [-4.7, 0.3, 0.1, 0.06],
  ]);
  k.rod([3.35, 0, 0], [4.05, 0, 0], 0.33, 0.06, 8, "#4c5a3c");
  blades(k, 3.55, 0, 1.45);
  // The yellow under the engine and round the tail in Russia, so that the troops below knew them. The band was
  // white in the south.
  k.hull(
    [
      [3.2, -0.18, 0.28],
      [2.4, -0.5, 0.24],
      [1.4, -0.56, 0.22],
      [1.4, -0.3, 0.36],
    ],
    "#d0a531",
  );
  k.box(0.5, 0.62, 0.44, -2.9, 0.2, 0, east ? "#d0a531" : "#e9e4d2");
  k.hull(
    [
      [0.9, 0.7, 0.3],
      [0.4, 1.1, 0.22],
      [-0.6, 1.14, 0.22],
      [-1.5, 0.66, 0.24],
    ],
    GLASS,
  );
  panel(k, [1.5, -0.55, -0.38, 0.3, 0.3], [1.42, -0.42, -0.28, 1.6, 0.26]);
  panel(k, [1.42, -0.42, -0.28, 1.6, 0.26], [1.05, -0.12, 0.0, 4.4, 0.12]);
  panel(k, [1.05, -0.12, 0.0, 4.4, 0.12], [0.62, 0.2, 0.04, 4.92, 0.05]);
  onWings(k, [1.42, -0.42, -0.28, 1.6, 0.26], [1.05, -0.12, 0.0, 4.4, 0.12], cross(0.95, 0.5, 3.3));
  onSides(k, cross(0.56, -1.9, 0.2), 0.32, 0.06, -1.9);
  panel(k, [-3.7, -4.6, 0.5, 0.08, 0.1], [-3.95, -4.55, 0.5, 1.5, 0.05]);
  k.side(
    [
      [-3.5, 0.42],
      [-4.2, 1.36],
      [-4.7, 1.36],
      [-4.95, 0.3],
    ],
    -0.05,
    0.05,
  );
  return east ? k : k.own("#b79c6c");
}
/** Short, stubby and round: the Soviet fighter of the first summer. */
function polikarpov() {
  const k = new Kit(PLAIN);
  k.tube(
    [
      [2.5, 0, 0.5, 0.5],
      [2.3, 0, 0.66, 0.66],
      [1.1, 0, 0.7, 0.68],
      [0.0, 0.08, 0.66, 0.56],
      [-1.6, 0.12, 0.42, 0.32],
      [-3.4, 0.16, 0.12, 0.08],
    ],
    10,
  );
  k.rod([2.5, 0, 0], [2.95, 0, 0], 0.22, 0.05, 8, 0.8);
  for (const a of [0.6, 0.6 + Math.PI])
    k.rod([2.68, 0, 0], [2.66, Math.cos(a) * 1.4, Math.sin(a) * 1.4], 0.1, 0.05, 4, RUBBER);
  // An open cockpit behind a small windscreen.
  k.hull(
    [
      [0.35, 0.6, 0.26],
      [0.05, 0.96, 0.16],
      [-0.1, 0.96, 0.16],
      [-0.1, 0.6, 0.26],
    ],
    GLASS,
  );
  k.box(0.6, 0.04, 0.36, -0.42, 0.68, 0, RUBBER).ball(-0.4, 0.82, 0, 0.14, "#5a4a3a");
  k.hull([
    [-0.72, 0.6, 0.2],
    [-0.76, 0.94, 0.12],
    [-2.4, 0.46, 0.1],
  ]);
  panel(k, [1.35, -0.75, -0.32, 0.4, 0.34], [1.2, -0.72, -0.24, 1.5, 0.28]);
  panel(k, [1.2, -0.72, -0.24, 1.5, 0.28], [0.82, -0.5, 0.0, 4.0, 0.1]);
  panel(k, [0.82, -0.5, 0.0, 4.0, 0.1], [0.35, -0.2, 0.04, 4.5, 0.04]);
  onWings(k, [1.2, -0.72, -0.24, 1.5, 0.28], [0.82, -0.5, 0.0, 4.0, 0.1], redStar(0.56, 0.2, 2.9));
  onSides(k, redStar(0.3, -1.5, 0.12), 0.34, 0.1, -1.5);
  panel(k, [-2.4, -3.3, 0.24, 0.08, 0.1], [-2.65, -3.2, 0.24, 1.6, 0.05]);
  k.side(
    [
      [-2.3, 0.3],
      [-2.85, 1.2],
      [-3.3, 1.2],
      [-3.6, 0.1],
    ],
    -0.05,
    0.05,
  );
  return k;
}
/** The armoured attack aircraft, still with one seat in 1941. */
function il2() {
  const k = new Kit(PLAIN);
  k.tube([
    [5.0, 0.0, 0.42, 0.38],
    [4.1, 0.0, 0.66, 0.5],
    [1.8, 0.08, 0.84, 0.58],
    [-0.3, 0.1, 0.8, 0.54],
    [-3.2, 0.16, 0.46, 0.32],
    [-6.1, 0.24, 0.13, 0.08],
  ]);
  k.rod([5.0, 0, 0], [5.6, 0, 0], 0.36, 0.06, 8, 0.8);
  blades(k, 5.2, 0, 1.6);
  k.box(0.9, 0.24, 0.42, 2.7, 0.72, 0, 0.9);
  k.hull(
    [
      [1.5, 0.82, 0.34],
      [0.95, 1.28, 0.24],
      [0.1, 1.3, 0.24],
      [-0.2, 0.84, 0.3],
    ],
    GLASS,
  );
  // Behind the one seat the canopy ran down into the back.
  k.hull([
    [0.05, 0.84, 0.29],
    [0.05, 1.26, 0.22],
    [-1.9, 0.66, 0.16],
  ]);
  panel(k, [2.3, -0.6, -0.5, 0.4, 0.42], [2.15, -0.5, -0.46, 2.3, 0.38]);
  panel(k, [2.15, -0.5, -0.46, 2.3, 0.38], [1.2, -0.45, 0.02, 7.0, 0.14]);
  for (const s of both) {
    // Pods for the wheels, and the barrels of two guns.
    k.tube(
      [
        [2.8, -0.72, 0.12, 0.1],
        [2.1, -0.72, 0.34, 0.24],
        [0.2, -0.7, 0.3, 0.22],
        [-0.7, -0.62, 0.06, 0.05],
      ],
      7,
      0.92,
      s * 2.3,
    );
    k.rod([1.9, -0.36, s * 2.95], [3.1, -0.36, s * 2.95], 0.05, 0.04, 5, STEEL);
  }
  onWings(k, [2.15, -0.5, -0.46, 2.3, 0.38], [1.2, -0.45, 0.02, 7.0, 0.14], redStar(0.7, 0.6, 4.7));
  onSides(k, redStar(0.4, -2.9, 0.18), 0.36, 0.06, -2.9);
  panel(k, [-4.5, -5.8, 0.4, 0.1, 0.14], [-4.8, -5.7, 0.4, 2.4, 0.07]);
  k.side(
    [
      [-4.4, 0.4],
      [-5.2, 1.6],
      [-5.9, 1.55],
      [-6.25, 0.2],
    ],
    -0.06,
    0.06,
  );
  return k;
}
function bomb() {
  const k = new Kit(PLAIN);
  k.tube(
    [
      [0.8, 0, 0.05, 0.05],
      [0.4, 0, 0.24, 0.24],
      [-0.4, 0, 0.22, 0.22],
      [-1, 0, 0.05, 0.05],
    ],
    7,
    "#3f4238",
  );
  k.box(0.5, 0.5, 0.04, -0.9, 0, 0, "#3f4238").box(0.5, 0.04, 0.5, -0.9, 0, 0, "#3f4238");
  return k;
}
type Ring = [x: number, y: number, high: number, wide: number];
/** The black and white bands of the landing in Normandy, as far as they were left by the autumn: gone from all that shows
 * from above, and still round the lower half of the body, which runs from ring `a` to ring `b`. */
function bands(k: Kit, a: Ring, b: Ring, from: number, wide: number) {
  const spot = (x: number, i: number): [number, number, number] => {
    const t = (x - a[0]) / (b[0] - a[0]);
    const [, y, high, half] = a.map((v, n) => v + (b[n] - v) * t);
    const turn = (0.5 + i / 5) * Math.PI;
    return [x, y + Math.cos(turn) * high * 1.05, Math.sin(turn) * half * 1.05];
  };
  for (let n = 0; n < 5; n++)
    for (let i = 0; i < 5; i++) {
      const [x, x2] = [from - n * wide, from - (n + 1) * wide];
      k.quad(spot(x, i), spot(x2, i), spot(x2, i + 1), spot(x, i + 1), n % 2 ? "#23221f" : "#e9e4d2");
    }
}
// Hawker Typhoon IB: 9.73 m long, 12.67 span, with four rockets under each wing.
function typhoon() {
  const k = new Kit(PLAIN);
  k.tube([
    [4.5, -0.05, 0.5, 0.44],
    [3.6, -0.05, 0.76, 0.54],
    [1.4, 0.08, 0.84, 0.56],
    [-0.8, 0.16, 0.78, 0.5],
    [-3.2, 0.18, 0.48, 0.3],
    [-5.1, 0.22, 0.14, 0.08],
  ]);
  k.rod([4.5, 0, 0], [5.2, 0, 0], 0.4, 0.06, 8, "#23221f");
  blades(k, 4.75, 0, 2.0);
  // The deep chin radiator that everybody knew it by.
  k.tube(
    [
      [4.3, -0.78, 0.42, 0.42],
      [3.2, -0.82, 0.5, 0.48],
      [1.8, -0.6, 0.3, 0.4],
    ],
    8,
    0.82,
  );
  k.rod([4.3, -0.78, 0], [4.34, -0.78, 0], 0.34, 0.34, 8, RUBBER);
  k.hull(
    [
      [1.1, 0.82, 0.32],
      [0.6, 1.26, 0.26],
      [-0.4, 1.24, 0.26],
      [-1.3, 0.86, 0.24],
    ],
    GLASS,
  );
  panel(k, [2.3, -0.6, -0.4, 0.3, 0.5], [2.1, -0.5, -0.46, 2.3, 0.44]);
  panel(k, [2.1, -0.5, -0.46, 2.3, 0.44], [1.1, -0.2, -0.05, 6.3, 0.14]);
  onWings(k, [2.1, -0.5, -0.46, 2.3, 0.44], [1.1, -0.2, -0.05, 6.3, 0.14], roundel(0.7, 0.7, 4.7));
  onSides(k, flank(0.46, -2.0, 0.2), 0.45, 0.08, -2.0);
  flash(k, -4.2, 0.95, 0.07, 0.6);
  bands(k, [-0.8, 0.16, 0.78, 0.5], [-3.2, 0.18, 0.48, 0.3], -1.1, 0.42);
  // The pale band before the tail that all day fighters had.
  k.tube(
    [
      [-3.95, 0.2, 0.36, 0.23],
      [-4.4, 0.21, 0.28, 0.18],
    ],
    10,
    "#b9c4ae",
  );
  for (const s of both)
    for (const z of [2.5, 2.9, 3.3, 3.7]) {
      k.rod([1.5, -0.72, s * z], [-0.1, -0.72, s * z], 0.05, 0.05, 5, STEEL);
      k.rod([1.5, -0.72, s * z], [1.9, -0.72, s * z], 0.09, 0.03, 6, "#3f4238");
    }
  panel(k, [-3.7, -4.95, 0.32, 0.08, 0.16], [-3.95, -4.85, 0.32, 1.95, 0.08]);
  k.side(
    [
      [-3.5, 0.4],
      [-4.3, 1.75],
      [-5.0, 1.7],
      [-5.35, 0.1],
    ],
    -0.05,
    0.05,
  );
  return k;
}
// Focke-Wulf Fw 190 A: 8.95 m long, 10.51 span, with its blunt radial engine.
function fw190() {
  const k = new Kit(PLAIN);
  k.tube(
    [
      [4.1, 0, 0.56, 0.56],
      [3.7, 0, 0.66, 0.66],
      [2.2, 0, 0.68, 0.64],
      [0.6, 0.1, 0.7, 0.5],
      [-1.4, 0.16, 0.56, 0.36],
      [-4.4, 0.24, 0.2, 0.12],
    ],
    11,
  );
  k.rod([4.1, 0, 0], [4.14, 0, 0], 0.46, 0.46, 9, RUBBER).rod(
    [4.14, 0, 0],
    [4.8, 0, 0],
    0.3,
    0.05,
    8,
    "#2b2b28",
  );
  blades(k, 4.3, 0, 1.65);
  k.hull(
    [
      [1.1, 0.74, 0.32],
      [0.5, 1.14, 0.22],
      [-0.6, 1.08, 0.24],
      [-1.7, 0.66, 0.2],
    ],
    GLASS,
  );
  panel(k, [2.0, -0.6, -0.36, 0.3, 0.42], [1.05, -0.5, 0.05, 5.2, 0.12]);
  onWings(k, [2.0, -0.6, -0.36, 0.3, 0.42], [1.05, -0.5, 0.05, 5.2, 0.12], cross(0.95, 0.4, 3.9));
  onSides(k, cross(0.6, -2.2, 0.18), 0.32, 0.08, -2.2);
  panel(k, [-3.2, -4.2, 0.36, 0.08, 0.14], [-3.45, -4.15, 0.36, 1.82, 0.06]);
  k.side(
    [
      [-3.0, 0.4],
      [-3.9, 1.6],
      [-4.5, 1.6],
      [-4.7, 0.1],
    ],
    -0.05,
    0.05,
  );
  return k;
}
// Douglas C-47: 19.4 m long, 29.0 span. The British called it the Dakota.
/** `striped` is for Normandy and after. Nobody painted bands in Burma, or red on anything that flew there. */
function dakota(striped: boolean) {
  const k = new Kit(PLAIN);
  k.tube(
    [
      [8.9, -0.35, 0.3, 0.3],
      [8.0, -0.15, 0.95, 0.9],
      [6.0, 0, 1.3, 1.2],
      [0, 0, 1.32, 1.24],
      [-4.5, 0.2, 0.95, 0.85],
      [-10.0, 0.7, 0.2, 0.14],
    ],
    12,
  );
  k.hull(
    [
      [7.5, 0.62, 0.72],
      [6.6, 1.28, 0.62],
      [6.0, 1.28, 0.62],
      [6.0, 0.7, 0.9],
    ],
    GLASS,
  );
  for (const s of both)
    for (let i = 0; i < 6; i++) k.box(0.42, 0.34, 0.05, 3.6 - i * 1.25, 0.32, s * 1.2, GLASS);
  panel(k, [3.6, -1.1, -0.85, 0.6, 0.8], [3.5, -1.0, -0.8, 4.2, 0.66]);
  panel(k, [3.5, -1.0, -0.8, 4.2, 0.66], [0.4, -0.75, 0.25, 14.4, 0.16]);
  for (const s of both) {
    k.tube(
      [
        [5.0, -0.7, 0.62, 0.62],
        [4.4, -0.7, 0.78, 0.76],
        [2.6, -0.7, 0.72, 0.66],
        [-0.6, -0.75, 0.2, 0.2],
      ],
      9,
      0.92,
      s * 2.85,
    );
    k.rod([5.0, -0.7, s * 2.85], [5.04, -0.7, s * 2.85], 0.5, 0.5, 9, RUBBER);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      k.rod(
        [5.2, -0.7, s * 2.85],
        [5.18, -0.7 + Math.cos(a) * 1.7, s * 2.85 + Math.sin(a) * 1.7],
        0.11,
        0.05,
        4,
        RUBBER,
      );
    }
  }
  const badge = striped ? roundel(0.95, 1.1, 10.2) : eastern(0.95, 1.1, 10.2);
  onWings(k, [3.5, -1.0, -0.8, 4.2, 0.66], [0.4, -0.75, 0.25, 14.4, 0.16], badge);
  onSides(k, striped ? flank(0.62, -4.4, 0.3) : eastern(0.45, -4.4, 0.3), 0.86, 0.1, -4.4);
  flash(k, -8.4, 2.2, 0.1, 0.8, !striped);
  if (striped) bands(k, [-4.5, 0.2, 0.95, 0.85], [-10, 0.7, 0.2, 0.14], -5.1, 0.61);
  panel(k, [-7.6, -9.6, 0.75, 0.1, 0.2], [-8.4, -9.5, 0.75, 4.0, 0.1]);
  k.side(
    [
      [-6.6, 0.9],
      [-8.4, 3.4],
      [-9.6, 3.4],
      [-10.3, 0.6],
    ],
    -0.08,
    0.08,
  );
  return k;
}
/** A canopy with its load. */
function chute() {
  const k = new Kit(PLAIN);
  k.loft(
    circle(2.6, 10),
    [
      [5.2, 1],
      [6.1, 0.86],
      [6.8, 0.5],
      [7.0, 0.12],
    ],
    "#ded8c0",
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.rod([0, 0.9, 0], [Math.cos(a) * 2.5, 5.2, Math.sin(a) * 2.5], 0.03, 0.03, 3, "#cfc9b0");
  }
  k.rod([0, -0.6, 0], [0, 0.9, 0], 0.26, 0.26, 7, "#4c5138", true);
  return k;
}
/** Bare metal, a round engine, and wheels that stay down in their spats. */
function a5m() {
  const k = new Kit(PLAIN);
  k.tube([
    [2.75, 0, 0.62, 0.62],
    [1.85, 0, 0.66, 0.66],
    [1.8, 0.02, 0.58, 0.54],
    [0.2, 0.1, 0.62, 0.48],
    [-1.6, 0.12, 0.4, 0.3],
    [-4.2, 0.16, 0.1, 0.06],
  ]);
  k.rod([2.76, 0, 0], [2.78, 0, 0], 0.52, 0.5, 12, "#2f2d2a").rod(
    [2.75, 0, 0],
    [3.1, 0, 0],
    0.2,
    0.05,
    8,
    "#a83226",
  );
  blades(k, 2.95, 0, 1.45);
  // The pilot sat in the open, with a fairing behind his head.
  k.hull([
    [0.1, 0.62, 0.2],
    [-0.1, 0.98, 0.16],
    [-1.6, 0.52, 0.12],
    [-1.6, 0.4, 0.16],
  ]);
  k.hull(
    [
      [0.95, 0.6, 0.22],
      [0.62, 0.94, 0.18],
      [0.5, 0.62, 0.22],
    ],
    GLASS,
  );
  panel(k, [1.5, -0.65, -0.3, 0.3, 0.32], [1.4, -0.6, -0.42, 1.7, 0.3]);
  panel(k, [1.4, -0.6, -0.42, 1.7, 0.3], [1.05, -0.45, -0.12, 4.2, 0.18]);
  panel(k, [1.05, -0.45, -0.12, 4.2, 0.18], [0.55, -0.15, 0.04, 5.5, 0.08]);
  for (const s of both) {
    k.tube(
      [
        [1.5, -1.25, 0.24, 0.12],
        [1.0, -1.1, 0.4, 0.15],
        [0.2, -1.15, 0.12, 0.05],
      ],
      7,
      0.92,
      s * 1.55,
    );
    k.rod([1.05, -0.4, s * 1.55], [1.05, -1.1, s * 1.55], 0.1, 0.12, 6, 0.9);
    k.rod([1.05, -1.5, s * 1.55 - 0.08], [1.05, -1.5, s * 1.55 + 0.08], 0.2, 0.2, 8, RUBBER, true);
    k.rod([-1.9, 0.14, s * 0.25], [-1.9, 0.14, s * 0.34], 0.26, 0.26, 10, "#b5321f");
  }
  onWings(k, [1.4, -0.6, -0.42, 1.7, 0.3], [1.05, -0.45, -0.12, 4.2, 0.18], sun(0.6, 0.35, 3.5));
  panel(k, [-3.1, -4.1, 0.24, 0.08, 0.12], [-3.4, -4.0, 0.24, 1.6, 0.06], "#b5321f");
  k.side(
    [
      [-3.0, 0.3],
      [-3.6, 1.15],
      [-4.15, 1.1],
      [-4.4, 0.1],
    ],
    -0.04,
    0.04,
    "#b5321f",
  );
  return k.own("#c3c7c2");
}
/** Short and stout. Soviet and Chinese pilots flew it with the white sun on its wings. */
function i16() {
  const k = new Kit(PLAIN);
  k.tube([
    [2.35, 0, 0.66, 0.66],
    [1.4, 0, 0.7, 0.7],
    [0.2, 0.05, 0.68, 0.56],
    [-1.2, 0.08, 0.48, 0.38],
    [-3.3, 0.12, 0.1, 0.06],
  ]);
  k.rod([2.36, 0, 0], [2.38, 0, 0], 0.56, 0.54, 12, "#2f2d2a").rod(
    [2.35, 0, 0],
    [2.8, 0, 0],
    0.24,
    0.06,
    8,
    0.8,
  );
  blades(k, 2.55, 0, 1.4, 2);
  k.hull([
    [-0.35, 0.62, 0.24],
    [-0.5, 1.0, 0.18],
    [-1.8, 0.55, 0.12],
    [-1.8, 0.4, 0.16],
  ]);
  k.hull(
    [
      [0.55, 0.66, 0.26],
      [0.2, 1.0, 0.2],
      [0.02, 0.68, 0.24],
    ],
    GLASS,
  );
  panel(k, [1.25, -0.95, -0.28, 0.4, 0.34], [1.1, -0.8, -0.22, 2.2, 0.28]);
  panel(k, [1.1, -0.8, -0.22, 2.2, 0.28], [0.5, -0.45, -0.08, 4.5, 0.1]);
  onWings(
    k,
    [1.1, -0.8, -0.22, 2.2, 0.28],
    [0.5, -0.45, -0.08, 4.5, 0.1],
    [
      [disc(0.52, 12, 0.15, 3.3), "#24477f"],
      [disc(0.3, 10, 0.15, 3.3), "#f1efe4"],
    ],
  );
  panel(k, [-2.3, -3.15, 0.2, 0.08, 0.12], [-2.5, -3.05, 0.2, 1.4, 0.06]);
  // Blue and white bars on the rudder.
  k.side(
    [
      [-2.2, 0.3],
      [-2.6, 1.05],
      [-2.9, 1.1],
      [-2.95, 0.1],
    ],
    -0.05,
    0.05,
  );
  for (let i = 0; i < 6; i++) k.box(0.4, 0.16, 0.08, -3.1, 0.2 + i * 0.16, 0, i % 2 ? "#f1efe4" : "#24477f");
  return k.own("#66745a");
}
export const PLANES = {
  stuka: stuka("#e9e4d2"),
  stukaEast: stuka("#d0a531"),
  hurricane: hurricane(false).stretch(0.96),
  hurricaneEast: hurricane(true).stretch(0.96),
  bomb: bomb(),
  typhoon: typhoon().stretch(0.92),
  fw190: fw190().stretch(0.95),
  dakota: dakota(true),
  dakotaEast: dakota(false),
  chute: chute(),
  a5m: a5m(),
  i16: i16(),
  bf109: bf109(false),
  bf109East: bf109(true),
  polikarpov: polikarpov(),
  il2: il2(),
};
