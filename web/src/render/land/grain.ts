// Small textures that repeat: soil, stones, rock, and their slopes. They fade by themselves from afar.
import * as THREE from "three";
import type { Green } from "../../data/look.ts";
import { Easel } from "./bake.ts";

const SIZE = 512;
/** The same for woods and fields, and crowns along that. */
const BIG = 1536;
export const CELLS = 64;

const TILED = /* glsl */ `
precision highp float;
precision highp int;
const float SIZE = ${SIZE}.0;
uvec2 mixed(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  return v ^ (v >> 16u);
}
vec2 hash(ivec2 p, int wrap) { return vec2(mixed(uvec2(((p % wrap) + wrap) % wrap + wrap * 91))) / 4294967295.0; }
/** Soft noise, 0 to 1, that repeats after \`wrap\` steps. */
float soft(vec2 uv, int wrap) {
  vec2 p = uv * float(wrap);
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i, wrap).x, hash(i + ivec2(1, 0), wrap).x, f.x),
    mix(hash(i + ivec2(0, 1), wrap).x, hash(i + ivec2(1, 1), wrap).x, f.x), f.y);
}
float cloud(vec2 uv, int wrap) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 5; i++) { sum += soft(uv, wrap) * size; wrap *= 2; size *= 0.5; }
  return sum / 0.97;
}
/** Round stones, higher in the middle. */
float stones(vec2 uv, int wrap, float share) {
  vec2 p = uv * float(wrap);
  ivec2 i = ivec2(floor(p));
  float top = 0.0;
  for (int k = 0; k < 9; k++) {
    ivec2 o = ivec2(k % 3, k / 3) - 1;
    vec2 h = hash(i + o, wrap), e = hash(i + o + 7, wrap);
    if (e.x > share) continue;
    vec2 to = p - vec2(i + o) - 0.5 - (h - 0.5) * 0.6;
    float turn = e.y * 6.28;
    to = vec2(cos(turn) * to.x + sin(turn) * to.y, (cos(turn) * to.y - sin(turn) * to.x) * 1.5);
    float r = 0.16 + 0.26 * h.y;
    top = max(top, smoothstep(0.0, 0.6, 1.0 - length(to) / r) * r * 2.2);
  }
  return top;
}
/** Cracks between slabs. */
float slabs(vec2 uv, int wrap) {
  vec2 bend = vec2(cloud(uv, 8), cloud(uv + 0.37, 8)) - 0.5;
  vec2 p = uv * float(wrap) + bend * 3.0;
  ivec2 i = ivec2(floor(p));
  float one = 9.0, two = 9.0;
  for (int k = 0; k < 9; k++) {
    ivec2 o = ivec2(k % 3, k / 3) - 1;
    float d = length(vec2(i + o) + hash(i + o, wrap) - p);
    if (d < one) { two = one; one = d; } else two = min(two, d);
  }
  return smoothstep(0.0, 0.28, two - one);
}
float soil(vec2 uv) { return cloud(uv, 16); }
float gravel(vec2 uv) { return max(stones(uv, 40, 0.4), max(stones(uv, 19, 0.16) * 1.2, stones(uv, 84, 0.45) * 0.6)); }
float rock(vec2 uv) { return slabs(uv, 11) * 0.5 + slabs(uv, 29) * 0.2 + cloud(uv + 0.2, 12) * 0.5; }
`;
/** Soil, stones, rock, and broad blotches. */
const TINTS = `${TILED}
layout(location = 0) out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / SIZE;
  float broad = 0.0, size = 0.5; int wrap = 4;
  for (int i = 0; i < 4; i++) { broad += soft(uv + 0.6, wrap) * size; wrap *= 2; size *= 0.5; }
  o = vec4(soil(uv), min(gravel(uv), 1.0), rock(uv) / 1.2, clamp((broad / 0.94 - 0.5) * 1.6 + 0.5, 0.0, 1.0));
}`;
/** The slopes of soil with stones, and of rock. Half is level. */
const SLOPES = `${TILED}
layout(location = 0) out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / SIZE;
  const vec2 E = vec2(1.0 / SIZE, 0.0);
  float s = soil(uv) * 0.6 + gravel(uv) * 0.5, r = rock(uv);
  vec2 a = vec2(soil(uv + E) * 0.6 + gravel(uv + E) * 0.5, soil(uv + E.yx) * 0.6 + gravel(uv + E.yx) * 0.5) - s;
  vec2 b = vec2(rock(uv + E), rock(uv + E.yx)) - r;
  o = clamp(vec4(a, b) * 4.0 + 0.5, 0.0, 1.0);
}`;
/** Plain noise with 64 cells across, for clouds and blown sand. Then the slopes of water, where half is level. */
const DOTS = `${TILED}
layout(location = 0) out vec4 o;
float water(vec2 uv) { float a = cloud(uv, 7), b = cloud(uv + 0.43, 11); return 1.0 - abs(a - 0.5) * 2.2 - abs(b - 0.5); }
void main() {
  vec2 uv = gl_FragCoord.xy / SIZE;
  const vec2 E = vec2(2.0 / SIZE, 0.0);
  float w = water(uv);
  o = vec4(soft(uv, 64), clamp(vec2(water(uv + E), water(uv + E.yx)) * 5.0 - w * 5.0 + 0.5, 0.0, 1.0), w);
}`;

/** The crowns of a closed wood from above: their slopes, where half is level, how high, and a chance for each. */
const CROWNS = `${TILED.replace(`SIZE = ${SIZE}`, `SIZE = ${BIG}`)}
layout(location = 0) out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / SIZE, p = uv * ${CELLS}.0;
  ivec2 i = ivec2(floor(p));
  float top = 0.0, luck = 0.5;
  vec2 lean = vec2(0.0);
  for (int k = 0; k < 25; k++) {
    ivec2 c = i + ivec2(k % 5, k / 5) - 2;
    vec2 h = hash(c, ${CELLS}), e = hash(c + 9, ${CELLS});
    vec2 to = p - vec2(c) - 0.5 - (h - 0.5) * 0.9;
    float turn = atan(to.y, to.x), r = (0.62 + 0.5 * e.x * e.x) * (1.0 + 0.1 * sin(turn * 5.0 + e.y * 20.0) + 0.06 * sin(turn * 9.0 + h.x * 30.0));
    float d = length(to) / r;
    if (d >= 1.0) continue;
    float dome = sqrt(1.0 - d * d) * (0.7 + 0.45 * e.x);
    if (dome > top) { top = dome; luck = e.y; lean = to / r * (0.6 + 0.6 * d); }
  }
  float leaf = cloud(uv, 240) - 0.5;
  vec2 bump = vec2(cloud(uv + vec2(0.0016, 0.0), 240), cloud(uv + vec2(0.0, 0.0016), 240)) - 0.5 - leaf;
  o = vec4(clamp(lean * 0.4 - bump * 0.9 + 0.5, 0.0, 1.0), clamp(top * (0.9 + leaf * 0.7), 0.0, 1.0), luck);
}`;
/** Hexes that the edge of a field is measured over. */
export const HEDGE = 0.1;
/** Fields in blocks: a chance for each field, how far its edge is, a chance for its block, and another for the field. */
const PLOTS = `${TILED.replace(`SIZE = ${SIZE}`, `SIZE = ${BIG}`)}
layout(location = 0) out vec4 o;
uniform float wide, across, along, turned, bent;
uniform int blocks;
void main() {
  vec2 uv = gl_FragCoord.xy / SIZE;
  vec2 p = uv * float(blocks) + (vec2(cloud(uv, blocks * 2), cloud(uv + 0.37, blocks * 2)) - 0.5) * bent;
  ivec2 i = ivec2(floor(p));
  vec2 one = vec2(9.0), chance = vec2(0.0);
  float best = 9.0;
  ivec2 cell = i;
  for (int k = 0; k < 9; k++) {
    ivec2 c = i + ivec2(k % 3, k / 3) - 1;
    vec2 to = vec2(c) + 0.2 + 0.6 * hash(c, blocks) - p;
    if (dot(to, to) < best) { best = dot(to, to); one = to; cell = c; }
  }
  float edge = 9.0;
  for (int k = 0; k < 25; k++) {
    ivec2 c = cell + ivec2(k % 5, k / 5) - 2;
    if (c == cell) continue;
    vec2 to = vec2(c) + 0.2 + 0.6 * hash(c, blocks) - p;
    edge = min(edge, dot(0.5 * (one + to), normalize(to - one)));
  }
  chance = hash(cell + 3, blocks);
  float turn = 0.34 + (chance.x - 0.5) * 3.1416 * turned;
  vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * -one;
  vec2 share = vec2(across, along) * (0.75 + 0.6 * chance.y);
  float u = q.x * share.x + chance.x * 7.0, strip = floor(u);
  float v = q.y * share.y + fract(sin(strip * 91.7 + chance.y * 40.0) * 437.5) * 0.7;
  vec2 inside = min(fract(vec2(u, v)), 1.0 - fract(vec2(u, v))) / share;
  edge = min(edge, min(inside.x, inside.y)) * wide / float(blocks);
  vec2 h = fract(sin(vec2(strip * 12.9 + floor(v) * 78.2 + chance.x * 311.0, strip * 39.3 + floor(v) * 11.1 + chance.y * 173.0)) * 43758.5);
  o = vec4(h.x, clamp(edge / ${HEDGE.toFixed(2)}, 0.0, 1.0), chance.x, h.y);
}`;

/** Crowns and fields in one picture with two layers, because a shader may only have sixteen pictures. */
function growth(easel: Easel, plots: Record<string, { value: unknown }>) {
  const t = new THREE.WebGLArrayRenderTarget(BIG, BIG, 2, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    anisotropy: 8,
    depthBuffer: false,
  });
  easel.paint(t, CROWNS, {}, 0);
  return easel.paint(t, PLOTS, plots, 1).texture;
}

/** Points along the picture of the fields that the page itself can read. */
const READ = 768;
/** How far a spot is from the edge of its field, in hexes, and no more than `HEDGE`. For what is planted there. */
function edges(easel: Easel, plots: Record<string, { value: unknown }>, wide: number) {
  const t = new THREE.WebGLRenderTarget(READ, READ, { type: THREE.FloatType, depthBuffer: false });
  const data = easel.read(easel.paint(t, PLOTS.replace(`SIZE = ${BIG}`, `SIZE = ${READ}`), plots));
  t.dispose();
  const wrap = (v: number) => ((Math.floor((v / wide) * READ) % READ) + READ) % READ;
  return (x: number, z: number) => data[(wrap(z) * READ + wrap(x)) * 4 + 1] * HEDGE;
}

/** The shaders that `grain` uses. */
export const graining = (green: boolean) => [TINTS, SLOPES, DOTS, ...(green ? [CROWNS, PLOTS] : [])];
function tile(easel: Easel, shader: string) {
  const t = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 8,
    depthBuffer: false,
  });
  return easel.paint(t, shader, {}).texture;
}
export const skyDots = (renderer: THREE.WebGLRenderer) => tile(new Easel(renderer), DOTS);
export function grain(renderer: THREE.WebGLRenderer, green: Green | undefined) {
  const easel = new Easel(renderer);
  const make = (shader: string) => tile(easel, shader);
  const plots = green && Object.fromEntries(Object.entries(green.plots).map(([k, value]) => [k, { value }]));
  return {
    tints: make(TINTS),
    slopes: make(SLOPES),
    dots: make(DOTS),
    growth: plots && growth(easel, plots),
    edge: plots && green.hedges ? edges(easel, plots, green.plots.wide) : undefined,
  };
}
