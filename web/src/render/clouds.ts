// Thin clouds that drift over the map, right above the shadows they throw. They are marched through in one
// flat box. Counters, lines and labels are drawn after them, the middle of the view stays clear, and close to
// the ground there are none.
import * as THREE from "three";
import type { Camera } from "./camera.ts";
import { ZONE } from "./front.ts";
import type { SkyMap } from "./front.ts";
import { dice } from "./noise.ts";

const [LOW, HIGH] = [3.2, 5.0];
/** Camera distance at which the first ones show, and at which all do. */
const [FIRST, FULL] = [16, 38];
const THICKEST = 0.62;
/** Cells across the noise, which repeats. */
const CELLS = 32;
/** Steps through the cloud, and how many are enough when the whole map is in view. */
const STEPS = 9;
const [FEW, WHOLE] = [6, 60];

const VERTEX = `varying vec3 at;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const COVER = `
float coverAt(vec2 g,float time) {
  return grain(g * 0.16 - vec2(time * 0.05, time * 0.012)) * 0.65 + grain(g * 0.45 - vec2(time * 0.07, 0.0)) * 0.35;
}`;
const FRAGMENT = `precision highp sampler3D;
uniform sampler2D dots; uniform sampler3D puffs;
uniform float time, strength, steps; uniform vec3 rain; uniform vec2 size, screen; uniform vec3 sun, light, glow, low;
varying vec3 at;
const float LOW = ${LOW.toFixed(2)}, HIGH = ${HIGH.toFixed(2)};
${ZONE}
float grain(vec2 p) { return texture2D(dots, p / 64.0).r; }
${COVER}
float body(vec3 p, float wet) {
  // The same drift as the shadows on the ground.
  vec2 g = p.xz - sun.xz / sun.y * p.y;
  float cover = coverAt(g,time);
  float h = (p.y - LOW) / (HIGH - LOW);
  float dome = smoothstep(0.0, 0.18, h) * (1.0 - smoothstep(0.35, 1.0, h));
  float shape = smoothstep(0.52 - wet * 0.15, 0.82 - wet * 0.1, cover) * dome;
  if (shape <= 0.0) return 0.0;
  vec3 q = p * vec3(0.045, 0.06, 0.045) - vec3(time * 0.004, 0.0, 0.0);
  float torn = texture(puffs, q * 1.7).r * 0.6 + texture(puffs, q * 4.3).r * 0.4;
  // Thin at the edge and thick in the middle, or a cloud looks cut out of paper.
  float d = clamp(shape * 1.6 - torn * 0.62, 0.0, 1.0);
  return d * d * (3.0 - 2.0 * d);
}
void main() {
  vec3 dir = normalize(at - cameraPosition);
  if (dir.y > -0.02) discard;
  vec2 mid = gl_FragCoord.xy / screen - 0.5;
  float clear = mix(0.22, 1.0, smoothstep(0.2, 0.56, length(mid * vec2(1.0, 1.15))));
  float power = strength * clear;
  if (power < 0.01) discard;
  float leap = (HIGH - LOW) / -dir.y / steps;
  // Uneven starts hide the steps.
  float start = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
  float through = 1.0, bright = 0.0, damp = 0.0;
  for (int i = 0; i < ${STEPS}; i++) {
    if (float(i) >= steps) break;
    vec3 p = at + dir * leap * (float(i) + start);
    float edge = smoothstep(0.0, 3.0, min(min(p.x, p.z), min(size.x - p.x, size.y - p.z)));
    float wet = rain.x > 0.0 ? wetAt(rain, p.xz, time) : 0.0;
    float d = body(p, wet) * edge;
    if (d < 0.01) continue;
    float shade = exp(-body(p + light * 0.4, wet) * 0.9);
    float stop = exp(-d * leap * 1.0);
    damp += through * (1.0 - stop) * wet;
    bright += through * (1.0 - stop) * shade;
    through *= stop;
  }
  float a = 1.0 - through;
  if (a < 0.004) discard;
  vec3 colour = mix(low * 0.78, low * 0.45 + glow * 0.62, smoothstep(0.35, 0.95, bright / a)) * mix(1.0, 0.6, damp / a);
  gl_FragColor = vec4(colour, a * power);
  #include <colorspace_fragment>
}`;

/** Soft blobs in a cube that repeats in every direction. */
export function puffs() {
  const roll = dice(41);
  const points = Array.from({ length: 90 }, () => [roll(), roll(), roll()]);
  const data = new Uint8Array(CELLS ** 3);
  const wrap = (d: number) => Math.min(Math.abs(d), 1 - Math.abs(d));
  for (let i = 0; i < data.length; i++) {
    const [x, y, z] = [i % CELLS, Math.floor(i / CELLS) % CELLS, Math.floor(i / CELLS / CELLS)].map(
      (v) => v / CELLS,
    );
    let least = 1;
    for (const [a, b, c] of points)
      least = Math.min(least, wrap(x - a) ** 2 + wrap(y - b) ** 2 + wrap(z - c) ** 2);
    data[i] = Math.min(Math.sqrt(least) * 4.6, 1) * 255;
  }
  const texture = new THREE.Data3DTexture(data, CELLS, CELLS, CELLS);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export class Clouds {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private strength = 0;

  constructor(ground: SkyMap, soft: THREE.Data3DTexture) {
    const { width, depth } = ground;
    const material = new THREE.ShaderMaterial({
      defines: ground.ocean ? { OCEAN: 1 } : {},
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        dots: { value: ground.dots },
        puffs: { value: soft },
        time: ground.uniforms.time,
        strength: { value: 0 },
        steps: { value: STEPS },
        rain: ground.uniforms.shower,
        falls: ground.uniforms.falls,
        land: ground.uniforms.size,
        size: { value: new THREE.Vector2(width, depth) },
        screen: { value: new THREE.Vector2(1, 1) },
        light: { value: new THREE.Vector3(0, 1, 0) },
        glow: { value: new THREE.Color() },
        low: { value: new THREE.Color() },
        sun: { value: new THREE.Vector3(-38, 46, -30).normalize() },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(width / 2, HIGH, depth / 2);
    // After the land, the models and the smoke, before lines (8) and counters (9).
    this.mesh.renderOrder = 7;
  }
  /** For a picture of another size than the window. */
  screen(wide: number, high: number) {
    this.mesh.material.uniforms.screen.value.set(wide, high);
  }
  update(dt: number, camera: Camera, renderer: THREE.WebGLRenderer) {
    const { uniforms } = this.mesh.material;
    const want = THREE.MathUtils.smoothstep(camera.distance, FIRST, FULL) * THICKEST;
    const k = 1 - Math.exp(-dt * 3);
    this.strength += (want - this.strength) * k;
    uniforms.strength.value = this.strength;
    uniforms.steps.value = camera.distance > WHOLE ? FEW : STEPS;
    renderer.getDrawingBufferSize(uniforms.screen.value);
    this.mesh.visible = this.strength > 0.01;
  }
}
