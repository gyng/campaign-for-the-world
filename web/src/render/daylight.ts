// The light over the map through a day. The sun stands where it stood there on that date: in the Western Desert, low in
// December, high in June, in the south at noon, and up in Egypt before it is up in Libya. The war counts in stages
// of more than two days, so this is only for the eye: it has a clock of its own and changes no rule.
import * as THREE from "three";

const RAD = Math.PI / 180;
/** How many degrees of longitude the map is wide. */
const WIDE = 13.75 * RAD;
/** Seconds for a day and a night. The clock stands still with the war, and does not race at high speed. */
const ROUND = 240;
/** Nights pass this much faster than days. */
const HASTE = 2.6;
/** It starts in the middle of the morning, as a share of the time from sunrise to sunset. */
const START = 0.22;

/** The light by the height of the sun in degrees. `low` is the light from the sky. */
const LOOKS = [
  { at: 0, sun: "#ff9f6b", fill: "#939ec2", power: 0.6, low: 1.2 },
  { at: 6, sun: "#ffb67c", fill: "#9fb0d2", power: 2.7, low: 1.0 },
  { at: 20, sun: "#ffd8a4", fill: "#a9c2de", power: 3.6, low: 0.95 },
  { at: 45, sun: "#ffeccb", fill: "#b2cfe6", power: 3.6, low: 0.88 },
  { at: 90, sun: "#fff3dc", fill: "#bad5e8", power: 3.5, low: 0.86 },
];
const [MOON, NIGHT, MAUVE] = ["#a9c2f0", "#5f78a8", "#b39db8"];
/** Where the light comes from when there are no days: over the reader's left shoulder, as on a drawn map. */
const FIXED = new THREE.Vector3(-38, 46, -30).normalize();
const { smoothstep, lerp } = THREE.MathUtils;

export class Daylight {
  readonly from = FIXED.clone();
  readonly sun = new THREE.Color("#ffe9c4");
  readonly fill = new THREE.Color("#bcd3dc");
  power = 3.1;
  low = 1.3;
  /** 1 in the middle of the night. */
  night = 0;
  /** How bright the west and east edges are, beside the place in view. */
  readonly edges = new THREE.Vector2(1, 1);
  /** Seconds since sunrise in the middle of the map. Nobody has set it yet when it is below 0. */
  clock = -1;
  private other = new THREE.Color();
  private tilt = 0;
  private half = Math.PI / 2;
  /** Of the middle of the map. */
  private latitude: number;

  constructor(degrees: number) {
    // In a Finnish winter the sun is up for five hours and hardly clears the trees. Nobody could read the map by that, so
    // a country so far north gets the days of one at 50 degrees. There is no snow on dark peat to throw the light back, so
    // the far south gets those of 36.
    this.latitude = (degrees > 60 ? 50 : degrees < -45 ? -36 : degrees) * RAD;
  }

  /** `across` is where the camera looks, 0 in the west to 1 in the east. */
  update(dt: number, on: boolean, date: Date, across: number) {
    if (!on) {
      this.from.copy(FIXED);
      this.sun.set("#ffe9c4");
      this.fill.set("#bcd3dc");
      this.edges.set(1, 1);
      [this.power, this.low, this.night] = [3.1, 1.3, 0];
      return;
    }
    const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
    this.tilt = -23.44 * RAD * Math.cos((2 * Math.PI * (day + 11)) / 365.25);
    this.half = Math.acos(-Math.tan(this.latitude) * Math.tan(this.tilt));
    // Seconds of the round that are day.
    const light = (ROUND * this.half) / (this.half + (Math.PI - this.half) / HASTE);
    if (this.clock < 0) this.clock = light * START;
    this.clock = (this.clock + dt) % ROUND;
    const middle =
      this.clock < light
        ? lerp(-this.half, this.half, this.clock / light)
        : lerp(this.half, 2 * Math.PI - this.half, (this.clock - light) / (ROUND - light));
    const hour = middle + (across - 0.5) * WIDE;
    this.look(hour);
    const here = this.brightness(hour);
    const edge = (x: number) =>
      THREE.MathUtils.clamp(this.brightness(middle + (x - 0.5) * WIDE) / here, 0.55, 1.6);
    this.edges.set(edge(0), edge(1));
  }
  /** The light at a moment that is known: `hour` is the angle of the sun from noon, in radians. The open sea has such a clock. */
  stand(date: Date, hour: number) {
    const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
    this.tilt = -23.44 * RAD * Math.cos((2 * Math.PI * (day + 11)) / 365.25);
    this.look(hour);
  }
  /** The sine of the sun's height at an hour angle, 0 at noon. */
  private height(hour: number) {
    return (
      Math.sin(this.latitude) * Math.sin(this.tilt) +
      Math.cos(this.latitude) * Math.cos(this.tilt) * Math.cos(hour)
    );
  }
  private brightness(hour: number) {
    const up = Math.asin(this.height(hour)) / RAD;
    return up > 0 ? 1.1 + 2.4 * smoothstep(up, 0, 12) : 1.1 + 0.5 * smoothstep(-up, 0, 14);
  }
  private look(hour: number) {
    const [y, evening] = [this.height(hour), Math.sin(hour) > 0];
    const up = Math.asin(y) / RAD;
    // Shadows are never longer than about four times what throws them.
    const sun = this.spot.set(
      -Math.cos(this.tilt) * Math.sin(hour),
      Math.max(y, 0.24),
      -(
        Math.cos(this.latitude) * Math.sin(this.tilt) -
        Math.sin(this.latitude) * Math.cos(this.tilt) * Math.cos(hour)
      ),
    );
    this.from.copy(sun).normalize();
    const i = Math.max(
      1,
      LOOKS.findIndex((l) => l.at >= up),
    );
    const [a, b] = [LOOKS[i - 1], LOOKS[i]];
    const k = Math.max(0, (up - a.at) / (b.at - a.at));
    this.sun.set(a.sun).lerp(this.other.set(b.sun), k);
    this.fill.set(a.fill).lerp(this.other.set(b.fill), k);
    if (evening) this.fill.lerp(this.other.set(MAUVE), 0.5 * (1 - smoothstep(up, 0, 18)));
    this.power = lerp(a.power, b.power, k);
    this.low = lerp(a.low, b.low, k);
    this.night = 0;
    if (up >= 0) return;
    // Moonlight, blue and bright enough to read the map by. The light is weakest while it changes sides.
    const deep = smoothstep(-up, 0, 14);
    this.sun.lerp(this.other.set(MOON), Math.min(deep * 2, 1));
    this.fill.lerp(this.other.set(NIGHT), deep);
    this.power = 0.6 + 0.85 * deep;
    this.low = 1.2 + 0.25 * deep;
    this.night = deep;
    this.from.lerp(FIXED, smoothstep(-up, 0, 20)).normalize();
  }
  private spot = new THREE.Vector3();
}
