import * as THREE from "three";
import { Cumulus } from "./cumulus.ts";
import { KM } from "./water.ts";
import type { Day } from "./day.ts";
import { skyDots } from "../render/land/grain.ts";
import type { Daylight } from "../render/daylight.ts";
import type { Camera } from "../render/camera.ts";

export type Forecast = { latitude: number; noon: number; hours: number[][]; belt?: number[] };

export function conditions({ hours }: Forecast, minutes: number) {
  const hour = minutes / 60;
  const b = hours.findIndex((row) => row[0] > hour);
  const i = b < 0 ? hours.length - 1 : b;
  const end = hours[i],
    start = hours[Math.max(0, i - 1)];
  const t = THREE.MathUtils.smoothstep(hour, start[0], end[0]);
  const [, degrees, force, state, cloud, rain, haze, moon] = start.map((x, i) =>
    THREE.MathUtils.lerp(x, end[i], t),
  );
  return { angle: (degrees * Math.PI) / 180, force, state, cloud, rain, haze, moon };
}

export class Sky {
  readonly group = new THREE.Group();
  readonly time = { value: 0 };
  readonly dots: THREE.Texture;
  readonly clouds: Cumulus;
  private frustum = new THREE.Frustum();
  private clip = new THREE.Matrix4();
  private box = new THREE.Box3();

  constructor(renderer: THREE.WebGLRenderer, divisor: number) {
    this.dots = skyDots(renderer);
    this.clouds = new Cumulus(this.dots, this.time, divisor);
    this.group.renderOrder = -1;
    this.group.add(this.clouds.mesh);
  }
  // Test the whole column, including the shadow cast by a low sun.
  cells(day: Day, camera: Camera, belt?: number[]) {
    const { lens, target, distance } = camera;
    this.frustum.setFromProjectionMatrix(
      this.clip.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse),
    );
    const { count, storms, distant } = this.clouds.shared;
    distant.value = this.clouds.divisor >= 4 ? 1 : THREE.MathUtils.smoothstep(distance, 68, 190);
    let n = 0,
      rain = 0;
    for (const cell of day.squalls) {
      const x = (cell.x + cell.wx * day.since) * KM,
        z = (cell.y + cell.wy * day.since) * KM,
        r = cell.radius * KM;
      const margin = r + 40;
      this.box.min.set(x - margin, 0, z - margin);
      this.box.max.set(x + margin, 11, z + margin);
      if (!this.frustum.intersectsBox(this.box)) continue;
      const edge = belt
        ? Math.min(x - belt[0] * KM, z - belt[1] * KM, belt[2] * KM - x, belt[3] * KM - z)
        : 10;
      const strength = cell.strength * THREE.MathUtils.smoothstep(edge, 0, 5);
      // Keep the nearest edges first, without dropping distant cells.
      const storm = storms.value[n];
      let i = n++;
      const gap = Math.hypot(x - target.x, z - target.z) - r;
      while (i > 0) {
        const prev = storms.value[i - 1];
        if (Math.hypot(prev.x - target.x, prev.y - target.z) - prev.z <= gap) break;
        storms.value[i] = prev;
        i--;
      }
      storms.value[i] = storm.set(x, z, r, strength);
      const d = ((x - target.x) ** 2 + (z - target.z) ** 2) / (r * r);
      rain = Math.max(
        rain,
        strength * (1 - THREE.MathUtils.smoothstep(d, THREE.MathUtils.lerp(0.76, 0.42, distant.value), 1)),
      );
    }
    count.value = n;
    this.clouds.material.uniforms.inside.value = rain;
    return rain;
  }
  update(dt: number, camera: Camera, light: Daylight, { cloud, moon, angle }: ReturnType<typeof conditions>) {
    const { clouds } = this;
    this.time.value += dt;
    clouds.clear();
    clouds.shared.breeze.value.set(Math.cos(angle), Math.sin(angle));
    const u = clouds.material.uniforms;
    u.reach.value = camera.distance * 3 + 18;
    u.cloud.value = cloud;
    u.light.value.copy(light.from);
    u.ambient.value.copy(light.fill).multiplyScalar((0.66 - 0.27 * cloud) * (1 - 0.5 * light.night));
    u.glow.value
      .copy(light.sun)
      .multiplyScalar(
        (0.32 + 0.23 * light.power) * (1 - 0.42 * cloud) * (1 - light.night + moon * light.night * 0.18),
      );
  }
}
