// Ships and aircraft of the open sea that no land campaign has. Ships are in lengths of about 57 m with the bow at +x, as in
// ships.ts, and aircraft in metres. Sizes after the articles on each: Illustrious class 230 m long and 29 wide, Crown Colony
// class 169 by 19, Tribal class 115 by 11, Ohio 157 by 21. Martlet 8.8 m long with a span of 11.6, Fulmar 12.2 and 14.1,
// Ju 88 A 14.4 and 20.1, SM.79 16.2 and 21.2, MC.202 8.9 and 10.6.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BLOTCH, GLASS, Kit, PLAIN, RUBBER, both, circle } from "./kit.ts";
import { radial } from "./malaya.ts";
import {
  type Badge,
  type Edge,
  blades,
  cross,
  flank,
  flash,
  onSides,
  onWings,
  painted,
  panel,
  roundel,
} from "./planes.ts";
import { hurricane } from "./planes.ts";
import { BOOT, boats, box, flak, plan, pole, rod, tinted } from "./ships.ts";

function whole(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
const [GREY, HOUSE, DARK, TOP] = ["#8b979d", "#98a3a8", "#3d454a", "#2d3236"];
/** A turret with its guns, looking ahead or astern. */
const turret = (x: number, y: number, way: 1 | -1, guns: number, big = 1) => [
  rod(0.05 * big, 0.06, [x, y - 0.03, 0], GREY),
  box([0.13 * big, 0.05 * big, 0.12 * big], [x, y + 0.02, 0], HOUSE),
  ...Array.from({ length: guns }, (_, i) =>
    rod(
      0.007 * big,
      0.16 * big,
      [x + way * 0.13 * big, y + 0.03 * big, (i - (guns - 1) / 2) * 0.032 * big],
      DARK,
      way * -1.45,
    ),
  ),
];

/** Illustrious class, for Victorious and Indomitable: a flat deck with rounded ends, one island to the right and one funnel in it. */
function carrier() {
  const [hull, deck] = ["#87939a", "#4b5155"];
  const flat = new THREE.Shape();
  const half: [number, number][] = [
    [-2.02, 0.2],
    [-1.9, 0.27],
    [-1.4, 0.29],
    [1.3, 0.29],
    [1.8, 0.2],
    [2.0, 0.1],
  ];
  [...half, ...half.toReversed().map(([x, z]): [number, number] => [x, -z])].forEach(([x, z], i) =>
    i ? flat.lineTo(x, z) : flat.moveTo(x, z),
  );
  const parts = [
    plan(-1.95, 1.9, 0.22, -0.1, 0.02, BOOT),
    plan(-1.98, 2.02, 0.23, 0.02, 0.2, hull),
    box([3.2, 0.13, 0.46], [-0.15, 0.25, 0], hull),
    tinted(
      new THREE.ExtrudeGeometry(flat, { depth: 0.025, bevelEnabled: false })
        .rotateX(-Math.PI / 2)
        .translate(0, 0.315, 0),
      deck,
    ),
    // Two lifts, and the white line down the middle.
    ...[1.12, -1.25].map((x) => box([0.24, 0.004, 0.2], [x, 0.342, 0], "#596065")),
    box([3.5, 0.004, 0.012], [0, 0.343, 0], "#c9ccc4"),
    box([0.8, 0.1, 0.09], [0.12, 0.39, 0.245], HOUSE),
    box([0.26, 0.16, 0.1], [0.32, 0.46, 0.245], HOUSE),
    box([0.2, 0.03, 0.13], [0.33, 0.55, 0.245], DARK),
    rod(0.055, 0.28, [0.06, 0.52, 0.245], HOUSE, 0.06),
    rod(0.058, 0.03, [0.05, 0.66, 0.245], TOP, 0.06),
    pole(0.012, 0.6, [0.24, 0.75, 0.245]),
    box([0.03, 0.07, 0.16], [0.24, 0.88, 0.245], DARK),
    pole(0.008, 0.35, [-0.2, 0.56, 0.245]),
    // Pairs of guns at the four corners, sunk into the edge of the deck.
    ...[1.52, 1.36, -1.5, -1.66].flatMap((x) =>
      [-1, 1].flatMap((s) => [
        rod(0.045, 0.05, [x, 0.33, s * 0.26], HOUSE),
        pole(0.007, 0.16, [x + 0.05, 0.38, s * 0.28], -1),
      ]),
    ),
    ...flak([0.7, -0.5], 0.34, 0.27),
  ];
  // A few aircraft at the after end, wings folded.
  for (const [x, z] of [
    [-1.55, 0.08],
    [-1.6, -0.1],
    [-1.75, 0.02],
    [-1.42, -0.06],
  ])
    parts.push(
      box([0.17, 0.03, 0.025], [x, 0.362, z], "#4e5a56"),
      box([0.05, 0.05, 0.09], [x + 0.02, 0.37, z], "#4e5a56"),
    );
  return whole(parts);
}
/** Crown Colony class, for Kenya, Nigeria and Manchester: four triple turrets, two upright funnels and a square stern. */
function colony() {
  const parts = [
    plan(-1.5, 1.46, 0.165, -0.1, 0.02, BOOT),
    plan(-1.5, 1.52, 0.16, 0.02, 0.17, GREY),
    plan(0.1, 1.53, 0.15, 0.17, 0.22, GREY),
    plan(-1.46, 1.46, 0.135, 0.17, 0.18, "#6f6352"),
    ...turret(1.0, 0.25, 1, 3),
    ...turret(0.78, 0.32, 1, 3),
    ...turret(-0.86, 0.29, -1, 3),
    ...turret(-1.1, 0.22, -1, 3),
    box([0.26, 0.22, 0.2], [0.5, 0.33, 0], HOUSE),
    box([0.2, 0.05, 0.24], [0.5, 0.46, 0], HOUSE),
    box([0.03, 0.035, 0.18], [0.61, 0.46, 0], DARK),
    box([0.95, 0.08, 0.18], [-0.1, 0.23, 0], HOUSE),
    ...[0.24, -0.26].flatMap((x) => [
      rod(0.06, 0.3, [x, 0.4, 0], HOUSE),
      rod(0.063, 0.03, [x, 0.54, 0], TOP),
    ]),
    pole(0.012, 0.7, [0.37, 0.65, 0]),
    box([0.03, 0.05, 0.12], [0.37, 0.78, 0], DARK),
    pole(0.011, 0.55, [-0.42, 0.52, 0]),
    box([0.22, 0.12, 0.16], [-0.6, 0.26, 0], HOUSE),
    // The hangars beside the funnel, and four pairs of 4-inch guns.
    box([0.2, 0.12, 0.24], [0.06, 0.28, 0], HOUSE),
    ...[-0.12, -0.36].flatMap((x) =>
      [-1, 1].flatMap((s) => [
        box([0.07, 0.05, 0.05], [x, 0.29, s * 0.12], HOUSE),
        pole(0.006, 0.11, [x + 0.05, 0.32, s * 0.13], -1),
      ]),
    ),
    ...boats([-0.02], 0.36, 0.14),
  ];
  return whole(parts);
}
/** A British fleet destroyer such as Ashanti: guns in pairs before and behind, two raked funnels and a high bow. */
function escort() {
  const parts = [
    plan(-1.0, 0.98, 0.105, -0.08, 0.01, BOOT),
    plan(-1.0, 1.04, 0.1, 0.01, 0.1, GREY),
    plan(0.18, 1.05, 0.095, 0.1, 0.17, GREY),
    ...turret(0.68, 0.2, 1, 2, 0.75),
    ...turret(0.5, 0.25, 1, 2, 0.75),
    ...turret(-0.52, 0.2, -1, 2, 0.75),
    ...turret(-0.74, 0.14, -1, 2, 0.75),
    box([0.16, 0.13, 0.13], [0.32, 0.24, 0], HOUSE),
    box([0.13, 0.05, 0.15], [0.32, 0.33, 0], HOUSE),
    box([0.02, 0.03, 0.13], [0.39, 0.33, 0], DARK),
    pole(0.009, 0.42, [0.2, 0.42, 0]),
    box([0.02, 0.03, 0.08], [0.2, 0.5, 0], DARK),
    box([0.62, 0.05, 0.11], [-0.12, 0.13, 0], HOUSE),
    rod(0.045, 0.2, [0.07, 0.25, 0], HOUSE, 0.12),
    rod(0.047, 0.025, [0.058, 0.35, 0], TOP, 0.12),
    rod(0.036, 0.17, [-0.16, 0.235, 0], HOUSE, 0.12),
    rod(0.038, 0.025, [-0.17, 0.32, 0], TOP, 0.12),
    box([0.2, 0.03, 0.08], [-0.34, 0.17, 0], DARK),
    pole(0.008, 0.28, [-0.44, 0.3, 0]),
    ...boats([-0.02], 0.2, 0.085),
  ];
  return whole(parts);
}
/** Ohio: engines and funnel aft, the bridge by itself amidships, and a gangway over the pipes between them. */
function tanker() {
  const [hull, house] = ["#77838a", "#aab0a9"];
  const parts = [
    plan(-1.38, 1.36, 0.185, -0.1, 0.03, "#6b2f25"),
    plan(-1.38, 1.4, 0.185, 0.03, 0.17, hull),
    plan(-1.34, 1.34, 0.165, 0.17, 0.18, "#7a4a3c"),
    plan(1.0, 1.42, 0.17, 0.17, 0.25, hull),
    box([0.55, 0.08, 0.35], [-1.02, 0.21, 0], hull),
    box([0.42, 0.13, 0.3], [-1.02, 0.31, 0], house),
    rod(0.075, 0.26, [-1.06, 0.48, 0], "#4b555b", 0.05),
    rod(0.078, 0.04, [-1.065, 0.6, 0], TOP, 0.05),
    box([0.22, 0.2, 0.32], [0.22, 0.28, 0], house),
    box([0.16, 0.08, 0.36], [0.24, 0.42, 0], house),
    box([0.02, 0.04, 0.32], [0.325, 0.42, 0], DARK),
    // The gangway, its pillars, and the lids of the tanks.
    box([1.95, 0.015, 0.05], [0.16, 0.26, 0], "#c2b79a"),
    ...[-0.6, -0.3, 0, 0.55, 0.85].map((x) => box([0.02, 0.08, 0.05], [x, 0.215, 0], "#5d686f")),
    ...[-0.55, -0.2, 0.55, 0.85].flatMap((x) =>
      [-1, 1].map((s) => rod(0.035, 0.03, [x, 0.195, s * 0.1], "#5d686f")),
    ),
    ...[0.7, -0.42].flatMap((x) => [
      rod(0.014, 0.62, [x, 0.48, 0], "#c0a877"),
      ...[-1, 1].map((w) => rod(0.007, 0.36, [x + w * 0.11, 0.38, 0], "#c0a877", w * -0.8)),
    ]),
    ...boats([-0.95], 0.4, 0.17, "#e2dcc8"),
    ...boats([0.16], 0.38, 0.19, "#e2dcc8"),
    ...flak([-1.24, 0.12], 0.26, 0.13),
  ];
  return whole(parts);
}

const [SLATE, SEA, SKY] = ["#5a6158", "#6a7478", "#e9e4d2"];
/** Dark slate over sea grey, as the aircraft of the Navy wore it. */
function navy(k: Kit, a: Edge, b: Edge) {
  for (const z of [0.6, 2.7])
    painted(
      k,
      a,
      b,
      [
        [2.4, z],
        [2.4, z + 1],
        [-1.6, z + 1.6],
        [-1.6, z + 0.6],
      ],
      SLATE,
      0.012,
    );
}
/** Grumman's first cat in British hands: stubby, square and round in the nose. */
function martlet(buffalo = false) {
  const k = new Kit(PLAIN);
  k.tube([
    [3.0, 0, 0.62, 0.62],
    [2.7, 0, 0.74, 0.74],
    [1.4, -0.02, 0.8, 0.72],
    [-0.4, 0.05, 0.84, 0.6],
    [-2.6, 0.12, 0.52, 0.34],
    [-4.8, 0.2, 0.14, 0.08],
  ]);
  k.rod([3.0, 0, 0], [3.03, 0, 0], 0.5, 0.5, 9, RUBBER).rod(
    [3.03, 0, 0],
    [3.4, 0, 0],
    0.18,
    0.06,
    7,
    "#8b8f8c",
  );
  blades(k, 3.25, 0, 1.5);
  k.hull(
    [
      [0.9, 0.78, 0.32],
      [0.4, 1.2, 0.24],
      [-0.7, 1.2, 0.24],
      [-1.4, 0.8, 0.26],
    ],
    GLASS,
  );
  const [root, tip]: [Edge, Edge] = [
    [1.6, -0.75, 0.05, 0.4, 0.36],
    [1.15, -0.55, 0.22, 5.75, 0.16],
  ];
  panel(k, root, tip);
  if (!buffalo) {
    navy(k, root, tip);
    onWings(k, root, tip, roundel(0.7, 0.35, 4.3));
    onSides(k, flank(0.42, -2.1, 0.12), 0.44, 0.08, -2.1);
    flash(k, -4.1, 0.95, 0.07, 0.55);
  }
  panel(k, [-3.5, -4.7, 0.42, 0.08, 0.12], [-3.7, -4.6, 0.42, 2.0, 0.07]);
  k.side(
    [
      [-3.2, 0.4],
      [-3.9, 1.5],
      [-4.7, 1.5],
      [-5.0, 0.2],
    ],
    -0.05,
    0.05,
  );
  if (buffalo) {
    k.tube([
      [2.7, 0, 0.82, 0.83],
      [0, -0.08, 0.95, 0.8],
      [-3, 0, 0.48, 0.34],
    ]);
    return k.stretch(0.93).own(SLATE);
  }
  return k.own(SEA);
}
/** Two men in a long cabin, and the wings of a larger aircraft than the others. */
function fulmar() {
  const k = new Kit(PLAIN);
  k.tube([
    [5.2, -0.05, 0.42, 0.36],
    [4.2, -0.05, 0.66, 0.5],
    [1.6, 0, 0.82, 0.56],
    [-1.6, 0.1, 0.76, 0.48],
    [-4.2, 0.18, 0.42, 0.28],
    [-6.3, 0.24, 0.14, 0.08],
  ]);
  k.rod([5.2, -0.05, 0], [5.9, -0.05, 0], 0.34, 0.05, 8, "#4a4e4d");
  blades(k, 5.45, -0.05, 1.7);
  k.hull(
    [
      [2.0, 0.72, 0.36],
      [1.5, 1.22, 0.26],
      [-2.2, 1.12, 0.26],
      [-2.9, 0.8, 0.24],
    ],
    GLASS,
  );
  k.box(1.3, 0.42, 0.6, 3.3, -0.72, 0, 0.8);
  const [root, tip]: [Edge, Edge] = [
    [2.3, -0.9, -0.42, 0.4, 0.44],
    [1.3, -0.3, 0.12, 7.0, 0.16],
  ];
  panel(k, root, tip);
  navy(k, root, tip);
  onWings(k, root, tip, roundel(0.8, 0.5, 5.2));
  onSides(k, flank(0.46, -3.2, 0.14), 0.42, 0.07, -3.2);
  flash(k, -5.4, 0.95, 0.07, 0.6);
  panel(k, [-4.7, -6.0, 0.34, 0.08, 0.12], [-5.0, -5.9, 0.34, 2.3, 0.07]);
  k.side(
    [
      [-4.4, 0.4],
      [-5.2, 1.75],
      [-6.0, 1.7],
      [-6.4, 0.2],
    ],
    -0.05,
    0.05,
  );
  return k.own(SEA);
}
/** Two engines with ring radiators, and the crew close together in a glass nose. */
function ju88() {
  const k = new Kit(PLAIN);
  k.tube([
    [6.5, -0.1, 0.4, 0.36],
    [5.7, 0, 0.78, 0.6],
    [2.6, 0.1, 0.96, 0.66],
    [-1.6, 0.16, 0.72, 0.52],
    [-7.4, 0.42, 0.24, 0.16],
  ]);
  k.tube(
    [
      [6.56, -0.1, 0.38, 0.34],
      [5.8, 0.02, 0.8, 0.62],
    ],
    9,
    GLASS,
  );
  k.hull(
    [
      [5.2, 0.7, 0.44],
      [4.4, 1.35, 0.34],
      [2.6, 1.35, 0.34],
      [1.8, 0.9, 0.36],
    ],
    GLASS,
  );
  k.hull(
    [
      [4.9, -0.6, 0.32],
      [4.5, -1.1, 0.26],
      [2.2, -0.95, 0.26],
      [1.8, -0.6, 0.3],
    ],
    0.9,
  );
  const [root, mid, tip]: Edge[] = [
    [3.2, -0.6, -0.3, 0.5, 0.6],
    [2.8, -0.35, -0.12, 3.6, 0.46],
    [1.2, -0.1, 0.4, 10, 0.14],
  ];
  panel(k, root, mid);
  panel(k, mid, tip);
  for (const s of both) {
    k.tube(
      [
        [4.7, -0.3, 0.56, 0.56],
        [3.8, -0.3, 0.62, 0.62],
        [0.2, -0.3, 0.42, 0.36],
        [-1.5, -0.2, 0.1, 0.1],
      ],
      9,
      0.92,
      s * 2.7,
    );
    k.rod([4.7, -0.3, s * 2.7], [4.74, -0.3, s * 2.7], 0.46, 0.46, 9, RUBBER);
    k.rod([4.74, -0.3, s * 2.7], [5.4, -0.3, s * 2.7], 0.3, 0.05, 7, "#3c4a3d");
    k.placed(new THREE.Matrix4().makeTranslation(0, 0, s * 2.7), () => blades(k, 5.05, -0.3, 1.75));
  }
  onWings(k, mid, tip, cross(1.4, 0.75, 7));
  onSides(k, cross(0.8, -3.0, 0.24), 0.42, 0.06, -3);
  // The white band of the south.
  k.tube(
    [
      [-4.2, 0.27, 0.5, 0.36],
      [-4.9, 0.3, 0.46, 0.32],
    ],
    10,
    SKY,
  );
  panel(k, [-5.6, -7.0, 0.5, 0.1, 0.18], [-6.1, -7.0, 0.55, 3.9, 0.08]);
  k.side(
    [
      [-5.0, 0.6],
      [-6.4, 2.4],
      [-7.3, 2.4],
      [-7.7, 0.4],
    ],
    -0.08,
    0.08,
  );
  return k.own("#7d8f9b");
}
/** Three engines and a hump on its back, with a torpedo under it. Beside those of the bombers, its crews were known for
 * coming in low and close. */
function sm79() {
  const k = new Kit(BLOTCH);
  k.tube(
    [
      [6.4, -0.05, 0.72, 0.72],
      [5.6, 0, 0.9, 0.86],
      [2.0, 0.05, 1.05, 0.9],
      [-2.0, 0.1, 0.92, 0.74],
      [-5.4, 0.25, 0.5, 0.36],
      [-8.4, 0.4, 0.16, 0.1],
    ],
    10,
    0.98,
  );
  k.rod([6.4, -0.05, 0], [6.43, -0.05, 0], 0.55, 0.55, 9, RUBBER);
  k.rod([6.43, -0.05, 0], [6.9, -0.05, 0], 0.26, 0.06, 7, 0.8);
  blades(k, 6.7, -0.05, 1.7);
  // The hump, with a gun that looks over the tail.
  k.hull([
    [3.0, 0.95, 0.5],
    [2.2, 1.55, 0.4],
    [-1.6, 1.42, 0.36],
    [-2.4, 0.9, 0.4],
  ]);
  k.box(0.6, 0.36, 0.86, 3.4, 0.98, 0, GLASS);
  const [root, tip]: [Edge, Edge] = [
    [2.9, -1.1, -0.45, 0.7, 0.7],
    [1.5, -0.4, 0.3, 10.6, 0.18],
  ];
  panel(k, root, tip);
  radial(k, 4.4, -0.15, 3.1, 0.66, 4.2, 1.7);
  for (const s of both)
    for (const [x, z] of [
      [0.9, 2.0],
      [0.3, 4.6],
      [0.8, 6.4],
    ])
      painted(
        k,
        root,
        tip,
        circle(0.6, 6).map(([a, b]) => [x + a * 1.2, z + b]),
        "#59613c",
        0.012,
        [s],
      );
  const axes: Badge = [
    [circle(0.62, 10).map(([x, z]) => [x + 0.55, z + 8.4]), SKY],
    ...[-0.26, 0, 0.26].map((d): Badge[number] => [
      [
        [0.15, 8.34 + d],
        [0.95, 8.34 + d],
        [0.95, 8.46 + d],
        [0.15, 8.46 + d],
      ],
      "#1e1d1b",
    ]),
  ];
  onWings(k, root, tip, axes);
  k.tube(
    [
      [-3.4, 0.17, 0.81, 0.63],
      [-4.2, 0.2, 0.72, 0.54],
    ],
    10,
    SKY,
  );
  // The torpedo hangs a little to the left.
  k.rod([2.6, -1.35, -0.35], [-2.2, -1.35, -0.35], 0.23, 0.2, 8, "#5c6469", true);
  panel(k, [-6.6, -8.0, 0.5, 0.1, 0.16], [-7.0, -7.9, 0.5, 3.3, 0.08]);
  k.side(
    [
      [-6.0, 0.6],
      [-7.4, 2.5],
      [-8.3, 2.4],
      [-8.6, 0.35],
    ],
    -0.07,
    0.07,
  );
  savoy(k, -8.15, 0.5, 2.36, -6.9, 1.35, 0.08);
  return k.own("#bd9f6b");
}
/** The white cross of Savoy on the rudder. */
function savoy(k: Kit, x: number, low: number, high: number, front: number, mid: number, z: number) {
  const bar = (x0: number, x1: number, y0: number, y1: number): Badge[number] => [
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    SKY,
  ];
  onSides(k, [bar(x - 0.12, x + 0.12, low, high), bar(x - 0.2, front, mid - 0.12, mid + 0.12)], z);
}
/** Macchi's fighter with a German engine: a long thin nose and a high back. */
function mc202() {
  const k = new Kit(BLOTCH);
  k.tube([
    [3.4, -0.02, 0.34, 0.32],
    [2.6, 0, 0.5, 0.42],
    [0.9, 0.06, 0.62, 0.42],
    [-0.8, 0.14, 0.66, 0.4],
    [-2.6, 0.2, 0.36, 0.24],
    [-4.8, 0.3, 0.1, 0.06],
  ]);
  k.rod([3.4, -0.02, 0], [4.0, -0.02, 0], 0.32, 0.06, 8, "#e9e4d2");
  blades(k, 3.6, -0.02, 1.5);
  k.hull(
    [
      [0.7, 0.64, 0.28],
      [0.2, 1.06, 0.2],
      [-0.5, 1.08, 0.2],
      [-0.6, 0.7, 0.24],
    ],
    GLASS,
  );
  k.hull([
    [-0.6, 0.66, 0.26],
    [-0.62, 1.02, 0.18],
    [-2.6, 0.5, 0.12],
  ]);
  k.box(1.1, 0.34, 0.5, -0.1, -0.66, 0, 0.85);
  const [root, tip]: [Edge, Edge] = [
    [1.5, -0.5, -0.36, 0.3, 0.32],
    [0.9, -0.15, 0.02, 5.2, 0.1],
  ];
  panel(k, root, tip);
  onWings(k, root, tip, [
    [circle(0.44, 10).map(([x, z]) => [x + 0.4, z + 3.9]), SKY],
    ...[-0.18, 0, 0.18].map((d): Badge[number] => [
      [
        [0.12, 3.86 + d],
        [0.68, 3.86 + d],
        [0.68, 3.95 + d],
        [0.12, 3.95 + d],
      ],
      "#1e1d1b",
    ]),
  ]);
  k.tube(
    [
      [-2.0, 0.18, 0.47, 0.31],
      [-2.5, 0.2, 0.4, 0.27],
    ],
    10,
    SKY,
  );
  panel(k, [-3.7, -4.6, 0.42, 0.08, 0.1], [-3.95, -4.5, 0.42, 1.6, 0.05]);
  k.side(
    [
      [-3.5, 0.4],
      [-4.2, 1.36],
      [-4.7, 1.36],
      [-4.95, 0.3],
    ],
    -0.05,
    0.05,
  );
  savoy(k, -4.6, 0.35, 1.32, -3.95, 0.85, 0.06);
  return k.own("#b79c6c");
}

function capital(quad: boolean) {
  const length = quad ? 2 : 2.12;
  const guns = quad ? 4 : 2;
  return whole([
    plan(-length, length, 0.26, -0.12, 0.02, BOOT),
    plan(-length, length, 0.27, 0.02, 0.22, GREY),
    plan(-length + 0.04, length - 0.04, 0.25, 0.22, 0.235, "#897d68"),
    ...turret(1.26, 0.27, 1, guns, 1.55),
    box([0.4, 0.12, 0.25], [0.89, 0.29, 0], GREY),
    ...turret(0.92, 0.38, 1, 2, 1.4),
    ...turret(-1.16, 0.27, -1, guns, 1.55),
    box([1.57, 0.12, 0.32], [-0.09, 0.29, 0], HOUSE),
    box([0.35, 0.33, 0.29], [0.55, 0.5, 0], GREY),
    box([0.28, 0.06, 0.36], [0.56, 0.67, 0], HOUSE),
    box([0.025, 0.04, 0.22], [0.7, 0.66, 0], DARK),
    box([0.28, 0.19, 0.24], [-0.71, 0.44, 0], GREY),
    pole(0.015, 0.69, [0.41, 0.79, 0]),
    pole(0.012, 0.64, [-0.62, 0.68, 0]),
    ...[0.15, -0.36].flatMap((x) => [
      rod(0.095, 0.37, [x, 0.53, 0], HOUSE, quad ? 0 : 0.11),
      rod(0.1, 0.04, [x - (quad ? 0 : 0.02), 0.71, 0], TOP),
    ]),
    ...flak([0.62, 0.28, -0.35, -0.68], 0.36, 0.19),
    ...boats([-0.1], 0.39, 0.16),
  ]).scale(1.3 / length, 1.3 / length, 1.3 / length);
}

function twin(singleFin: boolean) {
  const k = new Kit(PLAIN);
  const width = singleFin ? 1.2 : 0.86;
  k.tube([
    [8, 0, 0.5, 0.45],
    [6, 0, width, width],
    [0, 0, width, width],
    [-6, 0.2, 0.7, 0.58],
    [-11, 0.5, 0.24, 0.15],
  ]);
  k.hull(
    [
      [6, 0.8, 0.6],
      [5, 1.56, 0.5],
      [3, 1.5, 0.5],
      [2, 0.9, 0.6],
    ],
    GLASS,
  );
  panel(k, [4, -1.6, 0, 0.45, 0.72], [0.8, -1.1, 0.6, 12.5, 0.18]);
  radial(k, 5, 0, 3.9, 0.84, 6, 1.9);
  panel(k, [-7, -10.6, 0.5, 0.1, 0.2], [-8.5, -10.4, 0.7, 4.6, 0.1]);
  for (const z of singleFin ? [0] : [-3.7, 3.7]) {
    const top = singleFin ? 4 : 2.6;
    k.side(
      [
        [-7, 0.5],
        [-9.5, top],
        [-10.7, top],
        [-11, 0.4],
      ],
      z - 0.1,
      z + 0.1,
    );
  }
  return k.own(singleFin ? "#53665b" : "#79867e").done();
}

export const SEA_SHIPS = {
  carrier: carrier(),
  colony: colony(),
  escort: escort(),
  tanker: tanker(),
  kgv: capital(true),
  renown: capital(false),
};
/** With half of the span in metres, where the ribbons of vapour begin. */
export const SEA_PLANES = {
  seaHurricane: hurricane(false).stretch(0.96).own("#8a9390").done(),
  martlet: martlet().done(),
  buffalo: martlet(true).done(),
  g3m: twin(false),
  g4m: twin(true),
  fulmar: fulmar().done(),
  ju88: ju88().done(),
  sm79: sm79().done(),
  mc202: mc202().done(),
};
