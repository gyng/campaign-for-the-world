// The sea and its coasts. The water is one flat plate that moves with the camera. Waves are only light on it: a small
// picture of slopes, laid over itself three times at different sizes and speeds.
import * as THREE from "three";
import { rough } from "../render/noise.ts";
import type { Point, SeaCatalog } from "./day.ts";

/** Units of the picture in a kilometre. */
export const KM = 2;
const DOTS = 256;
/** Points of the coast map in a kilometre. */
const FINE = 2;
/** The plate reaches this far past what is in view. */
const PLATE = 3200;

/** Slopes of many small waves that fit together at the edges, with their height in blue. */
function waves() {
  const data = new Uint8Array(DOTS * DOTS * 4);
  const all = Array.from({ length: 26 }, (_, i) => {
    // Most of them run the way of the wind.
    const angle = ((i * 0.618) % 1) * 2.2 - 1.1 + (i % 7 === 0 ? 2 : 0);
    const f = 2 + ((i * 7) % 19);
    return {
      a: Math.round(Math.cos(angle) * f),
      b: Math.round(Math.sin(angle) * f),
      p: i * 2.4,
      s: 1 / (1 + f * 0.35),
    };
  });
  const turn = (Math.PI * 2) / DOTS;
  for (let y = 0; y < DOTS; y++)
    for (let x = 0; x < DOTS; x++) {
      let [dx, dy, h] = [0, 0, 0];
      for (const { a, b, p, s } of all) {
        const t = (a * x + b * y) * turn + p;
        h += Math.sin(t) * s;
        const c = Math.cos(t) * s;
        dx += c * a;
        dy += c * b;
      }
      const i = (y * DOTS + x) * 4;
      data[i] = 128 + dx * 2.6;
      data[i + 1] = 128 + dy * 2.6;
      data[i + 2] = 128 + h * 22;
      data[i + 3] = 255;
    }
  const t = new THREE.DataTexture(data, DOTS, DOTS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** How near the land is: 1 on it, and down to 0 some km off. Shoals are in the second colour. */
function shores({ size, coasts }: SeaCatalog) {
  const [wide, high] = size.map((n) => n * FINE);
  const canvas = Object.assign(document.createElement("canvas"), { width: wide, height: high });
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, wide, high);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  const trace = (points: Point[]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x * FINE, y * FINE) : ctx.moveTo(x * FINE, y * FINE)));
    ctx.closePath();
  };
  // Many wide thin lines on one another make a soft edge in every browser.
  for (const { shoal, points } of coasts) {
    trace(points);
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      ctx.lineWidth = (i / steps) * (shoal ? 10 : 9) * FINE;
      ctx.strokeStyle = shoal ? "rgb(0 12 0)" : "rgb(12 0 0)";
      ctx.stroke();
    }
    ctx.fillStyle = shoal ? "rgb(0 120 0)" : "rgb(120 0 0)";
    ctx.fill();
  }
  return { canvas, data: ctx.getImageData(0, 0, wide, high).data, wide, high };
}

export class Water {
  readonly group = new THREE.Group();
  private uniforms = {
    waves: { value: waves() },
    shores: { value: null as THREE.Texture | null },
    span: { value: new THREE.Vector2() },
    time: { value: 0 },
    dark: { value: 0 },
    /** The light of a star shell: where, and how strong. */
    flare: { value: new THREE.Vector3() },
  };
  private plate: THREE.Mesh;

  constructor(catalog: SeaCatalog) {
    const map = shores(catalog);
    const picture = new THREE.CanvasTexture(map.canvas);
    picture.flipY = false;
    this.uniforms.shores.value = picture;
    this.uniforms.span.value.set(catalog.size[0] * KM, catalog.size[1] * KM);
    const m = new THREE.MeshStandardMaterial({ color: "#1c5068", roughness: 0.34, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 spot;")
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed = position; spot = (modelMatrix * vec4(position, 1.0)).xz;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec2 spot; uniform sampler2D waves, shores; uniform vec2 span; uniform float time, dark; uniform vec3 flare;
          vec3 slope;`,
        )
        .replace(
          "#include <color_fragment>",
          `float pixel = length(fwidth(spot));
          mat2 turn = mat2(0.86, 0.5, -0.5, 0.86);
          vec3 swell = texture2D(waves, spot * 0.021 + vec2(time * 0.0016, time * 0.0009)).xyz - 0.5;
          vec3 wave = texture2D(waves, turn * spot * 0.083 - vec2(time * 0.0046, time * 0.002)).xyz - 0.5;
          vec3 chop = texture2D(waves, spot.yx * 0.31 + vec2(time * 0.011, -time * 0.008)).xyz - 0.5;
          vec3 ripple = texture2D(waves, turn * spot * 1.3 - vec2(time * 0.03, time * 0.021)).xyz - 0.5;
          slope = swell * 0.5 + wave * 0.8 + chop * 0.75 + ripple * 0.45 * (1.0 - smoothstep(0.05, 0.3, pixel));
          vec2 near = texture2D(shores, spot / span).rg * step(0.0, spot.x) * step(0.0, spot.y) * step(spot.x, span.x) * step(spot.y, span.y);
          vec3 deep = mix(vec3(0.008, 0.062, 0.1), vec3(0.016, 0.098, 0.138), clamp(0.5 + swell.z * 1.4 + wave.z * 0.6, 0.0, 1.0));
          vec3 shallow = vec3(0.1, 0.38, 0.37);
          float low = smoothstep(0.06, 0.46, near.r) + smoothstep(0.15, 0.85, near.g) * 0.55;
          diffuseColor.rgb = mix(deep, shallow, clamp(low, 0.0, 1.0) * 0.8);
          // White horses, where a crest of one wave meets that of another.
          float crest = chop.z * 0.6 + wave.z * 0.7 + swell.z * 0.5 + ripple.z * 0.25;
          float torn = smoothstep(0.42, 0.62, crest) * (1.0 - smoothstep(0.16, 0.5, pixel));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.86, 0.85), torn * 0.5);
          // Surf along the coast.
          float edge = smoothstep(0.4, 0.47, near.r + chop.z * 0.05 + 0.012 * sin(time * 0.7));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.86, 0.8), edge * 0.55 * (0.4 + smoothstep(-0.1, 0.2, ripple.z + chop.z)));`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // Warm glints on the crests under a star shell.
          float lit = flare.z * exp(-dot(spot - flare.xy, spot - flare.xy) / 26.0);
          totalEmissiveRadiance += vec3(1.0, 0.62, 0.26) * lit * (0.05 + 0.75 * smoothstep(0.12, 0.5, chop.z * 0.7 + wave.z * 0.6 + ripple.z * 0.5));`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `float calm = 1.0 - 0.72 * smoothstep(0.1, 1.2, pixel);
          normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x * calm, 1.0, -slope.y * calm)), 0.0)).xyz);`,
        );
    };
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE, PLATE).rotateX(-Math.PI / 2), m);
    this.plate.receiveShadow = true;
    this.group.add(this.plate, land(catalog, map));
  }
  light(x: number, z: number, power: number) {
    this.uniforms.flare.value.set(x, z, power);
  }
  update(dt: number, x: number, z: number, night: number) {
    this.uniforms.time.value += dt;
    // The moon on small waves would be brighter than any ship.
    (this.plate.material as THREE.MeshStandardMaterial).roughness = 0.34 + night * 0.3;
    this.plate.position.set(x, 0, z);
  }
}

/** Hills over every coast, highest inland. Where they go under the water is the shore. */
function land({ size }: SeaCatalog, map: { data: Uint8ClampedArray; wide: number; high: number }) {
  const CELL = 1.6;
  const [cols, rows] = size.map((n) => Math.ceil(n / CELL));
  const near = (x: number, y: number) => {
    const [px, py] = [Math.min(x * FINE, map.wide - 1) | 0, Math.min(y * FINE, map.high - 1) | 0];
    return map.data[(py * map.wide + px) * 4] / 255;
  };
  /** A little blurred, or the steps of the map would show in the shore. */
  const soft = (x: number, y: number) => {
    let sum = 0;
    for (const [dx, dy] of [
      [0, 0],
      [0.7, 0],
      [-0.7, 0],
      [0, 0.7],
      [0, -0.7],
    ])
      sum += near(Math.max(x + dx, 0), Math.max(y + dy, 0));
    return sum / 5;
  };
  const inland = (x: number, y: number) => {
    let far = 0;
    for (const r of [4, 9, 16]) {
      let all = true;
      for (let a = 0; a < 6.28 && all; a += 0.785)
        all = near(Math.max(x + Math.cos(a) * r, 0), Math.max(y + Math.sin(a) * r, 0)) > 0.45;
      if (all) far = r;
    }
    return far / 16;
  };
  const [at, tint, index]: [number[], number[], number[]] = [[], [], []];
  const [sand, scrub, rock] = ["#c2ab7c", "#7f8358", "#8f7f62"].map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  const ids = new Map<number, number>();
  const corner = (i: number, k: number) => {
    const key = k * (cols + 1) + i;
    const was = ids.get(key);
    if (was !== undefined) return was;
    const [x, y] = [i * CELL, k * CELL];
    const edge = soft(x, y);
    const deep = inland(x, y);
    const hill = rough(x * 0.11 + 7, y * 0.11 + 3, 5);
    const high = (edge - 0.42) * 1.5 + deep * (0.4 + hill * 3.4);
    at.push(x * KM, edge < 0.42 ? (edge - 0.42) * 2 : high, y * KM);
    c.copy(sand).lerp(scrub, THREE.MathUtils.clamp(deep * 1.6 + hill * 0.5 - 0.1, 0, 1));
    c.lerp(rock, THREE.MathUtils.smoothstep(high, 1.3, 2.6));
    tint.push(c.r, c.g, c.b);
    ids.set(key, at.length / 3 - 1);
    return at.length / 3 - 1;
  };
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < cols; i++) {
      const wet = [0, 1].every((a) => [0, 1].every((b) => soft((i + a) * CELL, (k + b) * CELL) < 0.3));
      if (wet) continue;
      const [a, b, d, e] = [corner(i, k), corner(i + 1, k), corner(i, k + 1), corner(i + 1, k + 1)];
      index.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  return mesh;
}
