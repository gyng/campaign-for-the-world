// A camera over a table: drag to move, wheel to come closer. It tips down as it comes in.
import * as THREE from "three";
import { calm } from "./spring.ts";

const NEAR = 9;
const FAR = 95;
/** How near it may come for a photograph. */
const CLOSE = 3;
/** A camera held by hand is never nearer to the ground than this. */
const LOW = 0.35;
/** Hexes past the north edge that a flight to a place may show. */
const BEYOND = 2;

export class Camera {
  readonly lens = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
  readonly target = new THREE.Vector3(24, 0, 34);

  distance = 40;
  /** How fast it follows. Low behind the menu, for a slow drift. */
  ease = 11;
  /** Turned from north, in radians. Only the director uses it. */
  yaw = 0;
  /** Held by hand for a photograph: where it looks from, and how steeply. */
  hand: { yaw: number; pitch: number } | null = null;
  /** The height of the land, which a camera held low must not go under. Set by main. */
  level: (x: number, z: number) => number = () => 0;
  /** How hard the table shakes, 0 to 1. */
  private shaken = 0;
  private clock = 0;
  private risen = 0;
  private wantAt = new THREE.Vector3(24, 0, 34);
  wantFar = 40;
  readonly edge: [number, number];
  private ray = new THREE.Raycaster();
  private table = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.08);

  /** `near` and `far` are how close it may come and how far it may go. The open sea needs more than the land. */
  private near: number;
  private far: number;
  constructor(width: number, depth: number, near = NEAR, far = FAR) {
    [this.near, this.far] = [near, far];
    this.edge = [width, depth];
    if (far > FAR) this.lens.far = far * 4;
  }
  get pitch() {
    return this.hand?.pitch ?? this.tilt(this.distance);
  }
  private tilt(far: number) {
    const t = (far - this.near) / (this.far - this.near);
    // Never quite straight down, or the map would turn over.
    return Math.min(0.82 + Math.sqrt(Math.max(t, 0)) * 0.5, 1.45);
  }
  resize(width: number, height: number) {
    this.lens.aspect = width / height;
    this.lens.updateProjectionMatrix();
  }
  pan(dx: number, dz: number) {
    this.wantAt.x = THREE.MathUtils.clamp(this.wantAt.x + dx, 2, this.edge[0] - 2);
    this.wantAt.z = THREE.MathUtils.clamp(this.wantAt.z + dz, 2, this.edge[1] - 2);
  }
  goTo(x: number, z: number, far = this.wantFar) {
    // Near the north edge it looks a little south of the place, or the empty margin would fill the screen.
    const [pitch, half] = [this.tilt(far), THREE.MathUtils.degToRad(this.lens.fov / 2)];
    const ahead = (Math.sin(pitch) / Math.tan(pitch - half) - Math.cos(pitch)) * far;
    this.wantAt.set(x, 0, this.hand ? z : Math.max(z, Math.min(ahead - BEYOND, this.edge[1] / 2)));
    this.pan(0, 0);
    this.wantFar = far;
  }
  /** Half of the width in view, from this far. */
  half(far: number) {
    return far * Math.tan(THREE.MathUtils.degToRad(this.lens.fov / 2)) * this.lens.aspect;
  }
  /** Zooms, keeping what is under the pointer there. */
  zoom(by: number, under: THREE.Vector3 | null) {
    const was = this.wantFar;
    this.wantFar = THREE.MathUtils.clamp(was * by, this.hand ? CLOSE : this.near, this.far);
    if (!under) return;
    const k = 1 - this.wantFar / was;
    this.pan((under.x - this.wantAt.x) * k, (under.z - this.wantAt.z) * k);
  }
  /** Takes the camera off its stand, or puts it back. */
  hold(hand: { yaw: number; pitch: number } | null) {
    this.hand = hand;
    if (!hand) this.wantFar = Math.max(this.wantFar, this.near);
  }
  jump() {
    this.target.copy(this.wantAt);
    this.distance = this.wantFar;
    this.update(0);
  }
  shake(by: number) {
    if (!calm.matches) this.shaken = Math.min(1, this.shaken + by);
  }
  update(dt: number) {
    const k = 1 - Math.exp(-dt * this.ease);
    this.target.lerp(this.wantAt, k);
    this.distance += (this.wantFar - this.distance) * k;
    const { pitch, distance } = this;
    const yaw = this.hand?.yaw ?? this.yaw;
    const back = Math.cos(pitch) * distance;
    this.lens.position.set(
      this.target.x + Math.sin(yaw) * back,
      this.target.y + Math.sin(pitch) * distance,
      this.target.z + Math.cos(yaw) * back,
    );
    if (this.hand) {
      // It looks at what stands on the ground there, and keeps above any hill that it passes.
      const { position } = this.lens;
      const rise = Math.max(this.level(this.target.x, this.target.z), 0);
      this.risen += (rise - this.risen) * (dt ? 1 - Math.exp(-dt * 3) : 1);
      const floor = Math.max(this.level(position.x, position.z), 0) + LOW;
      position.y = Math.max(position.y + this.risen, floor);
      this.lens.lookAt(this.target.x, this.target.y + this.risen, this.target.z);
    } else {
      this.risen = 0;
      this.lens.lookAt(this.target);
    }
    this.clock += dt;
    this.shaken *= Math.exp(-dt * 6);
    if (this.shaken > 0.01) {
      const by = this.shaken * this.shaken * distance * 0.006;
      this.lens.position.x += Math.sin(this.clock * 71) * by;
      this.lens.position.y += Math.sin(this.clock * 93 + 1) * by;
    }
    this.lens.updateMatrixWorld();
  }
  /** From the camera through a point on the screen. */
  through(px: number, py: number) {
    const p = new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2);
    this.ray.setFromCamera(p, this.lens);
    return this.ray.ray;
  }
  /** Where a point on the screen meets the table. */
  ground(px: number, py: number): THREE.Vector3 | null {
    return this.through(px, py).intersectPlane(this.table, new THREE.Vector3());
  }
  screen(x: number, y: number, z: number): [number, number, boolean] {
    const p = new THREE.Vector3(x, y, z).project(this.lens);
    return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight, p.z < 1];
  }
}
