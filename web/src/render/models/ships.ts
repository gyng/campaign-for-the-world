// A freighter of the time, 2.6 long, bow at +x, waterline at y = 0.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function tinted(g: THREE.BufferGeometry, colour: string) {
  const flat = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(colour);
  const n = flat.getAttribute("position").count;
  flat.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3),
  );
  flat.deleteAttribute("uv");
  return flat;
}
/** A deck plan with a pointed bow and a round stern, made as tall as from `low` to `high`. */
export function plan(stern: number, bow: number, wide: number, low: number, high: number, colour: string) {
  const s = new THREE.Shape();
  s.moveTo(stern + 0.12, -wide);
  s.lineTo(bow - 0.55, -wide);
  s.quadraticCurveTo(bow - 0.2, -wide * 0.8, bow, 0);
  s.quadraticCurveTo(bow - 0.2, wide * 0.8, bow - 0.55, wide);
  s.lineTo(stern + 0.12, wide);
  s.quadraticCurveTo(stern - 0.06, 0, stern + 0.12, -wide);
  const g = new THREE.ExtrudeGeometry(s, { depth: high - low, bevelEnabled: false, curveSegments: 5 });
  return tinted(g.rotateX(-Math.PI / 2).translate(0, low, 0), colour);
}
export const BOOT = "#24292c";
/** A blunt bow and stern, as a junk has them, with the plan of the deck given for one side. */
function hulk(half: [x: number, z: number][], low: number, high: number, colour: string) {
  const s = new THREE.Shape();
  [...half, ...half.toReversed().map(([x, z]): [number, number] => [x, -z])].forEach(([x, z], i) =>
    i ? s.lineTo(x, z) : s.moveTo(x, z),
  );
  const g = new THREE.ExtrudeGeometry(s, { depth: high - low, bevelEnabled: false });
  return tinted(g.rotateX(-Math.PI / 2).translate(0, low, 0), colour);
}
/** A patch of another paint on both sides, `z` from the middle. Corners run counter-clockwise, seen from the right. */
const patch = (corners: [x: number, y: number][], z: number, colour: string) =>
  [1, -1].map((side) => {
    const s = new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x * side, y)));
    const g = new THREE.ShapeGeometry(s);
    return tinted((side > 0 ? g : g.rotateY(Math.PI)).translate(0, 0, side * z), colour);
  });
export const box = (size: [number, number, number], at: [number, number, number], colour: string) =>
  tinted(new THREE.BoxGeometry(...size).translate(...at), colour);
export const rod = (radius: number, tall: number, at: [number, number, number], colour: string, lean = 0) =>
  tinted(new THREE.CylinderGeometry(radius, radius, tall, 8).rotateZ(lean).translate(...at), colour);
/** A thin one, for masts and guns that need no more than four sides. */
export const pole = (radius: number, tall: number, at: [number, number, number], lean = 0) =>
  tinted(new THREE.CylinderGeometry(radius, radius, tall, 4).rotateZ(lean).translate(...at), "#4a5258");

function freighter() {
  const parts = [
    plan(-1.3, 1.3, 0.24, -0.1, 0.05, "#6b2f25"),
    plan(-1.3, 1.32, 0.25, 0.05, 0.24, "#4a5258"),
    plan(-1.26, 1.24, 0.22, 0.24, 0.26, "#8d7a5c"),
    plan(0.72, 1.36, 0.2, 0.24, 0.34, "#4a5258"),
    box([0.42, 0.13, 0.38], [-1, 0.31, 0], "#4a5258"),
    box([0.5, 0.18, 0.4], [-0.1, 0.34, 0], "#c9c5b4"),
    box([0.24, 0.14, 0.44], [0.03, 0.49, 0], "#d8d4c4"),
    box([0.25, 0.04, 0.45], [0.03, 0.5, 0], "#39424a"),
    rod(0.075, 0.34, [-0.2, 0.58, 0], "#3a3f42", 0.08),
    rod(0.078, 0.07, [-0.205, 0.66, 0], "#a5402c", 0.08),
    ...boats([-0.22, 0], 0.47, 0.23, "#e2dcc8"),
  ];
  for (const x of [0.38, 0.68, -0.52, -0.76]) parts.push(box([0.2, 0.05, 0.24], [x, 0.28, 0], "#a08a62"));
  for (const x of [0.53, -0.64]) {
    parts.push(rod(0.014, 0.75, [x, 0.6, 0], "#c0a877"));
    for (const way of [-1, 1])
      parts.push(rod(0.009, 0.42, [x + way * 0.13, 0.46, 0], "#c0a877", way * -0.75));
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** A landing ship for tanks: 100 m long, with its bridge aft and doors in the bow that open on the beach. */
function lander() {
  const parts = [
    plan(-1.3, 1.3, 0.21, -0.1, 0.14, "#59656c"),
    box([2.2, 0.05, 0.4], [-0.1, 0.16, 0], "#46525a"),
    box([0.46, 0.13, 0.36], [-0.98, 0.25, 0], "#6b777d"),
    box([0.24, 0.12, 0.26], [-0.98, 0.36, 0], "#7b878c"),
    rod(0.012, 0.3, [-0.98, 0.55, 0], "#4a5258"),
    rod(0.04, 0.12, [-1.16, 0.4, 0], "#3a3f42"),
  ];
  for (const s of [-1, 1]) {
    // The doors stand open, with the ramp between them.
    parts.push(box([0.2, 0.2, 0.03], [1.32, 0.06, s * 0.17], "#59656c"));
    for (const x of [0.75, 0.3, -0.3]) parts.push(box([0.3, 0.05, 0.12], [x, 0.21, s * 0.1], "#5f6343"));
    for (const x of [0.98, -1.24]) parts.push(rod(0.045, 0.05, [x, 0.21, s * 0.11], "#39424a"));
  }
  parts.push(box([0.34, 0.02, 0.22], [1.38, -0.01, 0], "#46525a"));
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** A turret by itself, on its barbette, looking along +x. It turns on the ship. */
function turret(colour: string, wide: number) {
  const parts = [
    rod(0.12, 0.12, [0, -0.05, 0], colour),
    box([0.3, 0.085, wide], [-0.03, 0.045, 0], colour),
    box([0.07, 0.06, wide * 0.86], [0.15, 0.035, 0], colour),
    // Rangefinder ears, a hatch and the sights.
    box([0.05, 0.035, wide + 0.05], [-0.1, 0.07, 0], colour),
    box([0.05, 0.012, 0.05], [-0.05, 0.093, 0.05], "#4a5560"),
    box([0.03, 0.02, 0.03], [0.06, 0.095, -0.05], "#4a5560"),
  ];
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** Its guns, which slide back when they fire. */
function barrels(guns: number) {
  const parts = [];
  for (let i = 0; i < guns; i++) {
    const z = (i - (guns - 1) / 2) * 0.07;
    parts.push(
      rod(0.02, 0.14, [0.22, 0.05, z], "#59646b", -1.45),
      rod(0.0135, 0.34, [0.36, 0.067, z], "#3a4248", -1.45),
      rod(0.016, 0.03, [0.52, 0.086, z], "#2d3236", -1.45),
    );
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
type Place = [along: number, up: number, way: 1 | -1];
/** Mounts, models and funnels of the ships that fight. `guns` is how many shells of a broadside are shown, and `blow`
 * how large their guns are beside those of a battleship. */
const armed = (
  turretName: string,
  barrelName: string,
  mounts: Place[],
  funnels: number[],
  guns: number,
  blow = 1,
) => ({
  turret: turretName,
  barrels: barrelName,
  mounts,
  funnels,
  guns,
  blow,
});
/** The shield of one gun on an open deck, and the gun. */
function shield() {
  const parts = [
    rod(0.03, 0.05, [0, -0.01, 0], "#59646b"),
    box([0.015, 0.085, 0.13], [0.045, 0.05, 0], "#9aa3a6"),
    ...[-1, 1].map((side) => box([0.08, 0.075, 0.012], [0.005, 0.045, side * 0.06], "#9aa3a6")),
  ];
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
function gun() {
  const parts = [
    rod(0.014, 0.08, [0.04, 0.05, 0], "#59646b", -1.45),
    rod(0.009, 0.2, [0.15, 0.063, 0], "#3a4248", -1.45),
  ];
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
export const WARSHIPS = {
  patrol: armed(
    "shield",
    "gun",
    [
      [0.82, 0.19, 1],
      [-0.36, 0.25, -1],
    ],
    [0.06],
    4,
    0.45,
  ),
  queen: armed(
    "twinTurret",
    "twinBarrels",
    [
      [1.28, 0.27, 1],
      [0.92, 0.37, 1],
      [-0.98, 0.37, -1],
      [-1.34, 0.27, -1],
    ],
    [0.18],
    8,
  ),
  carolina: armed(
    "tripleTurret",
    "tripleBarrels",
    [
      [0.86, 0.27, 1],
      [0.45, 0.38, 1],
      [-1.24, 0.27, -1],
    ],
    [-0.4, -0.64],
    9,
  ),
  wyoming: armed(
    "twinTurret",
    "twinBarrels",
    [
      [1.12, 0.27, 1],
      [0.8, 0.37, 1],
      [-0.12, 0.33, -1],
      [-0.44, 0.25, -1],
      [-0.86, 0.33, -1],
      [-1.18, 0.25, -1],
    ],
    [0.2],
    8,
  ),
  danae: armed(
    "shield",
    "gun",
    [
      [0.98, 0.19, 1],
      [0.76, 0.27, 1],
      [0.2, 0.23, 1],
      [-0.5, 0.23, -1],
      [-0.8, 0.27, -1],
      [-1.08, 0.19, -1],
    ],
    [0.34, 0.12],
    6,
    0.5,
  ),
  ashigara: armed(
    "twinTurret",
    "twinBarrels",
    [
      [1.42, 0.24, 1],
      [1.13, 0.34, 1],
      [0.86, 0.24, -1],
      [-1.0, 0.34, -1],
      [-1.32, 0.24, -1],
    ],
    [0.12, -0.2],
    8,
    0.7,
  ),
  naka: armed(
    "shield",
    "gun",
    [
      [1.12, 0.21, 1],
      [0.88, 0.27, 1],
      [-0.62, 0.23, -1],
      [-0.86, 0.23, -1],
      [-1.12, 0.21, -1],
    ],
    [0.34, 0.16, -0.02, -0.2],
    5,
    0.5,
  ),
  destroyer: armed(
    "shield",
    "gun",
    [
      [0.72, 0.21, 1],
      [-0.52, 0.2, -1],
      [-0.8, 0.17, -1],
    ],
    [0.12, -0.12],
    3,
    0.45,
  ),
  submarine: armed("shield", "gun", [[-0.3, 0.09, 1]], [], 1, 0.4),
  torpedoBoat: armed("shield", "gun", [], [], 1, 0.3),
  // The one 4.5-inch gun of a frigate, and no gun at all worth the name on a carrier.
  frigate: armed("autogun", "gun", [[0.74, 0.21, 1]], [-0.22], 2, 0.5),
  hermes: armed("shield", "gun", [], [-0.05], 1, 0.3),
};
/** Boats in their davits on both sides. */
export const boats = (at: number[], y: number, z: number, colour = "#b9b39c") =>
  at.flatMap((x) =>
    [-1, 1].flatMap((side) => [
      box([0.16, 0.035, 0.05], [x, y, side * z], colour),
      box([0.12, 0.012, 0.035], [x, y + 0.022, side * z], "#7a6a50"),
    ]),
  );
/** Light guns against aircraft, pointing up on both sides. */
export const flak = (at: number[], y: number, z: number) =>
  at.flatMap((x) =>
    [-1, 1].flatMap((side) => [
      rod(0.03, 0.02, [x, y, side * z], "#5d686f"),
      tinted(
        new THREE.CylinderGeometry(0.006, 0.006, 0.09, 4)
          .rotateX(side * 0.7)
          .translate(x, y + 0.04, side * (z + 0.03)),
        "#3a4248",
      ),
    ]),
  );

/** Queen Elizabeth class as rebuilt in the thirties, such as Warspite and Valiant at Alexandria: 196 m long and 32 m wide,
 * four twin 15-inch turrets, one funnel, a bridge like a block of flats, and a hangar behind it. The paint is Warspite's,
 * two greys, after a photograph of July 1942. She wore it from the end of 1940. */
function queen() {
  const [hull, deck, house, dark] = ["#9ba6a9", "#646c6f", "#a3adb0", "#6a787e"];
  const parts = [
    plan(-1.9, 1.88, 0.3, -0.1, 0.02, BOOT),
    plan(-1.9, 1.93, 0.28, 0.02, 0.2, hull),
    plan(-1.86, 1.86, 0.24, 0.2, 0.22, deck),
    // The bulges below the armour.
    box([2.1, 0.06, 0.62], [0, 0, 0], dark),
    ...patch(
      [
        [-1.7, 0.03],
        [-0.15, 0.03],
        [-0.45, 0.12],
        [-1.7, 0.14],
      ],
      0.283,
      dark,
    ),
    ...patch(
      [
        [0.7, 0.03],
        [1.32, 0.03],
        [1.0, 0.14],
      ],
      0.283,
      dark,
    ),
    ...patch(
      [
        [0.3, 0.32],
        [0.62, 0.32],
        [0.45, 0.63],
        [0.3, 0.63],
      ],
      0.143,
      dark,
    ),
    box([1.35, 0.11, 0.42], [-0.02, 0.27, 0], house),
    box([0.34, 0.34, 0.28], [0.46, 0.48, 0], house),
    box([0.26, 0.1, 0.34], [0.48, 0.68, 0], house),
    box([0.27, 0.025, 0.35], [0.48, 0.69, 0], "#39424a"),
    rod(0.05, 0.05, [0.44, 0.76, 0], house),
    rod(0.012, 0.55, [0.32, 0.95, 0], "#4a5258"),
    rod(0.1, 0.42, [0.18, 0.52, 0], hull),
    rod(0.103, 0.05, [0.18, 0.72, 0], "#2d3236"),
    box([0.3, 0.17, 0.36], [-0.2, 0.41, 0], house),
    box([0.2, 0.2, 0.18], [-0.56, 0.41, 0], house),
    rod(0.012, 0.46, [-0.52, 0.72, 0], "#4a5258"),
    // The barbettes that lift the inner turrets over the outer ones.
    rod(0.13, 0.12, [0.92, 0.28, 0], house),
    rod(0.13, 0.12, [-0.98, 0.28, 0], house),
    box([0.2, 0.02, 0.012], [0.32, 1.0, 0], "#4a5258"),
    ...boats([-0.34, -0.72], 0.36, 0.23),
    ...flak([0.24, -0.06, -0.44], 0.34, 0.2),
  ];
  // Four 6-inch guns on each side.
  for (const side of [-1, 1])
    for (const x of [0.5, 0.3, 0.1, -0.1])
      parts.push(
        tinted(
          new THREE.CylinderGeometry(0.01, 0.01, 0.14, 5).rotateX(1.5).translate(x, 0.24, side * 0.26),
          "#3a4248",
        ),
      );
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** North Carolina class: 222 m long and 33 m wide, three triple 16-inch turrets, two slim funnels close behind a slim
 * tower, and five double mounts of 5-inch guns on each side. Where things stand along her is measured from the Navy's
 * photograph NH 105560 of the end of 1945: the tower is behind the middle, and half of the ship is bow. */
function carolina() {
  const [hull, upper, house, deck] = ["#3e4d61", "#76838d", "#7f8b94", "#46566a"];
  const parts = [
    plan(-2.15, 2.12, 0.31, -0.1, 0.02, BOOT),
    // Navy blue up to the lowest point of the deck, and haze grey above. The bow rises.
    plan(-2.15, 2.18, 0.31, 0.02, 0.15, hull),
    plan(-2.13, 2.16, 0.3, 0.15, 0.2, upper),
    plan(-2.1, 2.1, 0.27, 0.2, 0.215, deck),
    plan(1.2, 2.18, 0.22, 0.2, 0.25, upper),
    plan(1.24, 2.13, 0.19, 0.25, 0.254, deck),
    box([1.35, 0.12, 0.42], [-0.45, 0.27, 0], house),
    box([0.95, 0.09, 0.3], [-0.45, 0.375, 0], house),
    // The conning tower and the bridge round the foot of the tower.
    box([0.2, 0.2, 0.2], [0.1, 0.42, 0], house),
    box([0.22, 0.2, 0.24], [-0.07, 0.5, 0], house),
    box([0.24, 0.03, 0.26], [-0.06, 0.58, 0], "#4a5560"),
    rod(0.07, 0.42, [-0.09, 0.66, 0], house),
    box([0.15, 0.05, 0.2], [-0.09, 0.86, 0], house),
    box([0.07, 0.05, 0.14], [-0.07, 0.91, 0], "#4a5560"),
    rod(0.012, 0.26, [-0.14, 1.0, 0], "#4a5258"),
    box([0.03, 0.12, 0.14], [-0.08, 1.0, 0], "#4a5560"),
    rod(0.075, 0.36, [-0.4, 0.54, 0], house, 0.04),
    rod(0.078, 0.05, [-0.407, 0.71, 0], "#2d3236", 0.04),
    rod(0.075, 0.36, [-0.64, 0.54, 0], house, 0.04),
    rod(0.078, 0.05, [-0.647, 0.71, 0], "#2d3236", 0.04),
    // The tall mainmast at the back of the second funnel.
    rod(0.012, 0.56, [-0.73, 0.72, 0], "#4a5258"),
    box([0.012, 0.012, 0.2], [-0.73, 0.94, 0], "#4a5258"),
    box([0.16, 0.2, 0.18], [-0.97, 0.42, 0], house),
    rod(0.05, 0.14, [-0.97, 0.58, 0], house),
    rod(0.13, 0.14, [0.45, 0.28, 0], house),
    ...flak([0.24, 0.04, -0.18, -0.4, -0.62, -0.84, -1.6, -1.78], 0.24, 0.17),
    ...flak([-0.52], 0.44, 0.12),
    // Two catapults and a crane at the stern.
    ...[-1, 1].map((s) => box([0.34, 0.03, 0.04], [-1.92, 0.24, s * 0.13], "#5d686f")),
    rod(0.012, 0.24, [-2.08, 0.32, 0], "#4a5258"),
    rod(0.009, 0.14, [-2.14, 0.43, 0], "#4a5258", 1.2),
  ];
  for (const side of [-1, 1])
    for (const x of [-0.08, -0.27, -0.46, -0.65, -0.84]) {
      parts.push(box([0.1, 0.07, 0.08], [x, 0.36, side * 0.21], house));
      parts.push(box([0.02, 0.02, 0.12], [x, 0.38, side * 0.28], "#3a4248"));
    }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** Wyoming class, as Arkansas was after 1927: 171 m long and 32 m wide over her new bulges, six twin 12-inch turrets, one
 * funnel, a mast on three legs before it, and a light one aft between the turrets. */
function wyoming() {
  const [hull, house, deck] = ["#8b959a", "#959fa3", "#7c6a50"];
  const parts = [
    plan(-1.65, 1.62, 0.31, -0.1, 0.03, BOOT),
    plan(-1.65, 1.68, 0.27, 0.03, 0.19, hull),
    plan(-1.6, 1.62, 0.24, 0.19, 0.21, deck),
    box([1.3, 0.09, 0.42], [0.16, 0.24, 0], house),
    box([0.2, 0.26, 0.26], [0.5, 0.4, 0], house),
    box([0.22, 0.04, 0.36], [0.5, 0.54, 0], "#39424a"),
    rod(0.085, 0.42, [0.2, 0.48, 0], house),
    rod(0.088, 0.05, [0.2, 0.68, 0], "#2d3236"),
    box([0.24, 0.12, 0.3], [0.02, 0.33, 0], house),
    // The barbettes under the turrets that stand higher.
    rod(0.13, 0.12, [0.8, 0.28, 0], house),
    rod(0.13, 0.1, [-0.12, 0.26, 0], house),
    rod(0.13, 0.1, [-0.86, 0.26, 0], house),
    // Three legs, and the top from which the guns were directed.
    pole(0.016, 0.72, [0.4, 0.74, 0]),
    ...[-1, 1].map((s) =>
      tinted(
        new THREE.CylinderGeometry(0.013, 0.013, 0.74, 5)
          .rotateZ(-0.16)
          .rotateX(s * 0.16)
          .translate(0.34, 0.72, s * 0.06),
        "#4a5258",
      ),
    ),
    box([0.15, 0.1, 0.17], [0.4, 1.08, 0], house),
    pole(0.008, 0.3, [0.4, 1.26, 0]),
    pole(0.014, 0.5, [-0.64, 0.5, 0]),
    box([0.1, 0.05, 0.12], [-0.64, 0.74, 0], house),
    ...boats([0.05, 0.28], 0.34, 0.25),
  ];
  for (const side of [-1, 1])
    for (const x of [0.62, 0.44, 0.26, 0.08])
      parts.push(
        tinted(
          new THREE.CylinderGeometry(0.009, 0.009, 0.13, 5).rotateX(1.5).translate(x, 0.25, side * 0.26),
          "#3a4248",
        ),
      );
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** The D class of cruisers, three of which were on the station at Bermuda in 1931: 144 m long and 14 m wide, six single
 * 6-inch guns in a row, and two funnels close together. */
function danae() {
  const [hull, house, deck] = ["#a2aaac", "#aab2b4", "#7c6a50"];
  const parts = [
    plan(-1.4, 1.38, 0.145, -0.08, 0.02, BOOT),
    plan(-1.4, 1.42, 0.14, 0.02, 0.16, hull),
    plan(0.55, 1.44, 0.125, 0.16, 0.21, hull),
    plan(-1.36, 1.36, 0.12, 0.16, 0.17, deck),
    box([0.2, 0.2, 0.18], [0.54, 0.3, 0], house),
    box([0.18, 0.03, 0.24], [0.54, 0.41, 0], "#39424a"),
    rod(0.05, 0.36, [0.34, 0.36, 0], house),
    rod(0.05, 0.36, [0.12, 0.36, 0], house),
    ...[0.34, 0.12].map((x) => rod(0.052, 0.03, [x, 0.53, 0], "#2d3236")),
    pole(0.012, 0.8, [0.44, 0.62, 0]),
    box([0.08, 0.06, 0.1], [0.44, 0.66, 0], house),
    pole(0.01, 0.55, [-0.42, 0.46, 0]),
    box([0.34, 0.06, 0.18], [-0.66, 0.2, 0], house),
    ...boats([0.02, -0.18], 0.24, 0.12),
    // Torpedo tubes on both sides.
    ...[-1, 1].map((s) => box([0.24, 0.04, 0.07], [-0.3, 0.2, s * 0.08], "#6b757a")),
  ];
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** Liberty ship: 134.6 m long and 17.3 wide, all in grey: five holds, three masts with two of them before the house,
 * and the funnel in the middle. After photographs of John W. Brown at sea and of Jeremiah O'Brien. */
function liberty() {
  const [hull, house] = ["#5c676e", "#717c82"];
  const parts = [
    plan(-1.3, 1.3, 0.18, -0.1, 0.03, BOOT),
    plan(-1.3, 1.33, 0.18, 0.03, 0.22, hull),
    plan(-1.26, 1.26, 0.16, 0.22, 0.24, "#6d6a5e"),
    plan(1.0, 1.36, 0.14, 0.22, 0.27, hull),
    // Three decks and the wheelhouse forward, and one deck less behind the funnel.
    box([0.26, 0.24, 0.32], [-0.02, 0.36, 0], house),
    box([0.26, 0.14, 0.32], [-0.28, 0.31, 0], house),
    box([0.14, 0.08, 0.34], [0.03, 0.51, 0], house),
    rod(0.055, 0.28, [-0.12, 0.56, 0], "#4b555b"),
    ...boats([-0.06, -0.32], 0.4, 0.18, "#8a9296"),
    box([0.18, 0.1, 0.22], [-1.14, 0.29, 0], house),
    // A gun at either end.
    rod(0.05, 0.05, [-1.16, 0.37, 0], hull),
    rod(0.05, 0.05, [1.12, 0.3, 0], hull),
    rod(0.008, 0.16, [-1.25, 0.41, 0], "#3a4248", 1.4),
  ];
  for (const x of [0.88, 0.47, 0.19, -0.56, -0.9])
    parts.push(box([0.18, 0.04, 0.18], [x, 0.26, 0], "#5f6343"));
  for (const x of [0.69, 0.32, -0.73]) {
    // Two posts side by side, with a boom each way.
    for (const s of [-1, 1]) parts.push(rod(0.012, 0.52, [x, 0.49, s * 0.045], "#4a5258"));
    parts.push(box([0.02, 0.015, 0.12], [x, 0.72, 0], "#4a5258"));
    for (const way of [-1, 1])
      parts.push(rod(0.008, 0.34, [x + way * 0.11, 0.42, 0], "#4a5258", way * -0.75));
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** A gunboat of the Yangtze flotilla: Ataka, 67.7 m long and 9.75 wide, low in the water. Bridge, masts and funnel stand
 * where the photograph of 1922 has them. She was white then. The grey of 1938 is our guess. */
/** `fights` leaves out the two guns, because they turn. */
function gunboat(fights = false) {
  const [hull, deck, house] = ["#8d979b", "#8b6f4e", "#9aa3a6"];
  const parts = [
    plan(-1.1, 1.1, 0.2, -0.06, 0.015, BOOT),
    plan(-1.1, 1.1, 0.2, 0.015, 0.15, hull),
    plan(-1.07, 1.06, 0.18, 0.15, 0.165, deck),
    // A tall narrow bridge far forward, and the great mast close behind it.
    box([0.16, 0.2, 0.22], [0.58, 0.26, 0], house),
    box([0.2, 0.015, 0.27], [0.57, 0.27, 0], "#d6cfb8"),
    box([0.18, 0.015, 0.25], [0.58, 0.37, 0], "#d6cfb8"),
    pole(0.014, 0.6, [0.46, 0.46, 0]),
    pole(0.008, 0.32, [0.46, 0.88, 0]),
    box([0.08, 0.03, 0.08], [0.46, 0.4, 0], house),
    pole(0.01, 0.42, [-0.51, 0.37, 0]),
    // One thin funnel between low houses.
    box([0.5, 0.06, 0.22], [0.04, 0.2, 0], house),
    rod(0.035, 0.24, [0.06, 0.29, 0], house),
    rod(0.037, 0.03, [0.06, 0.4, 0], "#2d3236"),
    // Awnings over the after deck.
    box([0.56, 0.05, 0.24], [-0.72, 0.19, 0], house),
    box([0.62, 0.012, 0.34], [-0.72, 0.265, 0], "#d6cfb8"),
    ...[-1, 1].map((side) => box([0.16, 0.035, 0.05], [-0.26, 0.23, side * 0.17], "#b9b39c")),
    // The two guns against aircraft, before and behind the funnel.
    pole(0.01, 0.13, [0.25, 0.27, 0], -0.5),
    pole(0.01, 0.13, [-0.15, 0.27, 0], 0.5),
  ];
  for (const [x, way] of fights
    ? []
    : [
        [0.82, 1],
        [-0.36, -1],
      ])
    parts.push(
      box([0.08, 0.08, 0.12], [x, 0.2, 0], house),
      pole(0.011, 0.2, [x + way * 0.12, 0.22, 0], way * -1.45),
    );
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** A river junk with three battened sails, as they carried most of what China moved by water: flat below, with a bluff,
 * square bow and stern. */
function junk() {
  const [wood, dark, sail] = ["#7a5636", "#4e3825", "#a9713f"];
  const parts = [
    hulk(
      [
        [-0.78, 0.14],
        [-0.5, 0.2],
        [0.35, 0.2],
        [0.76, 0.11],
      ],
      -0.06,
      0.1,
      dark,
    ),
    hulk(
      [
        [-0.82, 0.17],
        [-0.5, 0.22],
        [0.35, 0.22],
        [0.84, 0.13],
      ],
      0.1,
      0.18,
      wood,
    ),
    // The beam across the bow, higher than the deck.
    box([0.1, 0.07, 0.28], [0.8, 0.2, 0], dark),
    box([0.42, 0.14, 0.38], [-0.62, 0.24, 0], wood),
    box([0.3, 0.08, 0.36], [-0.7, 0.34, 0], dark),
    box([0.4, 0.08, 0.24], [0, 0.21, 0], "#8c7a55"),
  ];
  for (const [x, tall, wide] of [
    [0.58, 0.62, 0.34],
    [0.08, 0.95, 0.52],
    [-0.52, 0.6, 0.3],
  ]) {
    parts.push(rod(0.014, tall + 0.2, [x, 0.18 + tall / 2, 0], dark));
    for (let i = 0; i < 5; i++) {
      const w = wide * (1 - i * 0.07);
      const y = 0.32 + (tall * (i + 0.5)) / 6;
      parts.push(box([w, tall / 6 - 0.012, 0.012], [x - w * 0.18, y, 0.03], sail));
      parts.push(box([w * 1.03, 0.012, 0.018], [x - w * 0.18, y + tall / 12, 0.03], dark));
    }
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
/** Myoko class, as Ashigara was after her refit of 1939 to 1941: 204 m long and 21 m wide, five twin 8-inch turrets, a tall
 * bridge, and two funnels of which the first leans back into the second. */
function ashigara() {
  const [hull, house, deck] = ["#6d7779", "#78838a", "#7a5f48"];
  const g = mergeGeometries([
    plan(-1.98, 1.95, 0.2, -0.1, 0.02, BOOT),
    plan(-1.98, 2.02, 0.18, 0.02, 0.17, hull),
    plan(0.3, 2.0, 0.15, 0.17, 0.2, hull),
    plan(-1.94, 1.9, 0.14, 0.18, 0.205, deck),
    box([1.3, 0.09, 0.28], [-0.1, 0.24, 0], house),
    box([0.24, 0.3, 0.2], [0.5, 0.42, 0], house),
    box([0.18, 0.16, 0.24], [0.48, 0.63, 0], house),
    box([0.12, 0.05, 0.18], [0.49, 0.73, 0], "#39424a"),
    rod(0.012, 0.4, [0.36, 0.86, 0], "#4a5258"),
    // The big funnel leans, and is two pipes in one.
    rod(0.08, 0.36, [0.14, 0.44, 0], house, 0.3),
    rod(0.083, 0.05, [0.09, 0.6, 0], "#2d3236", 0.3),
    rod(0.055, 0.32, [-0.2, 0.42, 0], house, 0.15),
    rod(0.058, 0.05, [-0.22, 0.57, 0], "#2d3236", 0.15),
    box([0.2, 0.16, 0.16], [-0.62, 0.36, 0], house),
    pole(0.013, 0.6, [-0.5, 0.6, 0]),
    rod(0.13, 0.1, [1.13, 0.27, 0], house),
    rod(0.13, 0.1, [-1.0, 0.27, 0], house),
    // Two catapults for her seaplanes.
    ...[-1, 1].map((s) => box([0.3, 0.025, 0.035], [-0.42, 0.3, s * 0.13], "#4a5560")),
    ...boats([0.3], 0.32, 0.17),
    ...flak([0.26, 0.02, -0.12, -0.3], 0.3, 0.14),
  ]);
  g.computeVertexNormals();
  return g;
}
/** Sendai class: 162 m long and 14 m wide, four slim funnels, and single 14 cm guns behind shields. */
function naka() {
  const [hull, house, deck] = ["#6d7779", "#78838a", "#7a5f48"];
  const g = mergeGeometries([
    plan(-1.58, 1.55, 0.15, -0.1, 0.02, BOOT),
    plan(-1.58, 1.62, 0.14, 0.02, 0.15, hull),
    plan(0.45, 1.6, 0.12, 0.15, 0.2, hull),
    plan(-1.54, 0.46, 0.12, 0.15, 0.165, deck),
    box([1.05, 0.06, 0.18], [0.0, 0.2, 0], house),
    box([0.2, 0.2, 0.18], [0.56, 0.3, 0], house),
    box([0.16, 0.06, 0.2], [0.56, 0.43, 0], "#4a5560"),
    pole(0.012, 0.6, [0.47, 0.66, 0]),
    ...[0.34, 0.16, -0.02, -0.2].flatMap((x, i) => [
      rod(0.038, 0.3, [x, 0.37, 0], house, 0.05),
      rod(0.041, 0.035, [x - 0.007, 0.5 + (i ? 0 : 0.01), 0], "#2d3236", 0.05),
    ]),
    pole(0.011, 0.5, [-0.42, 0.45, 0]),
    box([0.16, 0.08, 0.14], [-0.44, 0.24, 0], house),
    // Torpedo tubes on both sides.
    ...[-1, 1].map((s) => box([0.18, 0.03, 0.05], [-0.3, 0.2, s * 0.1], "#4a5258")),
    ...boats([0.08], 0.27, 0.12),
  ]);
  g.computeVertexNormals();
  return g;
}
/** A Japanese destroyer of the twenties and thirties: some 112 m long and 10 m wide, two raked funnels and a high bow. */
function destroyer() {
  const [hull, house] = ["#6d7779", "#78838a"];
  const g = mergeGeometries([
    plan(-1.12, 1.1, 0.11, -0.08, 0.01, BOOT),
    plan(-1.12, 1.16, 0.1, 0.01, 0.1, hull),
    plan(0.4, 1.15, 0.09, 0.1, 0.16, hull),
    box([0.7, 0.05, 0.12], [-0.05, 0.12, 0], house),
    box([0.15, 0.14, 0.13], [0.43, 0.22, 0], house),
    box([0.12, 0.05, 0.14], [0.43, 0.31, 0], "#4a5560"),
    pole(0.009, 0.42, [0.34, 0.42, 0]),
    ...[0.12, -0.12].flatMap((x) => [
      rod(0.042, 0.2, [x, 0.24, 0], house, 0.14),
      rod(0.045, 0.03, [x - 0.013, 0.33, 0], "#2d3236", 0.14),
    ]),
    box([0.16, 0.035, 0.05], [0.0, 0.16, 0], "#4a5258"),
    box([0.16, 0.035, 0.05], [-0.26, 0.16, 0], "#4a5258"),
    box([0.12, 0.07, 0.1], [-0.42, 0.17, 0], house),
    pole(0.008, 0.3, [-0.4, 0.33, 0]),
  ]);
  g.computeVertexNormals();
  return g;
}
/** An American fleet submarine on the surface: 94 m long, low in the water, with one gun on deck. */
function submarine() {
  const [hull, deck] = ["#2f363a", "#3a4146"];
  const g = mergeGeometries([
    plan(-0.92, 0.94, 0.07, -0.06, 0.05, hull),
    plan(-0.86, 0.94, 0.045, 0.05, 0.08, deck),
    box([0.26, 0.1, 0.06], [0.06, 0.13, 0], hull),
    box([0.12, 0.05, 0.055], [0.08, 0.2, 0], hull),
    pole(0.007, 0.16, [0.03, 0.29, 0]),
    pole(0.007, 0.12, [0.08, 0.27, 0]),
  ]);
  g.computeVertexNormals();
  return g;
}
/** A 77-foot motor torpedo boat by Elco, drawn at more than twice her size so that she can be seen at all. */
function torpedoBoat() {
  const [hull, house] = ["#4c5a4e", "#59675a"];
  const g = mergeGeometries([
    plan(-0.55, 0.62, 0.15, -0.04, 0.02, BOOT),
    plan(-0.55, 0.66, 0.16, 0.02, 0.1, hull),
    box([0.42, 0.06, 0.18], [0.06, 0.13, 0], house),
    box([0.03, 0.05, 0.17], [0.22, 0.18, 0], "#9fb0b4"),
    pole(0.007, 0.2, [-0.02, 0.25, 0]),
    // Two turrets with machine guns, and a torpedo tube at each corner.
    ...[-1, 1].flatMap((s) => [
      rod(0.035, 0.05, [-0.05 * s - 0.08, 0.17, s * 0.09], "#39424a"),
      box([0.3, 0.045, 0.045], [0.2, 0.13, s * 0.15], "#39424a"),
      box([0.28, 0.045, 0.045], [-0.3, 0.13, s * 0.15], "#39424a"),
    ]),
  ]);
  g.computeVertexNormals();
  return g;
}
/** HMS Hermes: 227 m long, one island to the right, and a ramp in the bow from which the Sea Harriers jumped. */
function hermes() {
  const [hull, deck, house, dark] = ["#87929a", "#4a5054", "#929ca3", "#3a4043"];
  const ramp = new THREE.Shape([
    new THREE.Vector2(1.5, 0.34),
    new THREE.Vector2(2.22, 0.34),
    new THREE.Vector2(2.22, 0.47),
    new THREE.Vector2(1.95, 0.41),
    new THREE.Vector2(1.7, 0.36),
  ]);
  const jet = (x: number, z: number, turn: number) => [
    tinted(new THREE.BoxGeometry(0.28, 0.035, 0.035).rotateY(turn).translate(x, 0.375, z), "#4b5560"),
    tinted(new THREE.BoxGeometry(0.07, 0.012, 0.15).rotateY(turn).translate(x, 0.385, z), "#4b5560"),
  ];
  const g = mergeGeometries([
    plan(-2.2, 2.0, 0.27, -0.1, 0.02, BOOT),
    plan(-2.24, 2.2, 0.28, 0.02, 0.22, hull),
    box([4.2, 0.11, 0.56], [-0.08, 0.27, 0], hull),
    box([4.3, 0.025, 0.72], [-0.06, 0.335, 0], deck),
    // The deck that slants out over the left side.
    box([2.2, 0.024, 0.2], [-0.5, 0.336, -0.42], deck),
    tinted(
      new THREE.ExtrudeGeometry(ramp, { depth: 0.36, bevelEnabled: false }).translate(0, 0, -0.32),
      deck,
    ),
    box([4.1, 0.004, 0.012], [-0.05, 0.35, -0.14], "#d8dad4"),
    box([0.95, 0.2, 0.14], [0.08, 0.44, 0.3], house),
    box([0.5, 0.14, 0.13], [0.2, 0.6, 0.3], house),
    box([0.3, 0.04, 0.18], [0.36, 0.63, 0.3], dark),
    box([0.24, 0.2, 0.11], [-0.05, 0.64, 0.3], house),
    box([0.2, 0.03, 0.1], [-0.05, 0.75, 0.3], dark),
    pole(0.016, 0.62, [0.18, 0.92, 0.3]),
    box([0.03, 0.09, 0.22], [0.18, 1.0, 0.3], dark),
    box([0.05, 0.07, 0.16], [-0.32, 0.6, 0.3], dark),
    ...jet(-1.2, 0.2, 0.5),
    ...jet(-1.5, 0.2, 0.5),
    ...jet(-1.8, 0.18, 0.5),
    ...jet(-0.9, 0.2, 0.5),
    box([0.34, 0.07, 0.07], [0.95, 0.39, 0.2], "#4d5638"),
    box([0.34, 0.07, 0.07], [1.35, 0.39, 0.2], "#4d5638"),
  ]);
  g.computeVertexNormals();
  return g;
}
/** A Type 21 frigate, like Ardent and Antelope: 117 m long, low and sharp, with a hangar for one Lynx at the stern. */
function frigate() {
  const [hull, house, dark] = ["#8d989f", "#98a2a8", "#3d454a"];
  const g = mergeGeometries([
    plan(-1.13, 1.08, 0.12, -0.08, 0.01, BOOT),
    plan(-1.15, 1.2, 0.125, 0.01, 0.12, hull),
    plan(-0.62, 1.2, 0.125, 0.12, 0.17, hull),
    box([0.42, 0.012, 0.23], [-0.9, 0.13, 0], dark),
    box([1.0, 0.09, 0.2], [-0.12, 0.21, 0], house),
    box([0.3, 0.1, 0.19], [0.34, 0.3, 0], house),
    box([0.03, 0.035, 0.17], [0.495, 0.33, 0], "#2a3135"),
    box([0.15, 0.06, 0.09], [0.58, 0.2, 0], "#59646b"),
    pole(0.014, 0.42, [0.22, 0.52, 0]),
    box([0.03, 0.05, 0.15], [0.22, 0.56, 0], dark),
    rod(0.035, 0.05, [0.33, 0.38, 0], "#c9cdc8"),
    rod(0.055, 0.2, [-0.22, 0.34, 0], house, 0.1),
    rod(0.058, 0.03, [-0.23, 0.44, 0], "#2d3236", 0.1),
    pole(0.01, 0.3, [-0.05, 0.4, 0]),
    box([0.26, 0.1, 0.2], [-0.52, 0.24, 0], house),
    box([0.1, 0.06, 0.1], [-0.42, 0.32, 0], "#59646b"),
    ...boats([-0.14], 0.28, 0.12, "#d9a05a"),
  ]);
  g.computeVertexNormals();
  return g;
}
/** Two like her, Fearless and Intrepid, had a dock in the stern that let landing craft swim out: 158 m long. */
function assault() {
  const [hull, house, dark] = ["#8a959b", "#97a1a7", "#434a4e"];
  const g = mergeGeometries([
    plan(-1.5, 1.45, 0.23, -0.1, 0.02, BOOT),
    plan(-1.52, 1.62, 0.24, 0.02, 0.22, hull),
    plan(0.1, 1.6, 0.23, 0.22, 0.28, hull),
    box([1.1, 0.014, 0.44], [-0.95, 0.227, 0], dark),
    box([0.04, 0.16, 0.34], [-1.53, 0.1, 0], "#23292c"),
    box([0.9, 0.14, 0.4], [0.18, 0.34, 0], house),
    box([0.5, 0.13, 0.36], [0.36, 0.47, 0], house),
    box([0.03, 0.04, 0.33], [0.615, 0.5, 0], "#2a3135"),
    // Two funnels, one on each side and one behind the other.
    rod(0.05, 0.3, [0.1, 0.52, 0.13], house),
    rod(0.05, 0.3, [-0.12, 0.52, -0.13], house),
    rod(0.053, 0.03, [0.1, 0.66, 0.13], "#2d3236"),
    rod(0.053, 0.03, [-0.12, 0.66, -0.13], "#2d3236"),
    pole(0.016, 0.6, [0.3, 0.8, 0]),
    box([0.03, 0.06, 0.2], [0.3, 0.92, 0], dark),
    ...boats([0.0, 0.34], 0.36, 0.25, "#6d7a80"),
    ...flak([0.85, -0.3], 0.29, 0.16),
    box([0.2, 0.06, 0.06], [-0.8, 0.27, 0], "#4d5638"),
  ]);
  g.computeVertexNormals();
  return g;
}
/** A landing ship of the Royal Fleet Auxiliary with the name of a knight, such as Sir Galahad: 126 m long, with doors in the
 * bow and the stern. */
function knight() {
  const [hull, house] = ["#8f999e", "#d5d6cf"];
  const g = mergeGeometries([
    plan(-1.2, 1.18, 0.17, -0.08, 0.02, BOOT),
    plan(-1.22, 1.27, 0.175, 0.02, 0.17, hull),
    plan(0.5, 1.26, 0.165, 0.17, 0.22, hull),
    box([1.35, 0.012, 0.31], [0.1, 0.177, 0], "#5c6466"),
    box([0.58, 0.16, 0.32], [-0.72, 0.25, 0], house),
    box([0.34, 0.12, 0.3], [-0.66, 0.39, 0], house),
    box([0.03, 0.04, 0.28], [-0.485, 0.41, 0], "#2a3135"),
    rod(0.05, 0.18, [-0.82, 0.5, 0], "#b9b8ae"),
    rod(0.053, 0.04, [-0.82, 0.58, 0], "#2d3236"),
    pole(0.012, 0.4, [-0.6, 0.62, 0]),
    ...[0.02, 0.42].flatMap((x) => [
      rod(0.016, 0.34, [x, 0.33, 0], "#c0a877"),
      pole(0.008, 0.34, [x + 0.13, 0.42, 0], -1.0),
    ]),
    ...boats([-0.62, -0.86], 0.32, 0.18, "#d9763a"),
    ...[0.25, 0.62, -0.18].flatMap((x) =>
      [-0.07, 0.07].map((z) => box([0.17, 0.05, 0.07], [x, 0.2, z], "#4d5638")),
    ),
  ]);
  g.computeVertexNormals();
  return g;
}
/** The round house of a gun that nobody sits in. */
function autogun() {
  const parts = [
    rod(0.05, 0.05, [0, -0.01, 0], "#59646b"),
    tinted(new THREE.CylinderGeometry(0.035, 0.058, 0.085, 8).translate(-0.005, 0.045, 0), "#a3adb2"),
  ];
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
export const SHIPS = {
  frigate: frigate(),
  hermes: hermes(),
  assault: assault(),
  knight: knight(),
  autogun: autogun(),
  ashigara: ashigara(),
  naka: naka(),
  destroyer: destroyer(),
  submarine: submarine(),
  torpedoBoat: torpedoBoat(),
  ship: freighter(),
  liberty: liberty(),
  lander: lander(),
  gunboat: gunboat(),
  patrol: gunboat(true),
  shield: shield(),
  gun: gun(),
  junk: junk(),
  queen: queen(),
  carolina: carolina(),
  wyoming: wyoming(),
  danae: danae(),
  twinTurret: turret("#a3adb0", 0.23),
  twinBarrels: barrels(2),
  tripleTurret: turret("#7f8b94", 0.29),
  tripleBarrels: barrels(3),
};
