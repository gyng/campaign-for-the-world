// The scene: puts the map, the armies and the light together, and draws them.
import { quirksOf } from "../data/quirks.ts";
import type { Layer } from "../data/layers.ts";
import { Paint } from "../sim/paint.ts";
import * as THREE from "three";
import { FROST, SKY, frosty, isDesert } from "../data/look.ts";
import { DAYS, periodDays } from "../data/words.ts";
import { Grid } from "../sim/hex.ts";
import type { Desk } from "../ui/desk.ts";
import { Aftermath } from "./aftermath.ts";
import { Army } from "./army.ts";
import { Camera } from "./camera.ts";
import { Counters } from "./counters.ts";
import { Fx } from "./fx.ts";
import { Ground } from "./ground.ts";
import type { Reel } from "../ui/reel.ts";
import { Labels } from "./labels.ts";
import { Replay } from "./replay.ts";
import { Overlay } from "./overlay.ts";
import { type Job, type Shot, VIEWS, expose, stand } from "./photo.ts";
import { Pip } from "./pip.ts";
import { Mulberries } from "./mulberry.ts";
import { Farms } from "./wheat.ts";
import { Fence } from "./fence.ts";
import { Vents } from "./vents.ts";
import { Wells } from "./wells.ts";
import { Places } from "./places.ts";
import { Plants } from "./plants.ts";
import { Roads } from "./roads.ts";
import { Trains } from "./trains.ts";
import { Glyphs } from "./print/glyphs.ts";
import { HAND, Names } from "./print/names.ts";
import { Sheet, wording } from "./print/sheet.ts";
import { Table } from "./table.ts";
import { Clouds, puffs } from "./clouds.ts";
import type { GameEvent } from "../sim/session.ts";
import { Convoys } from "./convoys.ts";
import { Flights } from "./flights.ts";
import { Helis } from "./helis.ts";
import { Daylight } from "./daylight.ts";
import { Flags } from "./flags.ts";
import { Front } from "./front.ts";
import { blow } from "./land/stand.ts";
import { graphicsOf, meet } from "./quality.ts";
import { type Air, Weather } from "./weather.ts";

/** Days in a stage. */
const [HOT, STORM, RAIN] = [1, 2, 3];

/** Seconds between looks at who holds what. */
const REPAINT = 0.5;
/** Woods are seen as models only this much nearer when the map is printed over them. */
const THIN = 1.8;

const EXPOSURE = 1.02;
/** Texels across the shadow map, and how many of them the edge of a shadow is soft for. */
const [SHADOWS, SOFT] = [2048, 2.2];
// Three.js breaks up soft edges with noise that stands still on the screen, so it crawls over the ground when anything
// moves. The edges are soft enough without it.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll(
  "interleavedGradientNoise( gl_FragCoord.xy ) * PI2",
  "0.7",
);

/** Haze on a clear day, for each hex of distance. */
const CLEAR = 0.03;
/** The room behind the table, and the haze at the horizon of a photograph. */
const [ROOM, HAZE, HEAVEN] = [new THREE.Color("#1a120b"), new THREE.Color("#e6dcc6"), new THREE.Color()];

export class World {
  private paint: Paint;
  private painted: Layer | null = null;
  private stale = 0;
  readonly camera: Camera;
  readonly grid: Grid;
  readonly ground: Ground;
  readonly army: Army;
  readonly counters: Counters;
  readonly pip = new Pip();
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private sun = new THREE.DirectionalLight();
  private fill = new THREE.HemisphereLight("#bcd3dc", "#8c6f45", 1.3);
  private fx = new Fx();
  private weather: Weather;
  private clouds: Clouds;
  private front: Front;
  private flags: Flags;
  /** Clouds and storms, which the small views leave out. */
  private high = new THREE.Group();
  readonly day: Daylight;
  private share = 0;
  private flash = 0;
  private next = 4;
  private calm = matchMedia("(prefers-reduced-motion: reduce)");
  private places: Places;
  private mulberries: Mulberries;
  private wells: Wells;
  private vents: Vents;
  private farms: Farms;
  readonly convoys: Convoys;
  readonly flights: Flights;
  private helis: Helis;
  private aftermath: Aftermath;
  private plants: Plants;
  private overlay: Overlay;
  private labels: Labels;
  private replay: Replay;
  readonly table: Table;
  private names: Names | null = null;
  private sheet: Sheet | null = null;
  private desk: Desk;
  private time = 0;
  /** How hard the wind shakes the trees. */
  private gale = 1;
  private air: Air = { sand: 0.06, rain: 0, heat: 0, snow: false };
  private look = { sun: new THREE.Color(), haze: new THREE.Color(), fill: new THREE.Color() };

  private even = false;
  /** Whether anything has been drawn yet. */
  private drawn = false;
  /** `?plain` in the address, for tests: everything moves as always, but nothing is drawn, so those shaders are not made. */
  private plain = new URLSearchParams(location.search).has("plain");

  constructor(canvas: HTMLCanvasElement, tags: HTMLElement, desk: Desk) {
    this.desk = desk;
    const { session } = desk;
    this.day = new Daylight(session.catalog.latitude);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    meet(this.renderer.getContext());
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.grid = new Grid(session.catalog);
    this.ground = new Ground(session.core, this.grid, this.renderer);
    this.paint = new Paint(session, this.grid);
    this.camera = new Camera(this.ground.width, this.ground.depth);
    this.weather = new Weather(this.fx, this.ground);
    const soft = puffs();
    this.clouds = new Clouds(this.ground, soft);
    this.front = new Front(this.ground, soft);
    this.high.add(this.clouds.mesh, this.front.mesh);
    const roads = (this.roads = new Roads(this.ground));
    this.army = new Army(session, this.ground, roads, this.fx);
    this.trains = new Trains(session, this.grid, this.ground, this.fx, () => this.today.getTime());
    roads.group.add(this.trains.group);
    this.places = new Places(session, this.ground);
    this.farms = new Farms(session, this.ground);
    this.mulberries = new Mulberries(session, this.ground);
    this.wells = new Wells(session, this.ground, this.places.built, this.places.marks);
    this.vents = new Vents(session, this.ground, this.fx);
    this.convoys = new Convoys(session, this.ground, this.places.bay, this.fx, this.army.combat);
    this.flights = new Flights(session, this.ground, this.fx, this.convoys);
    this.helis = new Helis(session, this.ground, this.fx);
    this.aftermath = new Aftermath(
      session,
      this.ground,
      this.fx,
      this.army,
      this.flights,
      this.convoys,
      this.helis,
    );
    this.plants = new Plants(this.ground);
    this.flags = new Flags(session, this.ground);
    this.counters = new Counters(desk, this.ground, this.fx);
    this.overlay = new Overlay(
      desk,
      this.grid,
      this.ground,
      roads,
      this.army,
      this.counters,
      this.flights,
      this.convoys,
    );
    this.labels = new Labels(tags, desk, this.camera, this.ground, this.army, this.counters, this.flights);
    this.replay = new Replay(tags, desk, this.camera, this.ground);
    this.table = new Table(
      this.ground.width,
      this.ground.depth,
      ["ridges", "monsoon"].includes(this.ground.land.look),
    );
    void this.print();
    this.scene.add(
      this.ground.mesh,
      roads.group,
      this.places.group,
      this.mulberries.group,
      this.farms.group,
      this.wells.group,
      new Fence(session, this.ground).group,
      this.convoys.group,
      this.flights.group,
      this.helis.group,
      this.plants.group,
      this.flags.group,
      this.army.crowd.group,
      this.overlay.strokes.mesh,
      this.fx.points,
      this.fx.trails.mesh,
      this.counters.group,
      this.table.group,
      this.weather.group,
      this.high,
      this.sun,
      this.sun.target,
      this.fill,
    );
    this.fx.thump = (x, z, power) => {
      const { target, distance } = this.camera;
      const near = 1 - Math.hypot(x - target.x, z - target.z) / (distance * 0.55);
      if (near <= 0) return;
      // Far above the table it is only a map.
      this.camera.shake(power * near * 0.16 * Math.min(14 / distance, 1));
      // At night a blast lights the ground around it.
      if (this.day.night > 0.3) this.fx.add("glow", x, this.ground.height(x, z) + 0.12, z, power * near);
    };
    this.scene.background = ROOM;
    // Always there, and as a rule without effect: to add it later would build every shader again.
    this.scene.fog = this.mist;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(SHADOWS, SHADOWS);
    this.sun.shadow.radius = SOFT;
    addEventListener("resize", this.resize);
    this.resize();
  }
  /** Letters the map, once the faces are there. The printed sheet is made when it is first asked for. */
  private async print() {
    const { catalog } = this.desk.session;
    const names = catalog.names.map((n) => [HAND[n.kind], n.text] as [(typeof HAND)[typeof n.kind], string]);
    const glyphs = await Glyphs.of([...names, ...wording(catalog)]);
    this.names = new Names(glyphs, this.ground, catalog.names, this.places.marks, [
      catalog.cols,
      catalog.rows * catalog.row,
    ]);
    this.sheet = new Sheet(glyphs, this.ground, this.grid, catalog);
    this.scene.add(this.names.group, this.sheet.group);
  }
  private resize = () => {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.resize(innerWidth, innerHeight);
  };

  /** How much of what is under the camera is sea, 0 to 1. */
  sea() {
    const { target, distance } = this.camera;
    const reach = Math.min(distance * 0.35, 9);
    let wet = 0;
    for (let i = 0; i < 12; i++) {
      const [x, z] = [target.x + Math.cos(i) * reach, target.z + Math.sin(i) * reach];
      if (this.ground.height(x, z) <= 0.001) wet++;
    }
    return Math.min(wet / 5, 1);
  }

  /** The sky as it is drawn. A storm by the sea is rain, not dust. */
  private get now() {
    const { hud } = this.desk.session;
    // The weather of the last day has nothing to say about the days before it.
    if (this.desk.reel) return 0;
    return quirksOf(this.desk.session).wet && hud.sky === STORM ? RAIN : hud.sky;
  }
  private light(dt: number) {
    const { theatre } = this.desk.session;
    const now = this.now;
    /** Frost: snow and a pale light, and no dust. */
    const cold = frosty(theatre.look) && now === STORM;
    // A storm or rain covers a third of the map, or all of it, so the light follows what is under the camera.
    const third = this.ground.width / 3;
    const { target, distance } = this.camera;
    const local = now === STORM || now === RAIN;
    const [from, to] = theatre.wide
      ? [-9, this.ground.width + 9]
      : [this.desk.session.hud.region * third, (this.desk.session.hud.region + 1) * third];
    const step = THREE.MathUtils.smoothstep;
    const under = step(target.x, from - 4, from + 4) * (1 - step(target.x, to - 4, to + 4));
    const near = target.x > from - distance && target.x < to + distance;
    const sky = cold ? FROST : SKY[(now ?? 0) as keyof typeof SKY];
    const share = now ? (local ? under : 1) : 0;
    const k = 1 - Math.exp(-dt * 1.5);
    this.share += (share - this.share) * k;
    const { day, sun, fill, look } = this;
    const running = !this.desk.session.paused;
    day.update(
      running ? dt * Math.min(this.desk.session.speed, 2) : 0,
      this.desk.settings.day && !this.ground.uniforms.flatmap.value && !this.desk.reel,
      this.today,
      target.x / this.ground.width,
    );
    this.ground.uniforms.dawn.value.copy(day.edges);
    // The weather colours whatever light the hour gives.
    const tint = (c: THREE.Color, by: string) =>
      c.lerp(look.haze.set(by).multiplyScalar(1 - day.night * 0.55), this.share * 0.6);
    tint(sun.color.copy(day.sun), sky.sun);
    tint(fill.color.copy(day.fill), sky.fill);
    sun.intensity =
      day.power *
      (1 + (sky.power / 3.1 - 1) * this.share) *
      (1 + this.lightning(dt, now === RAIN && near && !this.air.snow) * 1.6);
    // What the ground throws back is sunlight too, so it goes with the sun.
    fill.groundColor.set(this.ground.land.country.bounce).multiplyScalar(0.55 + 0.17 * day.power);
    fill.intensity = day.low;
    for (const { mesh } of [this.clouds, this.front]) {
      const { light, glow, low } = mesh.material.uniforms;
      light.value.copy(day.from);
      glow.value.copy(sun.color).multiplyScalar(Math.min(sun.intensity / 3.1, 1.6));
      low.value.copy(fill.color).multiplyScalar(day.low / 1.3);
    }
    const { storm, shower } = this.ground.uniforms;
    for (const [zone, kind] of [
      [storm.value, STORM],
      [shower.value, RAIN],
    ] as const) {
      zone.x += ((now === kind && !cold ? 1 : 0) - zone.x) * k;
      // It moves to another third only once the old one has cleared.
      if (now === kind && (zone.x < 0.1 || zone.z === 0)) [zone.y, zone.z] = [from, to];
      if (now === kind && zone.y !== from) zone.x = Math.max(0, zone.x - k * 2);
    }

    this.air = {
      // Only a dry country has dust in the air.
      sand: now === STORM && near && !cold ? 1 : isDesert(theatre.look) ? 0.06 : 0,
      rain: now === RAIN && near ? 0.8 : cold ? 0.9 : 0,
      // The great cold brings snow, and so does a wet day in winter.
      snow: cold || this.ground.uniforms.season.value.y > 0.5,
      heat: now === HOT ? 1 : 0,
    };
    this.shine(target.x, target.z, 5 + distance * 0.62, this.pins.main);
  }
  /** How deep in the night it is, 0 to 1. */
  get night() {
    return this.day.night;
  }
  /** The date in the war. */
  private get today() {
    const { hud, scene } = this.desk.session;
    return new Date(Date.parse(scene.from) + (hud.stage + hud.part) * DAYS * 86400000);
  }
  /** Now and then a flash behind the rain, 0 to 1. Not for those who asked for less motion. */
  private lightning(dt: number, wet: boolean) {
    this.flash = Math.max(0, this.flash - dt * 5);
    if (wet && !this.calm.matches && (this.next -= dt) < 0) {
      this.flash = 1;
      // Often a second one follows at once.
      this.next = Math.random() < 0.4 ? 0.18 : 7 + Math.random() * 14;
    }
    return this.flash;
  }
  /** Points the sun and its shadows at a part of the map. */
  private shine = (x: number, z: number, reach: number, pin = this.pins.small) => {
    const { shadow, target } = this.sun;
    const { from } = this.day;
    const cam = shadow.camera;
    // In steps, or every shadow would crawl while the camera zooms.
    const wide = 1.12 ** Math.ceil(Math.log(reach) / Math.log(1.12));
    [cam.left, cam.right, cam.top, cam.bottom, cam.near, cam.far] = [-wide, wide, wide, -wide, 1, 160];
    cam.updateProjectionMatrix();
    const step = (wide * 2) / shadow.mapSize.x;
    // No more than a texel or two of slack. With more, shadows come loose and vehicles seem to float.
    shadow.normalBias = step * 0.8;
    shadow.bias = (-step * 0.6) / (cam.far - cam.near);
    // It moves by whole texels, as the sun sees them, from a pin in the ground. So a shadow falls on the same texels
    // wherever the camera goes. The pin has to be near: the sun turns the whole grid around it.
    const { across, down } = this.grain;
    if (Math.hypot(pin.x - x, pin.z - z) > wide * 0.5) pin.set(x, 0, z);
    across.set(from.z, 0, -from.x).normalize();
    down.crossVectors(from, across);
    target.position.copy(pin);
    for (const way of [across, down]) {
      const far = (x - pin.x) * way.x + (z - pin.z) * way.z;
      target.position.addScaledVector(way, Math.round(far / step) * step);
    }
    this.sun.position.copy(from).multiplyScalar(68).add(target.position);
  };
  /** Two ways across the sunlight, along the rows and columns of the shadow map. */
  private grain = { across: new THREE.Vector3(), down: new THREE.Vector3() };
  /** Where the shadow map is pinned to the ground, for the main view and for the small ones. */
  private pins = { main: new THREE.Vector3(), small: new THREE.Vector3() };

  /** Follows the settings. */
  private suit() {
    const { settings } = this.desk;
    const reel = !!this.desk.reel;
    const { posed } = this;
    const bare = this.desk.bare && !this.desk.menu && !posed;
    const photo = this.desk.filmed && !posed;
    const map = posed ? "paper" : photo ? "land" : settings.map;
    for (const o of [
      this.army.crowd.group,
      this.convoys.group,
      this.trains.group,
      this.flights.group,
      this.flags.group,
      this.fx.points,
    ])
      o.visible = !bare && !reel;
    this.fx.trails.shown = !bare && !reel;
    this.overlay.strokes.shown = !bare && !reel && !photo;
    // Behind the menu it is always the land itself.
    const paper = map === "paper" && !this.desk.menu;
    const printed = map !== "land" && !this.desk.menu;
    this.army.pieces = photo ? "models" : paper ? "counters" : settings.pieces;
    this.counters.group.visible = !bare && !reel && !photo && (paper || settings.pieces !== "models");
    this.weather.group.visible = this.high.visible = settings.weather && !paper && !bare && !reel;
    this.places.group.visible = this.plants.group.visible = this.roads.group.visible = !paper;
    if (this.sheet) this.sheet.group.visible = printed && !bare;
    // Nothing is written on the land behind the menu.
    if (this.names) this.names.group.visible = !this.desk.menu && !bare && !photo;
    this.names?.update(this.desk.menu ? "land" : map, this.day.night, this.camera.wantFar);
    this.sheet?.update(paper);
    this.table.clear(printed);
    this.ground.uniforms.thin.value = printed ? THIN : 1;
    this.ground.uniforms.overprint.value = +(printed && !bare);
    const { flatmap } = this.ground.uniforms;
    if (flatmap.value !== +paper) {
      flatmap.value = +paper;
      // Cliffs throw no shadows on paper.
      this.ground.mesh.traverse((o) => (o.castShadow = !paper));
    }
    const { shadows, trees, smoke, scale } = graphicsOf(settings);
    this.sun.castShadow = shadows !== "off";
    const { shadow } = this.sun;
    const wide = shadows === "low" ? SHADOWS / 2 : SHADOWS;
    if (shadow.mapSize.x !== wide) {
      shadow.mapSize.set(wide, wide);
      // It makes a new one of the right size when it is next asked for shadows.
      shadow.map?.dispose();
      shadow.map = null;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.plants.grow(trees);
    this.fx.share = smoke === "all" ? 1 : 0.4;
    // Newspapers are printed the same for everybody, and who holds the camera sees what the picture will show.
    this.renderer.toneMappingExposure =
      posed || photo ? EXPOSURE : EXPOSURE * 2 ** ((settings.bright - 0.5) * 1.6);
    const ratio = Math.min(devicePixelRatio, 2) * scale;
    if (this.renderer.getPixelRatio() === ratio) return;
    this.renderer.setPixelRatio(ratio);
    this.resize();
  }

  /** The layer in view, worked out again a few times a second, for the ground and for the small map. */
  private repaint(dt: number) {
    const { desk } = this;
    if (desk.reel) return this.again(desk.reel, dt);
    const layer = desk.menu || desk.bare || desk.filmed ? null : desk.layer;
    this.stale += dt;
    const due = !!layer && (layer !== this.painted || this.stale > REPAINT);
    if (due) {
      desk.paint = this.paint.draw(layer);
      this.stale = 0;
      desk.touch();
    }
    this.painted = layer;
    this.ground.colour(due ? desk.paint : null, !!layer, dt);
  }

  /** A war that is over: its front, some time ago. What changed hands in the last week is brighter. */
  private again(reel: Reel, dt: number) {
    const still = reel.film.at(reel.time);
    const due = still.still !== this.shown;
    if (due) {
      const towns = this.desk.session.catalog.towns.map((t, i) => {
        const [x, z] = this.grid.centre(t.hex);
        return { x, z, spot: i };
      });
      const holders = ({ units, owner }: typeof still) => ({
        towns: towns.map((t) => ({ ...t, side: owner[t.spot] })).filter((t) => t.side < 2),
        dumps: new Map(),
        units: new Map(units.map((u) => [u.id, u])),
      });
      const week = periodDays() / DAYS;
      const before = reel.film.at(Math.max(reel.time - week, reel.film.start));
      this.desk.paint = this.paint.film(holders(still), holders(before));
      this.shown = still.still;
    }
    this.painted = null;
    this.ground.colour(due ? this.desk.paint : null, true, dt);
  }
  /** The still of the film that is painted on the ground. */
  private shown = -1;
  /** Shows the whole map while a war is looked at again, and afterwards what was in view before. */
  private stand() {
    const { camera, desk, ground } = this;
    if (!desk.reel === !this.stood) return;
    if (!desk.reel) {
      if (this.stood) camera.goTo(...this.stood);
      this.stood = null;
      this.replay.hide();
      return;
    }
    this.shown = -1;
    this.stood = [camera.target.x, camera.target.z, camera.distance];
    // Where it was fought, with room around it, and never less than a third of the map.
    const { left, right, top, low } = desk.reel.film.bounds;
    const wide = Math.max(right - left + 16, ground.width / 3);
    const tall = Math.max(low - top + 14, ground.depth / 3);
    // What a camera sees from one hex away, and the part of the screen that the line of time leaves free.
    const seen = 2 * Math.tan((camera.lens.fov * Math.PI) / 360);
    const free = 1 - 150 / innerHeight;
    const all = Math.max(
      (Math.min(wide, ground.width) * 1.06) / (seen * camera.lens.aspect),
      (Math.min(tall, ground.depth) * 1.08) / (seen * free),
    );
    // On a tall screen the ends of a long map are left out.
    const far = Math.min(all, 240);
    // No table beside the map while there is more of the map on the other side.
    const half = Math.min((far * seen * camera.lens.aspect) / 2, ground.width / 2);
    const x = Math.min(Math.max((left + right) / 2, half), ground.width - half);
    camera.goTo(x, (top + low) / 2 + (far * seen * (1 - free)) / 2, far);
  }
  private stood: [x: number, z: number, far: number] | null = null;

  /** What the war says has happened, where it did. */
  show(e: GameEvent) {
    if (e.type === "round" || e.type === "quit") this.army.scare(e);
    this.aftermath.show(e);
  }

  /** What makes a noise all the time, and where. */
  get noises() {
    return [...this.helis.noises, ...this.flights.noises, ...this.trains.noises, ...this.wells.noises];
  }

  /** Draws all that grows with the camera's distance as it looks from `far` hexes away. */
  private size(far: number, view: { x: number; y: number; z: number }) {
    const { sun, fill } = this;
    this.army.update(0, far, false, view);
    this.places.update(far);
    this.convoys.update(0, this.time, far);
    this.flights.update(0, far);
    this.helis.update(0, far);
    this.flags.update(0, far, this.day.from, sun.color, sun.intensity, fill.color);
  }
  /** Fits what depends on where the lens stands, and on how high its picture is. The answer goes back to the main view. */
  private fit = (lens: THREE.PerspectiveCamera, high: number) => {
    const back = this.fx.aim(lens, high);
    this.pick(lens.position);
    return () => {
      back();
      this.pick(this.camera.lens.position);
    };
  };
  /** Picks the plants, houses and sleepers that a lens can see from here. */
  private pick(from: THREE.Vector3) {
    this.plants.look(from);
    this.places.look();
  }
  private roads: Roads;
  private trains: Trains;
  private mist = new THREE.FogExp2(0, 0);
  /**
   * A sky in place of the dark room round the table, and haze that hides more the further one looks. The table itself
   * stays on purpose, as an easter egg: near the edge of the map a photograph can show a giant plate of spaghetti on
   * the horizon.
   */
  private outdoors(yes: boolean) {
    const { scene, mist, sun, fill, day, now } = this;
    scene.background = yes ? HEAVEN : ROOM;
    if (!yes) return void (mist.density = 0);
    HEAVEN.copy(fill.color)
      .lerp(HAZE, 0.6)
      .multiplyScalar(Math.min(0.12 + sun.intensity * 0.3, 0.95));
    if (now === STORM) HEAVEN.lerp(sun.color, 0.4);
    mist.color.copy(HEAVEN);
    // Thicker in bad weather, and early and late in the day.
    const low = 1 - Math.min(Math.max(day.from.y, 0) / 0.5, 1);
    mist.density = CLEAR + 0.02 * low + (now === STORM ? 0.07 : now === RAIN ? 0.045 : 0);
  }
  /** The paper map is out for one picture, whatever map the player has. */
  private posed = false;
  /** The war whose miniatures are on the map. */
  private war = 0;
  /** Pictures to take with the next frame. */
  private jobs: Job[] = [];
  private eye = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  photograph = (shot: Shot) => new Promise<HTMLCanvasElement>((done) => this.jobs.push({ ...shot, done }));
  private expose(job: Job) {
    if (job.view === "map" && job.aim) return this.exposeMap(job, job.aim);
    const { counters, overlay, names, sheet, ground, eye, camera, army } = this;
    const { pieces } = army;
    const { overprint, thin, clear, painted } = ground.uniforms;
    // Where only counters are drawn, a picture without them would show nobody.
    const writing = [
      !job.aim && pieces === "counters" ? null : counters.group,
      overlay.strokes.mesh,
      names?.group,
      sheet?.group,
      // Clouds are drawn for whoever looks down on the map from above them.
      job.aim ? this.high : null,
    ].filter((o) => !!o);
    const seen = writing.map((o) => o.visible);
    const were = [overprint.value, thin.value, clear.value, painted.value];
    for (const o of writing) o.visible = false;
    [overprint.value, thin.value, clear.value, painted.value] = [0, 1, 1, 0];
    let after = () => {};
    if (job.aim) {
      const view = job.view ?? "rise";
      const back = army.glance();
      after = () => {
        army.pieces = pieces;
        back();
        this.size(camera.distance, camera.target);
        this.weather.about(camera.target, camera.distance);
        this.outdoors(false);
      };
      const mid = (job.unit !== undefined && army.middle(job.unit)) || job.aim;
      // From far off there are no miniatures on the map, but the photographer sees them.
      army.pieces = pieces === "counters" ? "both" : pieces;
      this.size(VIEWS[view].far, { x: mid.x, y: 0, z: mid.z });
      // Rain and snow fall in front of the subject too.
      this.weather.about(mid, VIEWS[view].far * 0.45);
      const { x, z } = (job.unit !== undefined && army.sitter(job.unit)) || mid;
      this.outdoors(true);
      eye.fov = camera.lens.fov;
      stand(eye, view, x, z, (px, pz) => ground.height(px, pz));
      this.shine(x, z, view === "close" ? 3 : 7);
    } else {
      eye.copy(camera.lens);
      this.shine(camera.target.x, camera.target.z, 5 + camera.distance * 0.62, this.pins.main);
    }
    const back = this.fit(eye, job.high);
    for (const o of [this.clouds, this.front]) o.screen(job.wide, job.high);
    job.done(expose(this.renderer, this.scene, eye, job));
    const window = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    for (const o of [this.clouds, this.front]) o.screen(window.x, window.y);
    after();
    // Last of all, for it is the thinning of the woods that decides which are drawn.
    writing.forEach((o, i) => (o.visible = seen[i]));
    [overprint.value, thin.value, clear.value, painted.value] = were;
    back();
  }

  /** The map on the table, with nobody's lines on it and no room for a sky. */
  private exposeMap(job: Job, { x, z }: { x: number; z: number }) {
    const { eye, camera, ground, overlay, counters, army } = this;
    // Nor does anything drive, fly or burn on a table.
    const away = [
      army.crowd.group,
      overlay.strokes.mesh,
      this.convoys.group,
      this.flights.group,
      this.fx.points,
      this.fx.trails.mesh,
    ];
    const seen = away.map((o) => o.visible);
    const { clear, painted } = ground.uniforms;
    const were = [clear.value, painted.value];
    const wave = (far: number) =>
      this.flags.update(0, far, this.day.from, this.sun.color, this.sun.intensity, this.fill.color);
    this.posed = true;
    this.suit();
    this.light(0);
    // Names and lines have the right size and strength for the height of the picture. `suit` sets the window's again.
    for (const o of [this.names?.group, this.sheet?.group])
      o?.traverse((m) => {
        const { tall } = ((m as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms ?? {};
        if (tall) tall.value = job.high;
      });
    const back = counters.pose(VIEWS.map.far, army.units);
    this.outdoors(false);
    for (const o of away) o.visible = false;
    [clear.value, painted.value] = [1, 0];
    wave(VIEWS.map.far);
    eye.fov = camera.lens.fov;
    stand(eye, "map", x, z, () => 0);
    this.shine(x, z, 14);
    job.done(expose(this.renderer, this.scene, eye, job));
    this.posed = false;
    this.suit();
    this.light(0);
    back();
    counters.update(0, camera.distance, army.units);
    away.forEach((o, i) => (o.visible = seen[i]));
    [clear.value, painted.value] = were;
    wave(camera.distance);
  }

  frame(dt: number) {
    this.desk.reel?.advance(dt);
    this.table.update(dt);
    this.stand();
    this.suit();
    const { session } = this.desk;
    const running = !session.paused && !session.over;
    this.time += dt;
    this.camera.update(dt);
    this.ground.uniforms.time.value = this.time;
    const rough = this.air.sand + this.air.rain;
    this.gale += (1 + rough * 1.3 - this.gale) * (1 - Math.exp(-dt));
    blow(this.time, this.calm.matches ? 0 : this.gale);
    this.ground.uniforms.clear.value =
      this.desk.menu || this.desk.bare || this.desk.filmed || this.desk.reel ? 1 : 0;
    this.ground.see(session.sight, dt);
    this.ground.date(this.today, session.hud.stage);
    this.repaint(dt);
    this.light(dt);
    const far = this.camera.distance;
    if (this.war !== this.desk.wars) {
      this.army.reset();
      this.trains.reset();
      this.fx.reset();
      this.convoys.reset();
      this.helis.reset();
      this.aftermath.reset();
    }
    this.war = this.desk.wars;
    this.army.focus = this.pip.followed;
    this.army.update(dt, far, running, this.camera.target);
    this.ground.rainfall.update(dt, this.now === RAIN, this.army.units.values());
    this.plants.update(this.camera.lens.position, this.army.units.values(), far, dt);
    this.places.update(far);
    this.farms.update(dt, this.air.sand);
    this.mulberries.update();
    this.places.look();
    this.trains.update(running ? dt : 0, far);
    this.convoys.update(running ? dt : 0, this.time, far);
    this.flights.update(running ? dt : 0, far);
    this.helis.update(running ? dt : 0, far);
    this.aftermath.update(running ? dt * Math.sqrt(session.speed || 1) : 0, far, this.camera.target);
    this.counters.update(dt, far, this.army.units);
    this.overlay.update(this.time, far, this.camera.target);
    this.weather.update(running ? dt : dt * 0.15, this.camera, this.air, running);
    this.clouds.update(dt, this.camera, this.renderer);
    this.front.update(this.camera, this.renderer);
    this.flags.update(dt, far, this.day.from, this.sun.color, this.sun.intensity, this.fill.color);
    this.vents.update(running ? dt : 0, far);
    const wind = 0.12 + this.air.sand * 0.9;
    this.fx.update(running ? dt : 0, this.renderer.domElement.height, this.camera.lens, wind);
    const { hud } = this.desk.session;
    this.wells.update(
      this.renderer,
      running ? dt : dt * 0.15,
      (hud.stage + hud.part) * DAYS,
      far,
      this.fill.color,
      this.night,
    );
    if (this.desk.reel) this.replay.update(this.desk.reel);
    else this.labels.update();
    if (this.plain) return;
    const { renderer, scene, camera, army, counters } = this;
    // Asked for all at once, the shaders are made side by side. Else each is waited for when its thing is first drawn,
    // and the first look from close by would stop the game.
    if (!this.drawn) renderer.compile(scene, camera.lens);
    this.drawn = true;
    this.pip.render(
      renderer,
      scene,
      camera,
      army,
      [counters.group, this.overlay.strokes.mesh],
      this.high,
      this.shine,
      this.fit,
      dt,
    );
    const { toneMappingExposure } = renderer;
    for (const job of this.jobs.splice(0)) {
      renderer.toneMappingExposure = EXPOSURE;
      this.expose(job);
    }
    this.fx.trails.forget();
    renderer.toneMappingExposure = toneMappingExposure;
    // Who holds the camera in hand sees what the picture will show.
    this.outdoors(this.desk.filmed);
    // A small view may have moved the sun.
    this.shine(camera.target.x, camera.target.z, 5 + camera.distance * 0.62, this.pins.main);
    // Shadows are half the triangles. Every other frame is enough for them.
    this.even = !this.even;
    if (this.even) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera.lens);
    this.desk.frames++;
  }
}
