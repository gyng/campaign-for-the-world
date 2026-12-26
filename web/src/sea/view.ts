// The picture of the open sea: water, ships with their wakes, aircraft, torpedoes, and lines drawn on the water. It only looks
// at the day and changes nothing in it.
import * as THREE from "three";
import { SIDE_LINES, SEA_LOOK } from "../data/narrows.ts";
import { Camera } from "../render/camera.ts";
import { Crowd } from "../render/crowd.ts";
import { Daylight } from "../render/daylight.ts";
import { wrap } from "../render/dogfight.ts";
import { Fx } from "../render/fx.ts";
import { SEA_PLANES, SEA_SHIPS } from "../render/models/pedestal.ts";
import { calm } from "../render/spring.ts";
import { readSettings } from "../ui/settings.ts";
import { graphicsOf, meet } from "../render/quality.ts";
import { type Spot, Strokes } from "../render/strokes.ts";
import { type Point as Dot, Trails } from "../render/trails.ts";
import { Apart } from "./apart.ts";
import type { Day, Flight, Group, SeaEvent, Ship } from "./day.ts";
import { conditions, Sky, type Forecast } from "./sky.ts";
import { MODELS } from "../render/models.ts";
import { KM, Water } from "./water.ts";

/** Lengths of the ship models in their own units. */
const LONG: Record<string, number> = {
  ship: 2.62,
  tanker: 2.78,
  carrier: 4,
  colony: 3.02,
  danae: 2.82,
  escort: 2.04,
};
/** Aircraft are drawn this many pixels wide from wing to wing: from near by, and from far off, where ships matter more. */
const WINGS = [32, 15];
const SPAN = 12;
const breadth = Object.fromEntries(
  Object.entries({ ...SEA_PLANES, stuka: MODELS.stuka, bf109: MODELS.bf109, cr42: MODELS.cr42 }).map(
    ([name, g]) => {
      g.computeBoundingBox();
      return [name, g.boundingBox!.getSize(new THREE.Vector3()).z / SPAN];
    },
  ),
);
/** Units of height in a km. Less than along the sea, or high flyers would hang far off their place. */
export const LIFT = 0.75;
/** Points of a wake, and units between two of them. */
const [WAKE, STEP] = [44, 0.16];
/** Seconds of the war that a squadron's way is kept, for the aircraft that follow its leader. */
const KEPT = 90;
const { clamp, lerp } = THREE.MathUtils;

type Trace = {
  x: number;
  z: number;
  turn: number;
  lean: number;
  list: number;
  past: Dot[];
  wet?: number;
  down: number;
};
type Bird = {
  x: number;
  y: number;
  z: number;
  way: number;
  bank: number;
  left: Dot[];
  right: Dot[];
  seen: number;
  /** It trails smoke. */
  burns: boolean;
  soot: Dot[];
};
/** Where a squadron has been, newest first, and how far it has gone from formation into line astern. */
type Track = { past: [t: number, x: number, y: number, z: number][]; line: number; seen: number };
type Faller = {
  model: string;
  x: number;
  y: number;
  z: number;
  way: number;
  speed: number;
  drop: number;
  t: number;
  soot: Dot[];
};

export class SeaView {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: Camera;
  readonly fx = new Fx();
  readonly strokes = new Strokes({ height: () => 0 });
  private scene = new THREE.Scene();
  private crowd = new Crowd(90, ["ship", "danae", "submarine", "torpedoBoat"], SEA_SHIPS);
  /** Aircraft throw no sharp shadow: it would look like a second squadron. See `shade`. */
  private planes = new Crowd(90, ["stuka", "bf109", "cr42"], SEA_PLANES);
  private wakes = new Trails(60000);
  /** Ribbons of wingtips, smoke of aircraft, and tracers. */
  private air = new Trails(48000);
  private water: Water;
  private sun = new THREE.DirectionalLight();
  private fill = new THREE.HemisphereLight("#bcd3dc", "#2d4a52", 1.2);
  private light: Daylight;
  private sky?: Sky;
  private settings = readSettings();
  private fineWakes: boolean;
  private frames = 0;
  private slow = 0;
  private late = 0;
  private forecast: Forecast;
  private day: Day;
  private ships = new Map<number, Trace>();
  private birds = new Map<string, Bird>();
  private tracks = new Map<number, Track>();
  /** Walls of smoke by where they begin, and when they were first seen. */
  private walls = new Map<string, number>();
  private apart = new Apart();
  private flare = new THREE.PointLight(SEA_LOOK.star, 0, 60, 0.6);
  private fallers: Faller[] = [];
  private at = new THREE.Object3D();
  private clock = 0;
  private haze = new THREE.Color();
  private shot = 0;
  /** Behind the first page the sea moves although the day has not begun. */
  idle = true;
  /** Set by the ear, to hear what the picture shows. */
  heard: (what: string, x: number, z: number, big?: number) => void = () => {};
  /** Lines for whoever holds a pencil: the hands draw here before the frame is drawn. */
  draw: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, day: Day, forecast: Forecast) {
    this.forecast = forecast;
    this.light = new Daylight(forecast.latitude);
    this.day = day;
    const { size } = day.catalog;
    this.camera = new Camera(size[0] * KM, size[1] * KM, 11, 330);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    meet(this.renderer.getContext());
    const settings = { ...this.settings };
    if (settings.quality === "auto" && matchMedia("(pointer: coarse), (max-width: 600px)").matches)
      settings.quality = "low";
    const { scale, shadows, smoke, trees } = graphicsOf(settings);
    const medium = settings.quality !== "own" && trees === "fewer";
    this.fineWakes = settings.quality === "own" || trees === "all";
    const resolution = medium ? 0.75 : scale;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * resolution);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.shadowMap.enabled = !medium && shadows !== "off";
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.fx.share = smoke === "all" ? 1 : 0.5;
    if (settings.weather && (trees !== "few" || forecast.belt)) {
      this.sky = new Sky(this.renderer, trees === "all" ? 2 : trees === "fewer" ? 3 : 4);
      this.scene.add(this.sky.group);
    }
    this.water = new Water(day.catalog, this.sky, trees === "all" ? 200 : trees === "fewer" ? 128 : 0);
    this.planes.group.traverse((o) => (o.castShadow = false));
    this.sun.castShadow = this.renderer.shadowMap.enabled;
    this.sun.shadow.mapSize.setScalar(shadows === "high" ? 2048 : 1024);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.water.group.renderOrder = -2;
    this.water.wash(this.wakes.mesh.material);
    this.wakes.mesh.renderOrder = 2;
    this.scene.add(
      this.water.group,
      this.crowd.group,
      this.planes.group,
      this.flare,
      this.air.mesh,
      this.wakes.mesh,
      this.strokes.mesh,
      this.fx.points,
      this.fx.trails.mesh,
      this.sun,
      this.sun.target,
      this.fill,
    );
    this.scene.fog = new THREE.Fog("#a9c2cc", 300, 1100);
    const fit = () => {
      this.renderer.setSize(innerWidth, innerHeight, false);
      this.camera.resize(innerWidth, innerHeight);
    };
    fit();
    addEventListener("resize", fit);
  }
  /** Another day begins. */
  reset() {
    this.ships.clear();
    this.birds.clear();
    this.tracks.clear();
    this.walls.clear();
    this.fallers = [];
    this.fx.reset();
  }
  /** Units of the sea that one pixel covers, in the middle of the view. */
  get pixel() {
    return (2 * Math.tan((this.camera.lens.fov * Math.PI) / 360) * this.camera.distance) / innerHeight;
  }
  /** How much larger ships are drawn than the sim has them, so that they can be told apart from far away. */
  get swell() {
    return Math.max(1, (this.camera.distance / 14) ** 0.74);
  }
  /** Units from wing to wing. */
  get wings() {
    const far = THREE.MathUtils.smoothstep(this.camera.distance, 35, 130);
    return Math.max(0.24, lerp(WINGS[0], WINGS[1], far) * this.pixel);
  }

  frame(dt: number) {
    const start = performance.now();
    const { day, camera, fx, strokes } = this;
    // Smoke and waves go on at the pace of the player, but stand still with the war.
    const flow = day.paused && !day.hud.over && !this.idle ? 0 : dt;
    this.clock += flow;
    camera.update(dt);
    const { target, distance } = camera;
    const sky = conditions(this.forecast, day.hud.minutes);
    sky.cloud = day.hud.cloud;
    sky.rain = this.sky?.cells(day, camera, this.forecast.belt) ?? 0;
    if (!this.settings.weather) sky.cloud = sky.rain = sky.haze = 0;
    this.shine(sky);

    const drift = calm.matches ? 0 : flow;
    this.sky?.update(drift, camera, this.light, sky);
    this.water.update(drift, target.x, target.z, this.light, distance, sky);
    strokes.clear(target.x, target.z, distance * 2.6 + 30);
    this.crowd.clear();
    this.planes.clear();
    this.sail(flow, dt);
    this.wing(flow, dt);
    this.fall(flow);
    this.dusk(flow);
    this.lines();
    this.draw();
    strokes.done();
    this.crowd.done();
    this.planes.done();
    this.wakes.done();
    this.air.done();
    fx.update(flow, this.renderer.domElement.height, camera.lens, Math.cos(sky.angle) * sky.force * 0.41);
    this.sky?.clouds.paint(this.renderer, camera.lens, this.flare);
    this.renderer.render(this.scene, camera.lens);
    if (this.settings.quality === "auto" && this.sky && this.sky.clouds.divisor < 4) {
      // Count missed refreshes too. WebGL can queue work after frame() returns.
      const ms = performance.now() - start;
      if (ms >= 9) this.slow++;
      if (ms >= 17 || dt > 0.021) this.late++;
      if (++this.frames === 120) {
        if (this.slow >= 60 || this.late >= 6) {
          const clouds = this.sky.clouds;
          clouds.divisor++;
          this.fineWakes = false;
          clouds.material.defines.STEPS = 12;
          clouds.material.needsUpdate = true;
          this.renderer.setPixelRatio(this.renderer.getPixelRatio() * 0.8);
          this.renderer.shadowMap.enabled = this.sun.castShadow = false;
        }
        this.frames = this.slow = this.late = 0;
      }
    }
  }
  private shine({ cloud, rain, haze, moon }: ReturnType<typeof conditions>) {
    const { sun, fill, light, camera, day } = this;
    const [y, m, d] = day.catalog.from.split("-").map(Number);
    light.stand(
      new Date(Date.UTC(y, m - 1, d + Math.floor(day.hud.minutes / 1440))),
      ((day.hud.minutes - this.forecast.noon) / 720) * Math.PI,
    );
    const { x, z } = camera.target;
    const reach = clamp(camera.distance * 0.75, 12, 70);
    sun.color.copy(light.sun);
    // However dark the night, the ships have to be seen.
    const dim = (0.61 * cloud + 0.18 * rain) * (1 - 0.7 * light.night);
    sun.intensity = light.power * lerp(1, 0.5 + moon * 0.3, light.night) * (1 - dim);
    sun.target.position.set(x, 0, z);
    const low = (1 - THREE.MathUtils.smoothstep(light.from.y, 0.23, 0.38)) * (1 - light.night);
    sun.position.set(x + light.from.x * 200, light.from.y * (200 - 92 * low), z + light.from.z * 200);
    light.from.subVectors(sun.position, sun.target.position).normalize();
    sun.intensity *= 1 + low * 0.65;
    const box = sun.shadow.camera;
    if (Math.abs(box.right - reach) > reach * 0.1) {
      [box.left, box.right, box.top, box.bottom] = [-reach, reach, reach, -reach];
      box.updateProjectionMatrix();
    }
    fill.color.copy(light.fill);
    fill.intensity = light.low * lerp(1.7 + cloud * 0.35, 3.7, light.night);
    this.haze.set(SEA_LOOK.haze).lerp(this.tone.set(light.fill), 0.35);
    if (light.night) this.haze.lerp(this.tone.set(SEA_LOOK.night), light.night * 0.85);
    this.haze.lerp(light.fill, cloud * 0.5);
    this.scene.background = this.haze;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.haze);
    fog.near = camera.distance * (1.4 - haze * 0.95);
    fog.far = camera.distance * (5 - haze * 3) + 35;
  }
  private tone = new THREE.Color();

  /** Where a ship is drawn now. */
  spot(s: Ship): [x: number, z: number] {
    const [x, y] = this.day.shipAt(s);
    return [x * KM, y * KM];
  }
  /** How large a ship model is drawn. */
  private size(s: Ship) {
    const { classes, ships, hull } = this.day.catalog;
    const c = classes[ships[s.id].class];
    const small = c.screen ? 1.12 : 1;
    return ((c.length * KM * hull) / (LONG[c.model] ?? 2.6)) * this.swell * small;
  }
  /** The ship under a point of the screen, or -1. */
  under(x: number, y: number) {
    let [best, near] = [-1, 24];
    for (const s of this.day.ships) {
      if (s.fate === "sunk" || s.fate === "left") continue;
      const [sx, sz] = this.spot(s);
      const [px, py, on] = this.camera.screen(sx, 0, sz);
      const far = Math.hypot(px - x, py - y);
      if (on && far < near) [best, near] = [s.id, far];
    }
    return best;
  }
  private sail(flow: number, dt: number) {
    const { day, at, crowd, fx } = this;
    const { classes, ships } = day.catalog;
    const { distance, target } = this.camera;
    at.rotation.order = "YXZ";
    for (const s of day.ships) {
      const [x, z] = this.spot(s);
      const turn = Math.atan2(-s.wy, s.wx);
      let t = this.ships.get(s.id);
      if (!t) this.ships.set(s.id, (t = { x, z, turn, lean: 0, list: 0, past: [], down: 0 }));
      if (s.fate === "sunk") {
        t.down += flow;
        const r = this.size(s) * Math.min(t.down * 0.38, 3);
        if (r > 0)
          for (const side of [-1, 1]) {
            const slick: Dot[] = [];
            for (let i = 0; i <= 12; i++) {
              const d = side * r * (i / 12) * (2.6 + side * 0.85);
              slick.push([x + d, 0, z + d * 0.31 + r * 0.13 * Math.sin(d * 6)]);
            }
            this.wakes.add(slick, r * 1.3, 0.95, "#141523");
          }
        if (t.down > 9) continue;
      }
      [t.x, t.z] = [x, z];
      t.turn += wrap(turn - t.turn) * Math.min(dt * 5, 1);
      // Ships lean out of a turn, and a ship that takes in water leans for good.
      t.lean += (-s.rate * 0.1 - t.lean) * Math.min(dt * 2, 1);
      t.list += (clamp(s.flood, 0, 1) * 0.3 - t.list) * Math.min(flow * 0.5, 1);
      this.wake(t, s);
      if (Math.hypot(x - target.x, z - target.z) > distance * 2 + 40) continue;
      const hull = classes[ships[s.id].class];
      const model = hull.model;
      const size = this.size(s);
      const gone = s.fate === "sunk" ? clamp(t.down / 9, 0, 1) : 0;
      const [cos, sin] = [Math.cos(t.turn), -Math.sin(t.turn)];
      const half = size * (LONG[model] ?? 2.6) * 0.5;
      const response = clamp(0.092 / hull.length, 0.25, 1);
      const h = (along: number, side = 0) =>
        this.water.height(x + cos * along - sin * side, z + sin * along + cos * side);
      this.sky?.clouds.protect(
        this.camera.screen(x - cos * half, 0, z - sin * half),
        this.camera.screen(x + cos * half, 0, z + sin * half),
        (half * 0.55) / this.pixel,
      );
      const bow = h(half),
        stern = h(-half),
        bob = (h(0) * 2 + bow + stern) * 0.25;
      at.position.set(x, bob - (s.flood * 0.05 + gone * gone * 1.5) * size, z);
      at.rotation.set(
        t.lean + t.list + gone * 0.94 + response * (h(0, -0.08) - h(0, 0.08)) * 6,
        t.turn,
        (response * (bow - stern)) / (2 * half) + gone * 0.6,
      );
      at.scale.setScalar(size);
      if (distance < 45 && !gone && s.knots > 2) {
        const speed = clamp(s.knots / 26, 0, 1);
        const spray = speed ** 2 * this.water.ahead(cos, sin) * clamp(0.5 + (bow - bob) * 55, 0, 1);
        if (flow && !calm.matches) t.wet = Math.max(t.wet ?? 0, spray * 0.5);
        for (const side of [-1, 1]) {
          const arm: Dot[] = [];
          for (let i = 0; i < 16; i += this.fineWakes ? 1 : 3) {
            const d = half * (1 - i * 0.32),
              off = side * half * (0.022 + i * 0.103);
            arm.push([x + cos * d - sin * off, 1 + i * 0.056, z + sin * d + cos * off]);
          }
          this.wakes.add(arm, half * 0.104, speed * 0.73, SEA_LOOK.foam);
          const drops = calm.matches ? 0 : Math.floor(flow * spray * 128 + Math.random());
          for (let i = 0; i < drops; i++) {
            const [a, , b] = arm[0];
            fx.add("spray", a, bow + 0.01, b, half * 1.75, [-cos * half * 1.7, -sin * half * 1.7]);
          }
        }
      }
      at.updateMatrix();
      t.wet = Math.max(0, (t.wet ?? 0) - flow * 0.21);
      crowd.put(model, at.matrix, "#ffffff", t.wet);
      if (s.fire > 0.05)
        this.water.fire(
          x,
          z,
          s.fire * (0.12 + 0.88 * this.light.night) * (0.88 + 0.12 * Math.sin(this.clock * 9 + s.id)),
          size * (1.65 + this.light.night * 1.6),
        );
      if (!flow) continue;
      const near = distance < 90;
      // A little smoke from every funnel, and far more from a ship on fire.
      if (near && s.knots > 5 && Math.random() < flow * 0.9)
        fx.add("smoke", x - cos * 0.1 * size, 0.55 * size, z - sin * 0.1 * size, size * 0.55);
      if (s.fire > 0.05 && Math.random() < flow * (5 + s.fire * 16)) {
        const off = (Math.random() - 0.55) * 1.5;
        const spot: Dot = [x + cos * off * size, 0.3 * size, z + sin * off * size];
        fx.add(Math.random() < 0.45 ? "fire" : "soot", ...spot, size * (0.9 + s.fire));
      }
      if (gone && Math.random() < flow * 8)
        fx.add("steam", x + (Math.random() - 0.5) * size, 0.05, z + (Math.random() - 0.5) * size, size * 1.4);
    }
    for (const r of day.raiders) {
      if (r.craft !== "boat" && r.craft !== "submarine") continue;
      const boat = r.craft === "boat";
      const [x, y] = day.now(r, boat ? 0.0165 : 0.002);
      const key = -1 - r.id;
      const turn = Math.atan2(-r.wy, r.wx);
      let t = this.ships.get(key);
      if (!t) this.ships.set(key, (t = { x: x * KM, z: y * KM, turn, lean: 0, list: 0, past: [], down: 0 }));
      [t.x, t.z] = [x * KM, y * KM];
      t.turn += wrap(turn - t.turn) * Math.min(dt * 6, 1);
      const size = (boat ? 0.3 : 0.24) * this.swell;
      at.position.set(t.x, this.water.height(t.x, t.z) + (boat ? 0.02 : -0.04), t.z);
      at.rotation.set(0, t.turn, boat ? 0.06 : 0);
      at.scale.setScalar(size);
      at.updateMatrix();
      crowd.put(boat ? "torpedoBoat" : "submarine", at.matrix, "#ffffff");
      if (boat) this.trail(t, 0.16 * this.swell, 0.75);
    }
  }
  /** Foam where a ship has been. It keeps to the water, so it curves with her. */
  private wake(t: Trace, s: Ship) {
    if (s.fate === "sunk") return;
    const beam =
      this.day.catalog.classes[this.day.catalog.ships[s.id].class].beam * KM * this.day.catalog.hull;
    this.trail(t, beam * 0.5 * this.swell, clamp(s.knots / 26, 0, 0.8), s.knots > 18 ? WAKE : WAKE / 2);
  }
  private trail(t: Trace, width: number, alpha: number, most = WAKE) {
    const { past } = t;
    const [last] = past;
    const { distance, target } = this.camera;
    const step = STEP * this.swell ** 0.4;
    const far = last ? Math.hypot(last[0] - t.x, last[2] - t.z) : 99;
    if (far > 12 && last) past.length = 0;
    if (!past.length && alpha > 0.05) {
      for (let i = 1; i < Math.min(most, 10); i++)
        past.push([t.x - Math.cos(t.turn) * step * i, 0, t.z + Math.sin(t.turn) * step * i]);
    }
    if (far > step) {
      past.unshift([t.x, 0.03, t.z]);
      if (past.length > most) past.length = most;
    }
    if (alpha < 0.05 || past.length < 3 || Math.hypot(t.x - target.x, t.z - target.z) > distance * 1.6 + 20)
      return;
    const path: Dot[] = far > step || far < 0.001 ? past : [[t.x, 0, t.z], ...past];
    const way = this.fineWakes
      ? distance < 23
        ? smooth(path)
        : path
      : path.filter((_, i) => i % 2 === 0 || i === path.length - 1);
    // The shader supplies height, leaving y free for the age of the foam.
    const wash: Dot[] = way.map(([x, , z], i) => [x, 1 + i / (way.length - 1), z]);
    this.wakes.add(wash, width * 4.6, alpha * 1.25, SEA_LOOK.foam);
  }

  /** Where the middle of a squadron is drawn. */
  above(f: { x: number; y: number; high: number; wx: number; wy: number }, speed: number): Dot {
    const [x, y] = this.day.now(f, speed);
    return [x * KM, f.high * LIFT, y * KM];
  }
  /** Where the leader of a squadron was so many seconds of the war ago. */
  private behind({ past }: Track, ago: number): Dot {
    const when = past[0][0] - ago;
    for (let i = 1; i < past.length; i++) {
      const [a, b] = [past[i - 1], past[i]];
      if (b[0] > when) continue;
      const k = clamp((a[0] - when) / Math.max(a[0] - b[0], 1e-3), 0, 1);
      return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
    }
    const [, x, y, z] = past[past.length - 1];
    return [x, y, z];
  }
  private wing(flow: number, dt: number) {
    const { day } = this;
    const { aircraft } = day.catalog;
    const time = day.hud.tick + day.since;
    for (const f of day.flights) {
      if (f.stand !== "air") continue;
      const [x, y, z] = this.above(f, f.speed / 1000);
      const way = Math.atan2(-f.wy, f.wx);
      const model = aircraft[f.craft].model;
      const fighter = aircraft[f.craft].arm === "guns";
      const span = this.wings * (breadth[model] ?? 1);
      let t = this.tracks.get(f.id);
      if (!t) this.tracks.set(f.id, (t = { past: [], line: 0, seen: 0 }));
      t.seen = this.clock;
      if (!t.past.length || time > t.past[0][0] + 0.2) t.past.unshift([time, x, y, z]);
      while (t.past[t.past.length - 1][0] < time - KEPT) t.past.pop();
      // Fighters go into line astern to attack. Each flies through the same turns as its leader, a little later.
      const astern = fighter && (f.fights || f.dives || f.out > 0);
      t.line += ((astern ? 1 : 0) - t.line) * Math.min(dt * 1.6, 1);
      const pace = Math.max((f.speed / 1000) * KM, 0.05);
      const loose = clamp(f.shaken, 0, 1.2) * span * 0.75;
      const [cos, sin] = [Math.cos(way), -Math.sin(way)];
      for (let i = 0; i < f.count; i++) {
        const rank = Math.ceil(i / 2);
        const [back, side] = [rank * 0.85, (i % 2 ? 1 : -1) * rank * 1.1];
        // A formation under attack loses its order.
        const [sway, heave] = [Math.sin(this.clock * 0.9 + i * 2.4), Math.cos(this.clock * 0.7 + i * 1.7)];
        let spot: Dot = [
          x - (cos * back + sin * side) * span + sway * loose,
          y - rank * 0.03 * span + heave * loose * 0.3,
          z - (sin * back - cos * side) * span + heave * loose,
        ];
        if (t.line > 0.01) {
          const [lx, ly, lz] = this.behind(t, (i * span * 1.25) / pace);
          const weave = (i % 2 ? 0.45 : -0.2) * span;
          spot = [
            lerp(spot[0], lx - sin * weave, t.line),
            lerp(spot[1], ly, t.line),
            lerp(spot[2], lz + cos * weave, t.line),
          ];
        }
        const b = this.bird(
          `${f.id}.${i}`,
          spot,
          way,
          model,
          t.line > 0.4 ? null : way,
          dt,
          astern ? 2.2 : 1,
        );
        if (!flow) continue;
        if (f.fires) this.tracer(b, true, flow);
        else if (f.fights && !fighter) this.tracer(b, false, flow);
      }
      this.stalk(x, y, z, f.side);
    }
    const single = day.raiders
      .filter((r) => r.craft === "bomber" || r.craft === "torpedo")
      .map((r) => ({ r, id: r.id, spot: this.above(r, r.craft === "bomber" ? 0.085 : 0.083) }));
    const moved = this.apart.update(
      single.map(({ id, spot }) => ({ id, x: spot[0], z: spot[2] })),
      // Bombers are about twice as wide as the fighters.
      this.wings * 2.2,
      dt,
    );
    for (const { r, spot } of single) {
      const [px, pz] = moved.get(r.id) ?? [0, 0];
      const [x, y, z] = [spot[0] + px, spot[1], spot[2] + pz];
      const way = Math.atan2(-r.wy, r.wx);
      const key = `r${r.id}`;
      const fresh = !this.birds.has(key);
      const b = this.bird(key, [x, Math.max(y, 0.12), z], way, aircraft[r.kind].model, way, dt);
      // Whoever turns back before the attack has been hit, or has had enough.
      if (fresh && r.away) b.burns = r.id % 2 === 0;
      if (flow && !r.away) this.flak(x, Math.max(y, 0.12), z, r.side, flow);
    }
    for (const [key, b] of this.birds) if (b.seen !== this.clock) this.birds.delete(key);
    for (const [key, t] of this.tracks) if (t.seen !== this.clock) this.tracks.delete(key);
  }
  /** One aircraft. It banks into its turns, and thin ribbons follow its wingtips when it turns or dives hard. */
  private bird(
    key: string,
    spot: Dot,
    first: number,
    model: string,
    want: number | null,
    dt: number,
    lively = 1,
  ) {
    const [x, y, z] = spot;
    let b = this.birds.get(key);
    if (!b)
      this.birds.set(
        key,
        (b = { x, y, z, way: first, bank: 0, left: [], right: [], seen: 0, burns: false, soot: [] }),
      );
    const [dx, dy, dz] = [x - b.x, y - b.y, z - b.z];
    const moved = Math.hypot(dx, dz);
    const to = want ?? (moved > 1e-4 ? Math.atan2(-dz, dx) : b.way);
    const turn = wrap(to - b.way);
    b.way += turn * Math.min(dt * 9, 1);
    b.bank += (clamp(-turn * 3.2 * lively, -1.25, 1.25) - b.bank) * Math.min(dt * 5, 1);
    [b.x, b.y, b.z] = [x, y, z];
    b.seen = this.clock;
    const { at } = this;
    const span = this.wings;
    const nose = clamp(moved > 1e-4 ? (dy / (moved + 0.02)) * 1.3 : 0, -0.8, 0.6);
    at.position.set(x, y, z);
    at.rotation.order = "YZX";
    at.rotation.set(b.bank, b.way, nose);
    at.scale.setScalar(span / SPAN);
    at.updateMatrix();
    const point = this.camera.screen(x, y, z);
    this.sky?.clouds.protect(point, point, span / this.pixel);
    this.planes.put(model, at.matrix, "#ffffff");
    this.shade(x, y, z, b.way);
    const [cos, sin] = [Math.cos(b.way), -Math.sin(b.way)];
    const half = span * 0.46 * Math.cos(b.bank);
    const dip = span * 0.46 * Math.sin(b.bank);
    if (moved > 1e-4) {
      const [last] = b.left;
      const tip: Dot = [x + sin * half, y + dip, z - cos * half];
      if (!last || Math.hypot(tip[0] - last[0], tip[2] - last[2]) > span * 0.12) {
        b.left.unshift(tip);
        b.right.unshift([x - sin * half, y - dip, z + cos * half]);
        if (b.left.length > 26) b.left.length = b.right.length = 26;
        if (b.burns) {
          b.soot.unshift([x, y, z]);
          if (b.soot.length > 60) b.soot.length = 60;
        }
      }
    }
    const hard = Math.max(Math.abs(b.bank) - 0.2, -nose - 0.25);
    if (lively > 1 && hard > 0 && b.left.length > 3)
      for (const tips of [b.left, b.right])
        this.air.add(smooth(smooth(tips)), span * 0.022, Math.min(0.25 + hard, 0.75), "#fffcf5");
    if (b.soot.length > 2) this.air.add(smooth(b.soot), span * 0.13, 0.75, SEA_LOOK.burnt);
    return b;
  }
  /** The shadow of an aircraft on the water: it moves away from under it and fades as it climbs. */
  private shade(x: number, y: number, z: number, way: number) {
    const alpha = 0.34 * (1 - y / 2.6) * (1 - this.light.night);
    if (alpha < 0.03) return;
    const { from } = this.light;
    const off = y / Math.max(from.y, 0.25);
    const [sx, sz] = [x - from.x * off, z - from.z * off];
    const w = this.wings * (1 + y * 0.25);
    const [cos, sin] = [Math.cos(way) * w, -Math.sin(way) * w];
    const { strokes } = this;
    strokes.line(
      [
        [sx - sin * 0.42, sz + cos * 0.42],
        [sx + sin * 0.42, sz - cos * 0.42],
      ],
      w * 0.18,
      SEA_LOOK.shadow,
      alpha,
    );
    strokes.line(
      [
        [sx - cos * 0.34, sz - sin * 0.34],
        [sx + cos * 0.3, sz + sin * 0.3],
      ],
      w * 0.12,
      SEA_LOOK.shadow,
      alpha,
    );
  }
  /** A thin line down to the water says how high they are and where. */
  private stalk(x: number, y: number, z: number, side: number) {
    if (y < 0.7) return;
    const w = this.pixel;
    this.strokes.ring(x, z, w * 3, w * 1.4, SIDE_LINES[side], 0.55);
    this.air.add(
      [
        [x - w * 0.5, y, z],
        [x - w * 0.5, 0.05, z + 0.001],
      ],
      w * 0.7,
      0.4,
      "#fff8e4",
    );
  }
  private tracer(b: Bird, fighter: boolean, flow: number) {
    if (Math.random() > flow * (fighter ? 9 : 1.6)) return;
    const long = this.wings * (2.6 + Math.random() * 2.2);
    const way = fighter ? b.way + (Math.random() - 0.5) * 0.07 : b.way + Math.PI + (Math.random() - 0.5);
    const [dx, dz] = [Math.cos(way) * long, -Math.sin(way) * long];
    const drop = fighter ? -0.12 * long : 0.1 * long;
    this.air.add(
      [
        [b.x + dx, b.y + drop, b.z + dz],
        [b.x + dx * 0.25, b.y + drop * 0.25, b.z + dz * 0.25],
      ],
      this.wings * 0.03,
      1,
      SEA_LOOK.tracer,
    );
    this.fx.add("flash", b.x + dx * 0.08, b.y, b.z + dz * 0.08, this.wings * 0.6);
    if (Math.random() < 0.3) this.heard("strafe", b.x, b.z);
  }
  /** Ships in reach fire at an aircraft, and black puffs stand round it. */
  private flak(x: number, y: number, z: number, side: number, flow: number) {
    if (Math.random() > flow * 5) return;
    const near = this.day.ships.filter(
      (s) => s.side !== side && s.fate !== "sunk" && Math.hypot(s.x * KM - x, s.y * KM - z) < 5.5,
    );
    if (!near.length) return;
    const w = this.wings;
    const off = () => (Math.random() - 0.5) * w * 3.4;
    const at: Dot = [x + off(), y + Math.abs(off()) * 0.5 + 0.1, z + off()];
    this.fx.add("flash", ...at, w * 0.8);
    this.fx.add("soot", ...at, w * 0.7);
    const s = near[(Math.random() * near.length) | 0];
    const size = this.size(s);
    this.fx.add("flash", s.x * KM + off() * 0.2, 0.3 * size, s.y * KM + off() * 0.2, size * 0.7);
    this.shot += 1;
    if (this.shot % 14 === 0) this.heard(this.shot % 42 ? "flak" : "salvo", x, z);
  }
  private fall(flow: number) {
    const { at } = this;
    for (const f of this.fallers) {
      f.t += flow;
      f.drop += flow * 1.2;
      f.y -= f.drop * flow * (0.6 + this.wings);
      f.x += Math.cos(f.way) * f.speed * flow;
      f.z -= Math.sin(f.way) * f.speed * flow;
      f.way += flow * 0.7;
      at.position.set(f.x, f.y, f.z);
      at.rotation.order = "YZX";
      at.rotation.set(f.t * 2.4, f.way, -0.5 - f.t * 0.2);
      at.scale.setScalar(this.wings / SPAN);
      at.updateMatrix();
      this.planes.put(f.model, at.matrix, "#ffffff", -0.7);
      if (flow) f.soot.unshift([f.x, f.y, f.z]);
      if (f.soot.length > 90) f.soot.length = 90;
      this.air.add(f.soot, this.wings * 0.17, 0.85, SEA_LOOK.burnt);
      if (flow && Math.random() < flow * 10) this.fx.add("fire", f.x, f.y, f.z, this.wings * 0.8);
      if (f.y < 0.1) this.splash(f.x, f.z, this.wings * 1.4);
    }
    this.fallers = this.fallers.filter((f) => f.y >= 0.1);
  }
  /** The light of a star shell that comes down slowly, and smoke that a destroyer has laid on the water. */
  private dusk(flow: number) {
    const { day, fx, flare } = this;
    const { star, walls } = day.hud;
    if (star) {
      // It hangs from a parachute, and dies away at the end.
      const left = clamp(star.left / 150, 0, 1);
      const [x, y, z] = [star.x * KM + (1 - left) * 0.8, 0.6 + left * 2.2, star.y * KM - (1 - left) * 0.4];
      const power = Math.min(left * 6, 1) * (0.92 + Math.sin(this.clock * 23) * 0.08);
      flare.position.set(x, y + 0.6, z);
      flare.intensity = power * 9;
      this.water.light(x, z, power);
      if (flow && Math.random() < flow * 40) fx.add("glow", x, y, z, this.pixel * 26);
      if (flow && Math.random() < flow * 9) fx.add("steam", x, y + 0.15, z, this.pixel * 34);
    } else {
      flare.intensity = 0;
      this.water.light(0, 0, 0);
    }
    if (!flow) return;
    for (const w of walls) {
      const key = `${w.from[0]} ${w.from[1]}`;
      let since = this.walls.get(key);
      if (since === undefined) this.walls.set(key, (since = this.clock));
      // It grows from one end, as the ship that lays it goes along.
      const long = clamp((this.clock - since) / 3.5, 0.04, 1);
      const thin = clamp(w.left / 90, 0.2, 1);
      for (let i = 0; i < 90 * flow * long * thin; i++) {
        const k = Math.random() * long;
        const [x, z] = [lerp(w.from[0], w.to[0], k) * KM, lerp(w.from[1], w.to[1], k) * KM];
        const off = () => (Math.random() - 0.5) * 0.9;
        fx.add("coal", x + off(), 0.12, z + off(), 5.5);
      }
    }
  }
  private splash(x: number, z: number, big: number) {
    for (let i = 0; i < 28; i++)
      this.fx.add(
        "splash",
        x + (Math.random() - 0.5) * big * 0.13,
        0.05,
        z + (Math.random() - 0.5) * big * 0.13,
        big * (1 + Math.random()),
      );
  }

  /** What happened, for the eye. */
  show(e: SeaEvent) {
    const { fx, day } = this;
    const [x, z] = [e.x * KM, e.y * KM];
    const ship = day.ships[e.a];
    if (e.what === "downed") {
      const f = day.flights.find((o) => o.id === e.a);
      const row = f ? f.craft : day.raiders.find((r) => r.id === e.b)?.kind;
      const high = f ? f.high : (day.raiders.find((r) => r.id === e.b)?.high ?? 0.2);
      const model = day.catalog.aircraft[row ?? 0].model;
      const y = Math.max(high * LIFT, 0.6);
      this.fallers.push({
        model,
        x,
        y,
        z,
        way: Math.random() * 6,
        speed: this.wings * 2,
        drop: 0,
        t: 0,
        soot: [],
      });
      fx.add("glow", x, y, z, this.wings * 1.4);
      this.heard("downed", x, z);
      return;
    }
    if (e.what === "dropped") {
      // Bombs or torpedoes let go into the sea.
      for (let i = 0; i < 3; i++)
        this.splash(x + (i - 1) * this.wings * 0.6, z + (i % 2) * this.wings * 0.4, this.wings * 0.9);
      this.heard("dropped", x, z);
      return;
    }
    if (e.what === "star" || e.what === "smoke") return this.heard(e.what, x, z);
    if (!ship) return;
    const size = this.size(ship);
    if (e.what === "miss") {
      const trace = this.ships.get(ship.id);
      if (trace) trace.wet = 1;
      const a = Math.random() * 6.28;
      const far = size * (0.7 + Math.random() * 0.9);
      this.splash(x + Math.cos(a) * far, z + Math.sin(a) * far, size * 1.5);
      this.heard("miss", x, z, 0.6);
    } else if (e.what === "bombed") {
      for (let i = 0; i < 5; i++) fx.add(i % 2 ? "fire" : "flash", x, 0.3 * size, z, size * 2);
      fx.add("glow", x, 0.4 * size, z, size * 1.6);
      for (let i = 0; i < 8; i++) fx.add("soot", x, 0.3 * size, z, size * 1.6);
      this.heard("bombed", x, z);
      if (!calm.matches) this.camera.shake(0.25);
    } else if (e.what === "torpedoed") {
      this.splash(x, z, size * 2.6);
      this.splash(x, z, size * 1.8);
      fx.add("glow", x, 0.2 * size, z, size * 1.6);
      for (let i = 0; i < 6; i++) fx.add("smoke", x, 0.2 * size, z, size * 1.8);
      this.heard("torpedoed", x, z);
      if (!calm.matches) this.camera.shake(0.4);
    }
  }

  /** Lines on the water that the game itself draws: torpedoes, the course, the screen, and where squadrons go. */
  private lines() {
    const { day, strokes } = this;
    const w = this.pixel;
    for (const f of day.fish) {
      const [x, y] = day.now(f, 0.0206);
      const [hx, hz] = [x * KM, y * KM];
      const [fx, fz] = [f.fx * KM, f.fy * KM];
      const long = Math.min(Math.hypot(hx - fx, hz - fz), 6);
      const back = (by: number): Spot => [hx - f.wx * by, hz - f.wy * by];
      this.sky?.clouds.protect(
        this.camera.screen(hx, 0, hz),
        this.camera.screen(hx - f.wx * long, 0, hz - f.wy * long),
        12,
      );
      // A hairline of bubbles that anybody can count, older ones fainter, and a bright head.
      strokes.line([back(long), back(long * 0.5)], w * 1.2, SEA_LOOK.foam, 0.3);
      strokes.line([back(long * 0.5), back(long * 0.12)], w * 1.4, SEA_LOOK.foam, 0.6);
      strokes.line([back(long * 0.12), [hx, hz]], w * 2.4, "#ffffff", 1);
      if (f.side !== 0) {
        // Where it is going to be, because that is what the turn is about.
        const ahead = Math.min(f.left * KM, 4.4);
        strokes.line([back(0), back(-ahead)], w * 1.1, SEA_LOOK.danger, 0.45);
        strokes.arrow(back(1), back(-w * 6), w * 9, SEA_LOOK.danger, 1);
      }
    }
    for (const g of day.groups) if (!g.joined && !g.through && g.side === 0) this.course(g);
    for (const f of day.flights) if (f.side === 0 && f.stand === "air" && f.held) this.bound(f);
  }
  /** Ahead of a group: a curve from where it heads now to the points of its course. */
  private course(g: Group) {
    const { strokes } = this;
    const w = this.pixel;
    const [x, z] = [g.x * KM, g.y * KM];
    const way: Spot[] = [
      [x, z],
      [x + g.wx * 1.6, z + g.wy * 1.6],
    ];
    for (const [px, py] of g.course.slice(0, 60)) way.push([px * KM, py * KM]);
    const soft = curve(way);
    strokes.line(soft, w * 2, SEA_LOOK.course, g.turn ? 0.18 : 0.42);
    strokes.chevrons(
      soft.slice(0, 160),
      w * 7,
      w * 70,
      this.clock * w * 16,
      SEA_LOOK.course,
      g.turn ? 0.2 : 0.75,
    );
    if (g.turn) {
      // Never longer than 170 pixels, so that its head stays in sight from near by.
      const long = Math.min(9, w * 170);
      const to: Spot = [x + g.tx * long, z + g.ty * long];
      strokes.sweep(
        [[x, z], [x + g.tx * long * 0.45, z + g.ty * long * 0.45], to],
        w * 15,
        SEA_LOOK.turn,
        0.75,
      );
    }
  }
  private bound(f: Flight) {
    const { day, strokes } = this;
    const w = this.pixel;
    let to: [number, number] | null = null;
    if (f.task === "place") to = [f.a, f.b];
    if (f.task === "raid") {
      const c = day.contacts.find((o) => o.sort === "raid" && o.of === f.a);
      if (c) to = [c.x, c.y];
    }
    if (!to) return;
    const [x, y] = day.now(f, f.speed / 1000);
    // Once they are there the line says nothing any more.
    if (Math.hypot(to[0] - x, to[1] - y) < 9 && f.task === "raid") return;
    const end: Spot = [to[0] * KM, to[1] * KM];
    strokes.line([[x * KM, y * KM], end], w * 1.3, SIDE_LINES[0], 0.35);
    if (f.task === "place") strokes.ring(end[0], end[1], w * 8, w * 2, SIDE_LINES[0], 0.7);
  }
}

/** The same way with twice as many points and no corners. */
function smooth(way: Dot[]): Dot[] {
  const all: Dot[] = [way[0]];
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    all.push([a[0] * 0.75 + b[0] * 0.25, a[1], a[2] * 0.75 + b[2] * 0.25]);
    all.push([a[0] * 0.25 + b[0] * 0.75, a[1], a[2] * 0.25 + b[2] * 0.75]);
  }
  return all;
}
/** A smooth line through these points, by Catmull and Rom. */
export function curve(way: Spot[], pieces = 5): Spot[] {
  if (way.length < 3) return way;
  const all: Spot[] = [];
  for (let i = 0; i < way.length - 1; i++) {
    const [a, b, c, d] = [way[Math.max(i - 1, 0)], way[i], way[i + 1], way[Math.min(i + 2, way.length - 1)]];
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces;
      const f = (p: number, q: number, r: number, s: number) =>
        0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3);
      all.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]);
    }
  }
  all.push(way[way.length - 1]);
  return all;
}
