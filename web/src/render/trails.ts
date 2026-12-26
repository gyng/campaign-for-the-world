// Thin white ribbons in the air behind wingtips. Filled anew every frame, like a crowd.
import * as THREE from "three";

export type Point = [x: number, y: number, z: number];
const MOST = 4000;

export class Trails {
  /** Set to false to hide it, whatever is in it. */
  shown = true;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private at: THREE.BufferAttribute;
  private tint: THREE.BufferAttribute;
  private most: number;
  private used = 0;
  private paint = new THREE.Color();

  constructor(most = MOST) {
    this.most = most;
    this.at = new THREE.BufferAttribute(new Float32Array(most * 3), 3);
    this.tint = new THREE.BufferAttribute(new Float32Array(most * 4), 4);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", this.at.setUsage(THREE.DynamicDrawUsage));
    shape.setAttribute("color", this.tint.setUsage(THREE.DynamicDrawUsage));
    const paint = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(shape, paint);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** One ribbon, newest point first. It thins out and widens towards its end. */
  add(points: Point[], width: number, alpha: number, colour = "#fffcf5") {
    const n = points.length - 1;
    if (n < 1 || this.used + n * 6 > this.most) return;
    const { r, g, b } = this.paint.set(colour);
    const edges = points.map(([x, y, z], i) => {
      const [a, b] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, n)]];
      const [dx, dz] = [a[0] - b[0], a[2] - b[2]];
      const w = (width * (0.6 + i / n)) / (Math.hypot(dx, dz) || 1);
      return {
        l: [x - dz * w, y, z + dx * w],
        r: [x + dz * w, y, z - dx * w],
        a: alpha * (1 - i / n) ** 1.3,
      };
    });
    for (let i = 0; i < n; i++) {
      const [p, q] = [edges[i], edges[i + 1]];
      for (const [[x, y, z], a] of [
        [p.l, p.a],
        [p.r, p.a],
        [q.l, q.a],
        [q.l, q.a],
        [p.r, p.a],
        [q.r, q.a],
      ] as [number[], number][]) {
        this.at.setXYZ(this.used, x, y, z);
        this.tint.setXYZW(this.used++, r, g, b, a);
      }
    }
  }
  /** Drops what was added for a look from elsewhere. */
  forget() {
    this.used = 0;
  }
  /** Shows what was added, and starts over. */
  done() {
    this.mesh.geometry.setDrawRange(0, this.used);
    this.mesh.visible = this.shown && this.used > 0;
    for (const a of [this.at, this.tint]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.used * a.itemSize);
      a.needsUpdate = this.used > 0;
    }
    this.used = 0;
  }
}
