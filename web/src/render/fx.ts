// Dust, smoke, fire and gun flashes: one pool of soft dots.
import * as THREE from "three";
import { Trails } from "./trails.ts";

const MOST = 5000;
/** `to` is the colour it fades to. `glow` 1 is light, 0 is matter. `fall` pulls it down again. */
const LOOKS = {
  dust: {
    colour: "#d9b98a",
    to: "#d9b98a",
    size: 0.34,
    grow: 2.4,
    alpha: 0.24,
    life: 1.6,
    rise: 0.1,
    glow: 0,
    fall: 0,
  },
  devil: {
    colour: "#d2ab74",
    to: "#d2ab74",
    size: 0.2,
    grow: 1.7,
    alpha: 0.22,
    life: 0.8,
    rise: 0.35,
    glow: 0,
    fall: 0,
  },
  trail: {
    colour: "#d8b886",
    to: "#e0c698",
    size: 0.1,
    grow: 3.4,
    alpha: 0.26,
    life: 1.5,
    rise: 0.07,
    glow: 0,
    fall: 0,
  },
  flash: {
    colour: "#fff0b8",
    to: "#ff9a3c",
    size: 0.26,
    grow: 0.6,
    alpha: 1,
    life: 0.13,
    rise: 0,
    glow: 1,
    fall: 0,
  },
  glow: {
    colour: "#ffb765",
    to: "#c4511c",
    size: 1.5,
    grow: 1.3,
    alpha: 0.3,
    life: 0.32,
    rise: 0,
    glow: 1,
    fall: 0,
  },
  spark: {
    colour: "#fff3c4",
    to: "#ff7a2a",
    size: 0.03,
    grow: 0.5,
    alpha: 1,
    life: 0.35,
    rise: 0.5,
    glow: 1,
    fall: 2.2,
  },
  gun: {
    colour: "#d9d0bd",
    to: "#cbbd9f",
    size: 0.07,
    grow: 3.2,
    alpha: 0.42,
    life: 0.9,
    rise: 0.08,
    glow: 0,
    fall: 0,
  },
  earth: {
    colour: "#38291b",
    to: "#8d6d47",
    size: 0.075,
    grow: 2.1,
    alpha: 0.95,
    life: 0.75,
    rise: 0.8,
    glow: 0,
    fall: 1.9,
  },
  sand: {
    colour: "#c39a63",
    to: "#dcc090",
    size: 0.13,
    grow: 3,
    alpha: 0.6,
    life: 1.3,
    rise: 0.26,
    glow: 0,
    fall: 0.2,
  },
  haze: {
    colour: "#cdb083",
    to: "#dcc8a0",
    size: 0.36,
    grow: 2.6,
    alpha: 0.13,
    life: 5,
    rise: 0.05,
    glow: 0,
    fall: 0,
  },
  // From hot ground.
  vapour: {
    colour: "#f0eee0",
    to: "#e4e2d6",
    size: 0.09,
    grow: 3.6,
    alpha: 0.42,
    life: 3.2,
    rise: 0.15,
    glow: 0,
    fall: 0,
  },
  spray: {
    colour: "#cedeeb",
    to: "#ffffff",
    size: 0.094,
    grow: 2.4,
    alpha: 0.68,
    life: 0.43,
    rise: 0.39,
    glow: 0,
    fall: 2.1,
  },
  splash: {
    colour: "#dfeeea",
    to: "#f2f6ee",
    size: 0.08,
    grow: 2,
    alpha: 0.8,
    life: 0.8,
    rise: 1,
    glow: 0,
    fall: 2.2,
  },
  /** From the chimney of an engine: dark at first, then a long grey plume. */
  coal: {
    colour: "#3b3835",
    to: "#a19c94",
    size: 0.1,
    grow: 5.5,
    alpha: 0.5,
    life: 3.6,
    rise: 0.13,
    glow: 0,
    fall: 0,
  },
  /** From a bird that was in the way. They come down slowly. */
  feather: {
    colour: "#7d6648",
    to: "#a89272",
    size: 0.032,
    grow: 1.15,
    alpha: 0.95,
    life: 1.9,
    rise: 0.34,
    glow: 0,
    fall: 0.24,
  },
  steam: {
    colour: "#f4f3ef",
    to: "#ffffff",
    size: 0.07,
    grow: 4,
    alpha: 0.4,
    life: 1.1,
    rise: 0.07,
    glow: 0,
    fall: 0,
  },
  smoke: {
    colour: "#4a443d",
    to: "#7b7266",
    size: 0.2,
    grow: 3,
    alpha: 0.42,
    life: 3.2,
    rise: 0.32,
    glow: 0,
    fall: 0,
  },
  fire: {
    colour: "#ffd277",
    to: "#d8400f",
    size: 0.1,
    grow: 0.7,
    alpha: 0.9,
    life: 0.45,
    rise: 0.36,
    glow: 0.8,
    fall: 0,
  },
  soot: {
    colour: "#15120f",
    to: "#4b443c",
    size: 0.11,
    grow: 5,
    alpha: 0.62,
    life: 4.2,
    rise: 0.44,
    glow: 0,
    fall: 0,
  },
} as const;
export type Look = keyof typeof LOOKS;
type Puff = {
  look: (typeof LOOKS)[Look];
  life: number;
  last: number;
  scale: number;
  x: number;
  y: number;
  z: number;
  /** Which lump of the noise it wears, for all its life. */
  odd: number;
  vx: number;
  vy: number;
  vz: number;
};
const TINTS = Object.fromEntries(
  Object.values(LOOKS).flatMap((l) => [l.colour, l.to].map((c) => [c, new THREE.Color(c)])),
);

export class Fx {
  readonly points: THREE.Points;
  readonly trails = new Trails();
  /** Somebody who wants to know of every heavy blow, and how heavy it was. */
  thump: (x: number, z: number, power: number) => void = () => {};
  private puffs: Puff[] = [];
  private next = 0;
  private g = new THREE.BufferGeometry();
  private uniforms = { zoom: { value: 1 } };

  constructor() {
    this.g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOST * 3), 3));
    this.g.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(MOST * 4), 4));
    this.g.setAttribute("size", new THREE.BufferAttribute(new Float32Array(MOST * 3), 3));
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      // Light adds to what is behind it and smoke covers it, both in one pass.
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 tint; attribute vec3 size; uniform float zoom; varying vec4 c; varying float odd; varying float glow;
        void main() { odd = size.z; c = tint; glow = size.y; vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(size.x * zoom / -p.z, 1.5); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec4 c; varying float odd; varying float glow;
        float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec2 at = gl_PointCoord - 0.5; float d = length(at) * 2.0;
        float lump = n(gl_PointCoord * 3.5 + odd);
        d += (lump - 0.4) * 0.8 * (1.0 - glow * 0.7);
        float a = c.a * smoothstep(1.0, 0.1, d); if (a < 0.01) discard;
        // Lit from the upper left, so smoke looks round.
        float lit = 1.0 + (dot(at, vec2(-0.7, -0.7)) * 0.7 + (lump - 0.5) * 0.25) * (1.0 - glow);
        gl_FragColor = vec4(c.rgb * lit, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - glow)); }`,
    });
    this.points = new THREE.Points(this.g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  /** The share of smoke and dust that is drawn. */
  share = 1;
  /** `push` is a speed of its own, along the ground. */
  add(look: Look, x: number, y: number, z: number, scale = 1, push: [number, number] = [0, 0]) {
    const l = LOOKS[look];
    // Flashes and fire are news. Smoke is only smoke.
    if (this.share < 1 && !l.glow && look !== "splash" && Math.random() > this.share) return;
    const life = l.life * (0.7 + Math.random() * 0.6);
    const big = Math.max(scale, 1);
    const p = (this.puffs[this.next] ??= {} as Puff);
    p.look = l;
    p.life = p.last = life;
    p.scale = scale;
    p.odd = Math.random() * 40;
    [p.x, p.y, p.z] = [x, y, z];
    p.vx = (Math.random() - 0.4) * 0.2 * big + push[0];
    p.vy = l.rise * (0.6 + Math.random() * 0.8) * big;
    p.vz = (Math.random() - 0.5) * 0.2 * big + push[1];
    this.next = (this.next + 1) % MOST;
  }
  /** Another war begins, and nothing of the last one burns on. */
  reset() {
    for (const p of this.puffs) p.life = 0;
  }
  /** Puffs are sized in pixels, so they have to know the lens and how high its picture is. The answer undoes it. */
  aim(lens: THREE.PerspectiveCamera, height: number) {
    const { zoom } = this.uniforms;
    const was = zoom.value;
    zoom.value = height / (2 * Math.tan((lens.fov * Math.PI) / 360));
    return () => void (zoom.value = was);
  }
  /** `wind` pushes everything along the ground. */
  update(dt: number, height: number, lens: THREE.PerspectiveCamera, wind: number) {
    this.trails.done();
    this.aim(lens, height);
    const [pos, tint, size] = ["position", "tint", "size"].map(
      (n) => this.g.getAttribute(n) as THREE.BufferAttribute,
    );
    const slow = Math.exp(-dt * 1.4);
    let n = 0;
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const t = 1 - Math.max(p.life, 0) / p.last;
      const l = p.look;
      p.vx *= slow;
      p.vz *= slow;
      p.vy -= l.fall * dt * Math.max(p.scale, 1);
      p.x += (p.vx + wind * Math.min(t * 3, 1)) * dt;
      p.y = Math.max(p.y + p.vy * dt, 0.01);
      p.z += p.vz * dt;
      const [a, b] = [TINTS[l.colour], TINTS[l.to]];
      const fade = 1 - t;
      pos.setXYZ(n, p.x, p.y, p.z);
      tint.setXYZW(
        n,
        a.r + (b.r - a.r) * t,
        a.g + (b.g - a.g) * t,
        a.b + (b.b - a.b) * t,
        l.alpha * fade * Math.min(t * 12 + 0.3, 1),
      );
      size.setXYZ(n++, l.size * p.scale * (1 + (l.grow - 1) * (1 - fade * fade)), l.glow, p.odd);
    }
    this.g.setDrawRange(0, n);
    if (!n) return;
    for (const a of [pos, tint, size]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
