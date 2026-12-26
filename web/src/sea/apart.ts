// Aircraft are drawn far larger than they are, so those of one attack would lie on top of each other. This moves them
// apart on the screen. The sim knows nothing of it.
export type Flyer = { id: number; x: number; z: number };
type Push = [x: number, z: number];

const ROUNDS = 6;
/** The furthest that one is moved, in gaps. */
const FAR = 1.6;

export class Apart {
  private pushed = new Map<number, Push>();
  /** How far each is moved, so that two of them are `gap` apart if they can be. It changes a little at a time. */
  update(all: Flyer[], gap: number, dt: number) {
    const want = all.map((f): Push => [...(this.pushed.get(f.id) ?? [0, 0])]);
    // Nobody stays further off than the crowd makes them.
    for (const p of want) for (const i of [0, 1]) p[i] *= 0.9;
    for (let round = 0; round < ROUNDS; round++)
      for (let i = 0; i < all.length; i++)
        for (let j = i + 1; j < all.length; j++) {
          const [a, b] = [want[i], want[j]];
          let dx = all[j].x + b[0] - all[i].x - a[0];
          let dz = all[j].z + b[1] - all[i].z - a[1];
          let far = Math.hypot(dx, dz);
          if (far >= gap) continue;
          // Two in the very same place part by their numbers.
          if (far < gap * 0.01) [dx, dz, far] = [Math.cos(all[j].id * 2.4), Math.sin(all[j].id * 2.4), 1];
          // Those in a line go to its two sides, or there would be no way out.
          const lean = 0.35 * ((all[j].id & 1) - (all[i].id & 1));
          [dx, dz] = [dx - dz * lean, dz + dx * lean];
          const half = (gap - Math.min(far, gap)) / 2 / far || gap / 2;
          a[0] -= dx * half;
          a[1] -= dz * half;
          b[0] += dx * half;
          b[1] += dz * half;
        }
    const next = new Map<number, Push>();
    for (const [i, f] of all.entries()) {
      const long = Math.hypot(...want[i]);
      const most = long > gap * FAR ? (gap * FAR) / long : 1;
      const old = this.pushed.get(f.id);
      const k = old ? Math.min(dt * 4, 1) : 1;
      const [ox, oz] = old ?? [0, 0];
      next.set(f.id, [ox + (want[i][0] * most - ox) * k, oz + (want[i][1] * most - oz) * k]);
    }
    this.pushed = next;
    return next;
  }
}
