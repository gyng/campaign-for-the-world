// Original recognition drawings, bow left. Ships use 230 × 100, aircraft and tracks 100 × 100.
import type { Stroke } from "./signs.ts";
import { staff } from "../data/tracks.ts";
const ink = (d: string): Stroke => ({ d, solid: true });
const line = (d: string): Stroke => ({ d });
const profile = (mass: string, spars = "") => (spars ? [ink(mass), line(spars)] : [ink(mass)]);

// Keep each turret separate. The second barrel group fires over the first.
// A broadside collapses the barrels in a mounting into a single line.
const capital = "M3 56Q26 60 53 60H151V64H227Q225 73 209 76L200 79H12Z ";
const tower = "M108 61V39H104V31H110V24H126V31H131V38H127V56H142V61Z ";
const abc = "M36 61V53L41 50H55V61 M60 61V44L64 41H78V61 M84 61V53L89 50H101V61 ";
const forward = "M39 54L14 49 M63 46L38 40 M87 54L71 52 ";
const nelsonHull = capital + abc + tower + "M138 61V33H154V61 M159 66V52H180V58H196V66 M182 58V51H193V58";
const nelson = profile(
  nelsonHull,
  forward + "M119 25V13 M167 56V13 M155 24H179 M158 54L167 24L175 54 M189 53L204 50",
);
const rodney = profile(
  nelsonHull + " M171 53V47H185V53",
  forward + "M117 25V16 M165 55V10 M153 21H177 M156 53L165 22L174 53 M177 47L211 42 M187 55L201 52",
);
const princeOfWales = profile(
  capital +
    "M33 60V52L38 49H54V60 M59 60V43H71V60 M74 60V30H70V25H91V34H94V55H149V42H165V65H145V61 M98 56V29H115V56 M130 56V31H145V56 M174 65V53H190L195 57V65",
  "M37 53L13 48 M62 46L40 41 M192 57L217 52 M84 27V9 M74 17H95 M158 44V16 M149 25H167",
);
const repulse = profile(
  "M2 58L38 61H121L126 66H228L216 75H12Z M31 62V52H47V62 M51 62V44H66V62 M69 62V39H64V32H86V52H94V62 M92 61L98 26H112L106 61 M122 62L128 27H142L136 62 M142 67V51H164V67 M177 67V56H193V67",
  "M34 55L9 50 M54 47L29 42 M191 59L216 54 M76 33L81 8 M69 19H93 M81 19L91 57 M156 55L162 14 M151 26H172 M162 26L173 65",
);

const deck = "M2 43H228V50H2Z M10 55H222L219 68L202 78H25L18 73Z M18 49H22V57H18Z M205 49H209V57H205Z ";
const victorious = profile(
  deck + "M31 48H193V60H31Z M78 45V34H74V28H96V35H102V18H123L128 44",
  "M88 30V6 M77 14H99 M136 44V23 M129 29H143",
);
const indomitable = profile(
  deck + "M18 49H206V63H18Z M73 43V31H69V26H98V34H103V16H128V34H144V44",
  "M86 28V6 M74 13H98 M138 37V17 M131 23H146",
);
const eagle = profile(
  deck + "M43 49H176V58H43Z M67 44V28H63V23H89V37H94V16H107V37H122V16H135V37H155V44",
  "M80 26V4 M69 11H92 M148 40V8 M137 16H159 M138 42L148 16L158 42",
);

// Colony and Town classes have paired mountings at both ends.
const cruiser =
  "M3 56L32 60H136L142 65H227L222 72L210 77H12Z M31 61V53H44V61 M48 61V45H62V61 M169 66V50H182V66 M186 66V57H199V66 ";
const guns = "M32 55L13 51 M51 48L31 43 M180 53L201 48 M197 59L216 55 ";
const colony = cruiser + "M65 61V39H61V32H84V54H142V45H162V66H137V61 M92 56V26H106V56 M124 56V29H138V56";
const nigeria = profile(colony, guns + "M76 35V8 M65 17H87 M151 46V14 M141 24H161 M108 53L118 38");
const kenya = profile(
  colony + " M70 33V26H82V33 M143 47V38H154V47",
  guns + "M78 30V10 M67 16H89 M149 40V12 M138 21H160",
);
const manchester = profile(
  cruiser +
    "M63 61V35H59V29H84V39H89V53H146V42H164V66H136V60 M90 55L95 25H109L104 55 M128 55L133 27H146L141 55",
  guns + "M78 32V7 M66 16H90 M155 44V11 M145 20H165 M112 55L122 37",
);
const cairo = profile(
  "M3 54Q26 59 41 59H83V65H227L218 77H12Z M30 60V50H43V60 M49 60V43H60V60 M63 60V34H59V28H81V60 M88 66L92 31H105L101 66 M113 66L117 32H130L126 66 M151 66V54H171V66 M178 66V46H190V66 M199 66V56H210V66",
  "M31 51L18 39 M51 45L39 33 M188 48L201 36 M208 58L219 45 M73 30V9 M63 17H84 M162 55V14 M151 23H173",
);
const penn = profile(
  "M3 51Q30 59 50 59H89L95 66H227Q225 74 213 75H12Z M39 60V52H51V60 M55 60V45H66V60 M69 60V36H65V30H84V49H91V61 M97 67L105 28H123L115 67 M130 67V59H154V67 M163 67V54H185V67 M194 67V57H206V67",
  "M42 54L25 50 M57 47L40 43 M84 45L90 10 M78 19H101 M90 20L97 59 M175 56V43 M204 60L221 56",
);
const ohio = profile(
  "M3 57H29V63H164V54H173V47H208V55H226L224 68L213 80H13Z M85 64V48H81V41H109V48H105V64 M188 49L192 21H207L203 49",
  "M22 58V42 M97 43V21 M89 29H105 M176 49V33 M32 59H84 M107 59H168 M50 58V65 M139 58V65",
);
const portLine = profile(
  "M3 49Q21 54 33 54V61H79V51H87V37H83V30H110V42H123V25H137V48H150V61H203V54H227L222 71L210 81H14Z",
  "M52 65V5 M24 20L52 62L80 20 M178 65V7 M150 21L178 62L207 21 M97 33V20 M120 53L145 33",
);
const mas = profile(
  "M20 48Q76 59 208 60L206 75H54Q40 72 20 48 M85 57L91 44H113V59 M118 60V52H166V62",
  "M110 46L114 18 M103 26H123 M148 53H185",
);
const ms = profile(
  "M6 43Q40 50 94 53L103 60H218V77H38Z M78 55V41H88V29H109L120 60 M135 61V51H162V61 M175 61V47H187V61",
  "M108 34L115 12 M104 20H124 M179 49L198 39 M32 49L72 55 M96 31V23H117",
);
const adua = profile(
  "M4 61Q37 58 79 58L90 52V34H119L125 47H141V55Q201 58 226 68L200 75H24Q10 72 4 61",
  "M99 36V17 M111 36V21 M68 60V47L47 43",
);
const uBoat = profile(
  "M3 54L41 61H86L97 57V31H118V39H136V49H119V57L185 63L227 61L207 72L168 75H29Z",
  "M105 34V12 M115 34V20 M128 41L143 31 M72 62V50L49 47",
);

export const SHIPS = {
  nelson,
  rodney,
  princeOfWales,
  repulse,
  victorious,
  indomitable,
  eagle,
  nigeria,
  kenya,
  cairo,
  manchester,
  ohio,
  portLine,
  penn,
  mas,
  ms,
  adua,
  uBoat,
  battleship: princeOfWales,
  battlecruiser: repulse,
  carrier: victorious,
  heavyCruiser: profile(
    cruiser +
      "M66 61V34H84V60 M91 61L96 27H108L103 61 M113 61L118 27H130L125 61 M135 61L140 27H152L147 66 M152 66V47H165V66",
    guns + "M78 35V12 M67 21H89 M159 48V19",
  ),
  lightCruiser: nigeria,
  antiAircraft: cairo,
  destroyer: penn,
  escort: profile(
    "M15 50L54 57H106V62H211L203 78H28Z M50 57V46H67V57 M72 58V31H94V57 M111 63L117 30H134L128 63 M155 64V52H183V64",
    "M54 48L34 40 M93 40V10 M83 19H104 M177 55L197 44",
  ),
  submarine: uBoat,
  torpedoBoat: mas,
  merchant: portLine,
  tanker: ohio,
  troopship: profile(
    "M3 52H34V43H53V34H171V43H197V53H226L218 73L205 81H15Z M81 36L85 11H102L98 36 M125 36L129 11H146L142 36",
    "M40 47V9 M186 47V9",
  ),
  transport: profile(
    "M4 47H33V59H142V42H153V30H183V50H225L216 78H17Z M188 53V23H202V53",
    "M56 60V13 M56 53L30 24 M113 59V15 M113 52L86 24",
  ),
};

// Overhead recognition views. The diver's wing break is exaggerated in projection.
const scout = [
  ink(
    "M45 30L46 10Q50 -1 54 10L56 30L98 37V49H55L53 79L68 83V91H32V83L47 79L45 49H2V37Z M16 20L22 6L28 20V75L22 89L16 75Z M72 20L78 6L84 20V75L78 89L72 75Z",
  ),
];
const patrol = [
  ink(
    "M41 32Q40 10 50 4Q60 10 59 32L96 34V45H59L54 78L70 83V90H30V83L46 78L41 45H4V34Z M23 21H32V54H23Z M68 21H77V54H68Z M6 43H12V63H6Z M88 43H94V63H88Z",
  ),
];
export const AIRCRAFT = {
  fighter: [
    ink(
      "M44 32Q44 9 50 4Q56 9 56 32Q97 36 96 49Q95 58 55 52L53 78Q70 81 67 89L52 88L50 97L48 88L33 89Q30 81 47 78L45 52Q5 58 4 49Q3 36 44 32",
    ),
  ],
  twinFighter: [
    ink(
      "M44 32L50 9L56 32L96 43V51H57L50 63L43 51H4V43Z M22 16H32L30 87H24Z M68 16H78L76 87H70Z M14 80H86V88H14Z",
    ),
  ],
  diveBomber: [
    ink(
      "M44 34L45 10L50 3L55 10L56 34L68 41L96 25V41L67 60L55 53L53 78L69 84V93L50 90L31 93V84L47 78L45 53L33 60L4 41V25L32 41Z",
    ),
  ],
  levelBomber: [
    ink(
      "M43 35V17Q50 -1 57 17V35L98 40V52H56L54 79H73V89H27V79H46L44 52H2V40Z M21 22H31V56H21Z M69 22H79V56H69Z",
    ),
  ],
  torpedo: [ink("M43 26V10Q50 3 57 10V26H95L98 30V46H57L53 78H71V90H29V78H47L43 46H2V30L5 26Z")],
  reconnaissance: scout,
  floatplane: scout,
  flyingBoat: patrol,
  maritimePatrol: patrol,
  transport: [
    ink(
      "M42 39Q40 10 50 4Q60 10 58 39L97 30V43L56 56L53 77L73 86V94L50 90L27 94V86L47 77L44 56L3 43V30Z M24 23H33V55H24Z M67 23H76V55H67Z",
    ),
  ],
  glider: [ink("M47 30Q50 -8 53 30L99 34V42H53L52 81H67V87H33V81H48L47 42H1V34Z")],
  helicopter: [
    ink("M41 34Q50 10 59 34V51L53 60L51 91H49L47 60L41 51Z"),
    line("M18 9L82 73 M18 73L82 9 M37 90H63"),
  ],
  jet: [ink("M50 4L59 36L94 72L57 62L56 75L70 92L50 86L30 92L44 75L43 62L6 72L41 36Z")],
};

// MIL-STD-2525B Change 2, Tables I, A-VI, A-VIII and A-IX.
const surface = {
  friendly: "M50 6A44 44 0 1 1 50 94A44 44 0 1 1 50 6Z",
  hostile: "M50 5L95 50L50 95L5 50Z",
  neutral: "M10 10H90V90H10Z",
  unknown: "M27 27C27 -2 73 -2 73 27C102 27 102 73 73 73C73 102 27 102 27 73C-2 73 -2 27 27 27Z",
};
const air = {
  friendly: "M12 88C12 -19 88 -19 88 88",
  hostile: "M12 88V39L50 6L88 39V88",
  neutral: "M12 88V10H88V88",
  unknown: "M30 88C-2 88 -2 33 30 33C30 -2 70 -2 70 33C102 33 102 88 70 88",
};
const subsurface = {
  friendly: "M12 12C12 119 88 119 88 12",
  hostile: "M12 12V61L50 94L88 61V12",
  neutral: "M12 12V90H88V12",
  unknown: "M30 12C-2 12 -2 67 30 67C30 102 70 102 70 67C102 67 102 12 70 12",
};
export const FRAMES = { surface, air, subsurface };
export type Affiliation = keyof typeof surface;
const merchant = line("M33 52V28H67V52H75L65 72H35L25 52Z");
export const NATO = {
  carrier: [ink("M31 32H50V50H69L50 69L31 50Z")],
  battleship: [
    line(
      "M30 50H38C48 50 48 63 38 63H30V37H38C48 37 48 50 38 50 M55 50H63C73 50 73 63 63 63H55V37H63C73 37 73 50 63 50",
    ),
  ],
  cruiser: [line("M45 42C26 22 22 78 45 59 M71 42C52 22 48 78 71 59")],
  destroyer: [line("M30 37H35C49 37 49 63 35 63H30Z M55 37H60C74 37 74 63 60 63H55Z")],
  escort: [line("M31 65V37H46 M31 49H44 M55 65V37H70 M55 49H68")],
  patrol: [ink("M41 31H59V50H71L50 70L29 50H41Z")],
  submarine: [ink("M24 43L34 32H66L76 43L66 54H34Z")],
  merchant: [merchant],
  tanker: [merchant, line("M50 39A10 11 0 1 1 50 61A10 11 0 1 1 50 39Z")],
  troopship: [merchant, line("M44 63V39H52C64 39 64 52 52 52H44")],
  fighter: [line("M39 79V39H65 M39 57H60")],
  bomber: [line("M38 57H52C70 57 70 76 52 76H38V38H52C69 38 69 57 52 57")],
  attack: [line("M33 78L50 36L67 78 M39 64H61")],
  reconnaissance: [line("M38 78V38H52C69 38 69 58 52 58H38 M50 58L65 78")],
  transport: [line("M65 45C30 13 25 100 66 70")],
  helicopter: [line("M25 46L75 69V46L25 69Z")],
  maritimePatrol: [line("M38 78V38H52C69 38 69 59 52 59H38")],
};
const seaTypes = {
  nelson: "battleship",
  rodney: "battleship",
  princeOfWales: "battleship",
  repulse: "battleship",
  victorious: "carrier",
  indomitable: "carrier",
  eagle: "carrier",
  nigeria: "cruiser",
  kenya: "cruiser",
  cairo: "cruiser",
  manchester: "cruiser",
  ohio: "tanker",
  portLine: "merchant",
  penn: "destroyer",
  mas: "patrol",
  ms: "patrol",
  adua: "submarine",
  uBoat: "submarine",
  battleship: "battleship",
  battlecruiser: "battleship",
  carrier: "carrier",
  heavyCruiser: "cruiser",
  lightCruiser: "cruiser",
  antiAircraft: "cruiser",
  destroyer: "destroyer",
  escort: "escort",
  submarine: "submarine",
  torpedoBoat: "patrol",
  merchant: "merchant",
  tanker: "tanker",
  troopship: "troopship",
  transport: "merchant",
} as const satisfies Record<keyof typeof SHIPS, keyof typeof NATO>;
const airTypes = {
  fighter: "fighter",
  twinFighter: "fighter",
  diveBomber: "attack",
  levelBomber: "bomber",
  torpedo: "attack",
  reconnaissance: "reconnaissance",
  floatplane: "reconnaissance",
  flyingBoat: "maritimePatrol",
  maritimePatrol: "maritimePatrol",
  transport: "transport",
  glider: "transport",
  helicopter: "helicopter",
  jet: "fighter",
} as const satisfies Record<keyof typeof AIRCRAFT, keyof typeof NATO>;
export type Track =
  | { symbol: "ships"; craft: keyof typeof SHIPS }
  | { symbol: "plane"; craft: keyof typeof AIRCRAFT };
export const BROADSIDE = { x: 18, y: 57, w: 220, h: 96 };
export const PLAN = { x: 55, y: 16, w: 146, h: 146 };
export function trackSign(f: Track, signs: string, affiliation: Affiliation = "friendly") {
  const type = f.symbol === "ships" ? seaTypes[f.craft] : airTypes[f.craft];
  if (signs === "nato") {
    const domain = f.symbol === "plane" ? "air" : type === "submarine" ? "subsurface" : "surface";
    return {
      box: PLAN,
      strokes: [line(FRAMES[domain][affiliation]), ...NATO[type]],
      width: 100,
      pen: 6,
      frame: true,
    };
  }
  if (f.symbol === "plane") {
    const key = staff[signs]?.[f.craft];
    if (key) return { box: PLAN, strokes: STAFF_AIR[key], width: 100, pen: 6, frame: false };
    if (signs === "british")
      return {
        box: PLAN,
        strokes: affiliation === "hostile" ? RAF_PLOT.track : RAF_PLOT.squadron,
        width: 100,
        pen: 4,
        frame: false,
      };
  }
  return f.symbol === "ships"
    ? {
        box: BROADSIDE,
        strokes: SHIPS[f.craft],
        width: 230,
        pen: SHIPS[f.craft] === portLine ? 6 : 4,
        frame: false,
      }
    : { box: PLAN, strokes: AIRCRAFT[f.craft], width: 100, pen: 4, frame: false };
}
export function paintTrack(g: CanvasRenderingContext2D, sign: ReturnType<typeof trackSign>) {
  const { x, y, w, h } = sign.box;
  g.save();
  g.translate(x, y);
  if (sign.width === 230) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  g.scale(w / sign.width, h / 100);
  g.lineJoin = "round";
  sign.strokes.forEach((s, i) => {
    const path = new Path2D(s.d);
    // Give the type clearance at the corners of the diamond and quatrefoil.
    if (i === 1 && sign.strokes[0].d === air.unknown) {
      g.translate(8, 6);
      g.scale(0.84, 0.84);
    }
    if (i === 1 && (sign.strokes[0].d === surface.hostile || sign.strokes[0].d === surface.unknown)) {
      const scale = s === merchant ? 0.77 : 0.9;
      g.translate(50, 50);
      g.scale(scale, scale);
      g.translate(-50, -50);
    }
    g.lineWidth = sign.frame && i === 0 ? 7 : sign.pen;
    if (s.solid) g.fill(path);
    else g.stroke(path);
  });
  g.restore();
}

// Optional staff-map layer. Letterforms,
// strokes and spacing enlarged independently for the 17 px ink area.
const wings = line("M5 29L38 44V56L5 71Z M95 29L62 44V56L95 71Z");
const army = line("M7 42L50 58L93 42V75L50 58L7 75Z M50 58V91");
const navy = line("M5 47Q30 13 50 52Q70 13 95 47");
export const STAFF_AIR = {
  jagd: [wings, line("M42 23H59 M53 23V65Q53 85 35 71")],
  zerstoerer: [wings, line("M35 23H65L35 77H65")],
  stuka: [
    line(
      "M4 28L25 43V57L4 72Z M96 28L79 43V57L96 72Z M52 28C31 12 25 43 43 49S52 87 30 72 M66 30V70Q66 79 77 75 M57 43H76",
    ),
  ],
  kampf: [wings, line("M40 22V78 M64 22L40 50L64 78")],
  fern: [wings, line("M40 78V23H66 M40 49H58")],
  nah: [wings, line("M33 79L50 20L67 79 M40 59H60")],
  lufttorpedo: [
    line("M5 13L50 32L95 13V51L50 32L5 51Z M39 7V55 M63 7L39 32L63 55 M27 63V94H46 M52 63H82 M67 63V94"),
  ],
  lufttransport: [wings, line("M29 23H71 M50 23V78")],
  ijaFighter: [army, line("M50 58V9L32 28 M50 9L68 28")],
  ijaLight: [army, line("M50 58V38 M35 23A15 15 0 1 0 65 23A15 15 0 1 0 35 23")],
  ijaHeavy: [army, line("M50 58V38"), ink("M35 23A15 15 0 1 0 65 23A15 15 0 1 0 35 23")],
  ijaRecon: [army, line("M50 58V10 M28 10H72 M28 27H72")],
  ijnWing: [line("M9 20H91L50 88Z")],
  ijnCarrier: [navy, line("M50 52V58 M35 73A15 15 0 1 0 65 73A15 15 0 1 0 35 73")],
  ijnBoat: [navy, line("M50 52V59 M31 59H69L50 89Z")],
  usSquadron: [line("M5 31H95V85H5Z M40 8V23 M60 8V23 M50 58C8 13 8 103 50 58C92 13 92 103 50 58Z")],
  italianObservation: [
    line("M19 32V89L86 60Z M53 46V25 M31 14Q50 9 53 25Q56 9 75 14 M33 60A8 11 0 1 0 49 60A8 11 0 1 0 33 60"),
  ],
  vvsSingleSeat: [line("M94 50H6L29 32 M6 50L29 68 M40 27V73 M94 39V61")],
  vvsBomber: [line("M12 24V76 M28 24V76 M12 50H76L94 33 M76 50L94 67")],
  vvsArmyRecon: [line("M12 24V76 M28 24V76 M12 50H94")],
} satisfies Record<string, Stroke[]>;

// RAF sector table. Paint the plaque first, then centre the squadron number.
export const RAF_PLOT = {
  squadron: [ink("M9 9H91V91H9Z")],
  flight: [ink("M6 50A44 44 0 1 0 94 50A44 44 0 1 0 6 50")],
  section: [ink("M50 6L96 91H4Z")],
  track: [ink("M12 15L94 50L12 85L33 50Z")],
} satisfies Record<string, Stroke[]>;
