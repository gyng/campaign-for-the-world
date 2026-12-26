// Lines and rings drawn on the map. One mesh, filled again each frame.
import * as THREE from "three";
import type { Ground } from "./ground.ts";

export type Spot = [x: number, z: number, lift?: number];

/** Rounds the corners off a path, so nothing on the map looks like a hex. */
export function soften(way: Spot[], turns = 3): Spot[] {
  // First every other step, then cut the corners a few times.
  let path = way.length > 4 ? way.filter((_, i) => i % 2 === 0 || i === way.length - 1) : way;
  for (let k = 0; k < turns && path.length > 2; k++) {
    const next: Spot[] = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const [[ax, az], [bx, bz]] = [path[i - 1], path[i]];
      next.push(
        [ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25],
        [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75],
      );
    }
    next.push(path[path.length - 1]);
    path = next;
  }
  return path;
}

export class Strokes {
  /** Set to false to hide it, whatever is in it. */
  shown = true;
  readonly mesh: THREE.Mesh;
  private at = new Float32Array(3 * 6000);
  private tint = new Float32Array(4 * 6000);
  /** Corners drawn so far. */
  private n = 0;
  private view = { x: 0, z: 0, reach: Infinity };
  private c = new THREE.Color();
  /** Colours read before. There are few, and each is asked for in every frame. */
  private inks = new Map<string, THREE.Color>();
  private ground: Pick<Ground, "height">;

  constructor(ground: Pick<Ground, "height">) {
    this.ground = ground;
    const m = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      // Drawn under vehicles and houses, but never lost in a slope.
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -40,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.bind();
  }
  /** Starts again. Lines further than `reach` from here are out of view and left out. */
  clear(x: number, z: number, reach: number) {
    this.n = 0;
    this.view = { x, z, reach };
  }
  private dip(colour: string) {
    let ink = this.inks.get(colour);
    if (!ink) this.inks.set(colour, (ink = new THREE.Color(colour)));
    this.c = ink;
  }
  /** One corner. Thousands a frame, so it takes numbers and makes nothing. */
  private put(x: number, y: number, z: number, alpha: number) {
    if ((this.n + 1) * 3 > this.at.length) this.grow();
    const { at, tint, c } = this;
    const [i, k] = [this.n * 3, this.n * 4];
    at[i] = x;
    at[i + 1] = y;
    at[i + 2] = z;
    tint[k] = c.r;
    tint[k + 1] = c.g;
    tint[k + 2] = c.b;
    tint[k + 3] = alpha;
    this.n++;
  }
  private corner(p: readonly number[], alpha: number) {
    this.put(p[0], p[1], p[2], alpha);
  }
  private grow() {
    const twice = (old: Float32Array) => {
      const next = new Float32Array(old.length * 2);
      next.set(old);
      return next;
    };
    [this.at, this.tint] = [twice(this.at), twice(this.tint)];
    this.bind();
  }
  private bind() {
    const { geometry } = this.mesh;
    geometry.dispose();
    this.mesh.geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage))
      .setAttribute("color", new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
  }
  private quad(p: number[][], alpha: number) {
    for (const i of [0, 1, 2, 2, 1, 3]) this.corner(p[i], alpha);
  }
  /** Whether any of a straight piece can be in view. */
  private near(ax: number, az: number, bx: number, bz: number) {
    const { x, z, reach } = this.view;
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
    return Math.hypot(ax + dx * t - x, az + dz * t - z) < reach;
  }
  private y(x: number, z: number, lift = 0) {
    return this.ground.height(x, z) + 0.05 + lift;
  }
  /** A solid line. With `pulse`, bright beats run along it, `gap` apart, and `move` is how far they have come. */
  line(points: Spot[], width: number, colour: string, alpha = 1, pulse?: { gap: number; move: number }) {
    this.dip(colour);
    let gone = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, az, al = 0] = points[i - 1];
      const [bx, bz, bl = 0] = points[i];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 1e-4) continue;
      if (!this.near(ax, az, bx, bz)) {
        gone += long;
        continue;
      }
      const [nx, nz] = [(-(bz - az) / long) * width * 0.5, ((bx - ax) / long) * width * 0.5];
      // As fine as the eye can tell from here: lines are drawn wider, the further away the camera is.
      const fine = pulse ? pulse.gap / 6 : Math.max(0.4, width * 4);
      const pieces = Math.max(1, Math.ceil(long / fine));
      let [fx, fy, fz, fw, fa] = [0, 0, 0, 0, 0];
      for (let k = 0; k <= pieces; k++) {
        const t = k / pieces;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const y = this.y(x, z, al + (bl - al) * t);
        let wide = 1;
        let a = alpha;
        if (pulse) {
          const beat = Math.max(0, Math.cos(((gone + long * t - pulse.move) / pulse.gap) * Math.PI * 2)) ** 6;
          wide += beat * 0.9;
          a *= 0.55 + 0.45 * beat;
        }
        if (k) {
          this.put(fx - nx * fw, fy, fz - nz * fw, fa);
          this.put(fx + nx * fw, fy, fz + nz * fw, fa);
          this.put(x - nx * wide, y, z - nz * wide, a);
          this.put(x - nx * wide, y, z - nz * wide, a);
          this.put(fx + nx * fw, fy, fz + nz * fw, fa);
          this.put(x + nx * wide, y, z + nz * wide, a);
        }
        fx = x;
        fy = y;
        fz = z;
        fw = wide;
        fa = a;
      }
      gone += long;
    }
  }
  ring(x: number, z: number, radius: number, width: number, colour: string, alpha = 1, part = 1) {
    if (!this.near(x, z, x, z)) return;
    this.dip(colour);
    const n = 32;
    const spot = (i: number, r: number) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      return [px, this.y(px, pz), pz];
    };
    let from = [spot(0, radius), spot(0, radius + width)];
    for (let i = 1; i <= Math.round(n * part); i++) {
      const to = [spot(i, radius), spot(i, radius + width)];
      this.quad([...from, ...to], alpha);
      from = to;
    }
  }
  /** A staff officer's arrow: thin where it starts, broad behind the head. */
  sweep(path: Spot[], width: number, colour: string, alpha = 1) {
    if (path.length < 2) return;
    this.dip(colour);
    const long = [0];
    for (let i = 1; i < path.length; i++)
      long.push(long[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const all = long[long.length - 1];
    const head = Math.min(width * 1.9, all * 0.6);
    const spot = (d: number): [number, number, number, number] => {
      let i = 1;
      while (i < path.length - 1 && long[i] < d) i++;
      const t = (d - long[i - 1]) / Math.max(long[i] - long[i - 1], 1e-6);
      const [[ax, az], [bx, bz]] = [path[i - 1], path[i]];
      const step = Math.hypot(bx - ax, bz - az) || 1;
      return [ax + (bx - ax) * t, az + (bz - az) * t, -(bz - az) / step, (bx - ax) / step];
    };
    const edge = (d: number, half: number, s: number) => {
      const [x, z, nx, nz] = spot(d);
      const [px, pz] = [x + nx * half * s, z + nz * half * s];
      return [px, this.y(px, pz), pz];
    };
    const n = Math.max(4, Math.min(80, Math.ceil((all - head) / 0.2)));
    const wide = (t: number) => width * (0.16 + 0.34 * t);
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      const [da, db] = [a * (all - head), b * (all - head)];
      const quad = [edge(da, wide(a), -1), edge(da, wide(a), 1), edge(db, wide(b), -1), edge(db, wide(b), 1)];
      this.quad(quad, alpha * (0.35 + 0.65 * Math.min(1, b * 2)));
    }
    const neck = all - head;
    const [x, z] = spot(all);
    for (const p of [[x, this.y(x, z), z], edge(neck, width, -1), edge(neck, width, 1)])
      this.corner(p, alpha);
  }
  /** Small arrowheads that run along a way, `gap` apart, and fade at both ends. */
  chevrons(path: Spot[], size: number, gap: number, move: number, colour: string, alpha = 1) {
    this.dip(colour);
    const long = [0];
    for (let i = 1; i < path.length; i++)
      long.push(long[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const all = long[long.length - 1];
    for (let d = move % gap, i = 1; d < all; d += gap) {
      while (i < path.length - 1 && long[i] < d) i++;
      const [[ax, az], [bx, bz]] = [path[i - 1], path[i]];
      const step = long[i] - long[i - 1] || 1;
      const t = (d - long[i - 1]) / step;
      const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
      if (!this.near(x, z, x, z)) continue;
      const [dx, dz] = [(bx - ax) / step, (bz - az) / step];
      const y = this.y(x, z) + 0.01;
      const spot = (on: number, out: number) => [
        x + (dx * on - dz * out) * size,
        y,
        z + (dz * on + dx * out) * size,
      ];
      const fade = alpha * Math.min(1, (d / all) * 5, (1 - d / all) * 6);
      for (const s of [-1, 1])
        this.quad([spot(0.5, 0), spot(0, 0), spot(-0.2, s * 0.7), spot(-0.7, s * 0.7)], fade);
    }
  }
  /** Where an arrow is aimed. */
  target(x: number, z: number, size: number, colour: string, alpha = 1) {
    this.ring(x, z, size, size * 0.14, colour, alpha);
    this.ring(x, z, size * 0.45, size * 0.12, colour, alpha);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      this.line(
        [
          [x + dx * size * 0.75, z + dz * size * 0.75],
          [x + dx * size * 1.45, z + dz * size * 1.45],
        ],
        size * 0.14,
        colour,
        alpha,
      );
  }
  arrow(from: Spot, to: Spot, size: number, colour: string, alpha = 1) {
    this.dip(colour);
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const [dx, dz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const y = this.y(to[0], to[1], to[2]);
    const back = (s: number) => [
      to[0] - dx * size - dz * size * 0.6 * s,
      y,
      to[1] - dz * size + dx * size * 0.6 * s,
    ];
    for (const p of [[to[0], y, to[1]], back(1), back(-1)]) this.corner(p, alpha);
  }
  done() {
    const { geometry } = this.mesh;
    geometry.setDrawRange(0, this.n);
    for (const name of ["position", "color"]) {
      const part = geometry.getAttribute(name) as THREE.BufferAttribute;
      part.clearUpdateRanges();
      part.addUpdateRange(0, this.n * part.itemSize);
      part.needsUpdate = true;
    }
    this.mesh.visible = this.shown && this.n > 0;
  }
}
