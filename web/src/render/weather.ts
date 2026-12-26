// Blown sand, dust storms, rain and snow. Every speck is worked out on the GPU inside a box that follows the
// view, so the cost is the same wherever the camera is.
import * as THREE from "three";
import type { Camera } from "./camera.ts";
import type { Fx } from "./fx.ts";
import { ZONE, type SkyMap } from "./front.ts";

const SPECKS = 9000;
const VEILS = 90;
/** Dust devils wandering near the view on a clear day. */
const DEVILS = 3;
/** `snow` is whether what falls is frozen. */
export type Air = { sand: number; rain: number; heat: number; snow: boolean };

/** 1 over the map and 0 over the table. It asks what lies behind a speck, since high ones seem further out. */
const INDOORS = `
uniform vec2 map;
float outside(vec3 p, float soft) {
  vec3 ray = p - cameraPosition;
  vec2 at = cameraPosition.xz + ray.xz * (cameraPosition.y / max(-ray.y, 0.001));
  vec2 in_ = min(at, map - at);
  return smoothstep(0.0, soft, min(in_.x, in_.y));
}
${ZONE}`;
const SPECK = `${INDOORS}
attribute vec4 seed; attribute vec2 corner;
uniform vec3 centre; uniform vec2 wind; uniform float time, reach, sand, rain, snow, scale; uniform vec3 dusty, rainy;
varying vec4 c; varying vec2 uvc;
float wrap(float v, float mid, float half_) { return mod(v - mid + half_, half_ * 2.0) - half_ + mid; }
void main() {
  // Some seeds are rain and the rest are sand, as many of each as the weather asks for.
  float wet = step(seed.w, rain);
  float share = mix(sand, 1.0, wet);
  float on = max(wet, step(seed.w, sand));
  vec3 speed = mix(vec3(wind.x, 0.0, wind.y) * (0.7 + seed.y * 0.9), mix(vec3(wind.x * 0.35, -11.0, wind.y * 0.35), vec3(wind.x * 0.4, -0.9 - 0.6 * seed.y, wind.y * 0.4), snow), wet) * scale;
  float flake = wet * snow;
  float tall = mix(1.2 + 2.5 * sand, 5.0, wet) * scale;
  vec3 p = seed.xyz * vec3(37.0, 1.0, 53.0) * reach + speed * time;
  p.x = wrap(p.x, centre.x, reach); p.z = wrap(p.z, centre.z, reach);
  p.xz += flake * 0.16 * scale * sin(time * vec2(0.9, 0.7) + seed.xz * 60.0);
  // Each kind stays where it is on the map. Elsewhere there is a little blown sand.
  float dry = seed.w < 0.06 ? 1.0 : zone(dusty, p.xz, time) / max(dusty.x, 0.01);
  on *= step(0.5 * fract(seed.w * 91.0) + 0.25, mix(dry, max(wetAt(rainy, p.xz, time) / max(rainy.x, 0.01), snow), wet));
  p.y = mix(pow(seed.y, 2.2) * tall + 0.05, mod(seed.y * tall + speed.y * time, tall), wet);
  p.y += (1.0 - wet) * sin(time * 2.0 + seed.x * 60.0) * 0.05 * scale;
  vec4 a = viewMatrix * vec4(p, 1.0);
  vec3 along = normalize((viewMatrix * vec4(normalize(speed + vec3(1e-4)), 0.0)).xyz);
  vec2 dir = normalize(along.xy + vec2(1e-4)), side = vec2(-dir.y, dir.x);
  // Measured on the screen, so that weather looks the same from every height: thin, and never a rod before the lens.
  float deep = -a.z;
  float size = mix(0.00042 + seed.x * 0.0005, 0.00042, wet) * deep;
  float len = mix((0.0025 + 0.006 * sand) * (0.4 + 1.2 * fract(seed.y * 23.0)), 0.0085 + 0.008 * fract(seed.x * 17.0), wet) * deep;
  // A flake is as long as it is wide.
  size = mix(size, (0.0032 + 0.004 * seed.x * seed.x) * deep, flake);
  len = mix(len, size, flake);
  a.xy += dir * corner.y * len + side * corner.x * size;
  c = mix(vec4(0.98, 0.84, 0.6, (0.12 + 0.3 * fract(seed.x * 29.0)) * (0.7 + 0.4 * share)), mix(vec4(0.8, 0.87, 0.93, 0.55), vec4(0.97, 0.98, 1.0, 0.95), snow), wet);
  c.a *= outside(p, 0.6) * smoothstep(0.35, 0.6, deep / reach);
  // Drops further down are fainter, which gives the rain depth.
  c.a *= mix(1.0, 0.55 + 0.45 * fract(seed.x * 17.0), wet);
  uvc = corner;
  gl_Position = on > 0.5 ? projectionMatrix * a : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SPECK_PAINT = `varying vec4 c; varying vec2 uvc;
void main() { gl_FragColor = vec4(c.rgb, c.a * (1.0 - abs(uvc.y)) * (1.0 - abs(uvc.x)));
#include <colorspace_fragment>
}`;
const VEIL = `${INDOORS}
attribute vec4 seed; attribute vec2 corner;
uniform vec3 centre; uniform vec2 wind; uniform float time, reach, sand, scale; uniform vec3 dusty;
varying float a; varying vec2 uvc; varying float turn;
void main() {
  vec3 p = vec3(seed.x * 37.0 * reach + wind.x * time * (0.35 + seed.w * 0.3) * scale, 0.0, seed.z * 53.0 * reach + wind.y * time * 0.5 * scale);
  p.x = mod(p.x - centre.x + reach, reach * 2.0) - reach; p.z = mod(p.z - centre.z + reach, reach * 2.0) - reach;
  // Fades at the edge of the box, so no veil pops in.
  float edge = 1.0 - smoothstep(0.65, 1.0, max(abs(p.x), abs(p.z)) / reach);
  p += vec3(centre.x, (0.25 + seed.y * 0.9) * scale, centre.z);
  edge *= outside(p + vec3(-2.5, 0.0, 0.0) * scale, 2.0) * outside(p + vec3(2.5, 0.0, 0.0) * scale, 2.0);
  vec4 v = viewMatrix * vec4(p, 1.0);
  v.xy += corner * vec2(3.6, 1.7) * (0.7 + seed.w) * scale;
  a = edge * mix(0.06, sand, zone(dusty, p.xz, time)) * (0.14 + 0.16 * seed.y);
  uvc = corner; turn = seed.w * 40.0;
  gl_Position = projectionMatrix * v;
}`;
const VEIL_PAINT = `varying float a; varying vec2 uvc; varying float turn; uniform float time;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float round_ = smoothstep(1.0, 0.0, length(uvc));
  float body = n(uvc * vec2(1.6, 2.6) + turn - time * vec2(0.35, 0.0)) * 0.6 + n(uvc * vec2(4.0, 6.0) + turn - time * vec2(0.7, 0.1)) * 0.4;
  float alpha = a * round_ * smoothstep(0.2, 0.75, body);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(0.86, 0.66, 0.4, alpha);
  #include <colorspace_fragment>
}`;

export class Weather {
  readonly group = new THREE.Group();
  private fx: Fx;
  private ground: SkyMap;
  private blown = 0;
  private devils = Array.from({ length: DEVILS }, () => ({
    x: 0,
    z: 0,
    left: 0,
    due: 0,
    wait: Math.random() * 8,
  }));
  private uniforms = {
    centre: { value: new THREE.Vector3() },
    map: { value: new THREE.Vector2() },
    /** Which way the wind blows, and how hard. */
    wind: { value: new THREE.Vector2(3.2, 0.7) },
    time: { value: 0 },
    reach: { value: 20 },
    /** Bigger specks from further away, so they stay visible. */
    scale: { value: 1 },
    sand: { value: 0 },
    rain: { value: 0 },
    snow: { value: 0 },
    falls: { value: null as THREE.Texture | null },
    land: { value: new THREE.Vector2() },
    dusty: { value: new THREE.Vector3() },
    rainy: { value: new THREE.Vector3() },
  };

  constructor(fx: Fx, ground: SkyMap) {
    [this.fx, this.ground] = [fx, ground];
    this.uniforms.dusty = ground.uniforms.storm;
    this.uniforms.falls = ground.uniforms.falls;
    this.uniforms.land = ground.uniforms.size;
    this.uniforms.rainy = ground.uniforms.shower;
    this.uniforms.map.value.set(ground.width, ground.depth);
    this.group.add(this.sheet(SPECKS, SPECK, SPECK_PAINT, 7));
    if (!ground.ocean) this.group.add(this.sheet(VEILS, VEIL, VEIL_PAINT, 6));
  }
  private sheet(count: number, vertexShader: string, fragmentShader: string, order: number) {
    const g = new THREE.InstancedBufferGeometry();
    const corners = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
    g.setAttribute("corner", new THREE.BufferAttribute(corners, 2));
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = Float32Array.from({ length: count * 4 }, () => Math.random());
    g.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 4));
    g.instanceCount = count;
    const { uniforms } = this;
    const m = new THREE.ShaderMaterial({
      uniforms,
      defines: this.ground.ocean ? { OCEAN: 1 } : {},
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    return mesh;
  }

  update(dt: number, camera: Camera, want: Air, running: boolean) {
    const u = this.uniforms;
    const k = 1 - Math.exp(-dt * 0.9);
    if (this.ground.ocean) this.blown = this.ground.uniforms.time.value;
    else this.blown += dt * (0.75 + 0.25 * Math.sin(u.time.value * 0.31));
    u.time.value = this.blown;
    u.sand.value += (want.sand - u.sand.value) * k;
    u.rain.value += (want.rain - u.rain.value) * k;
    u.snow.value = want.snow ? 1 : 0;
    this.about(camera.target, camera.distance);
    // In a pause the smoke stands still, and more of it would pile up.
    if (running) this.wander(dt, camera, want);
  }
  /** Where it is seen from. In steps, or every flake would jump about while the camera zooms. */
  about({ x, z }: { x: number; z: number }, distance: number) {
    const u = this.uniforms;
    const far = 1.25 ** Math.ceil(Math.log(distance) / Math.log(1.25));
    u.centre.value.set(x, 0, z);
    u.reach.value = far * 0.75 + 3;
    u.scale.value = 0.5 + far / 26;
  }
  /** Small spinning columns of dust. They like it hot and die in the rain. */
  private wander(dt: number, camera: Camera, want: Air) {
    if (camera.distance > 45 || want.rain > 0 || !want.sand || !this.group.visible) return;
    for (const d of this.devils) {
      if (d.left <= 0) {
        if ((d.wait -= dt) > 0) continue;
        d.wait = 6 + Math.random() * 16 * (1.4 - want.heat);
        d.x = camera.target.x + (Math.random() - 0.5) * camera.distance * 0.9;
        d.z = camera.target.z + (Math.random() - 0.5) * camera.distance * 0.6;
        if (this.ground.height(d.x, d.z) > 0.02) d.left = 7 + Math.random() * 6;
        continue;
      }
      d.left -= dt;
      d.x += dt * 0.55;
      d.z += dt * Math.sin(d.left) * 0.3;
      const y = this.ground.height(d.x, d.z);
      if (y < 0.02) d.left = 0;
      const turn = d.left * 9;
      // As many a second at any frame rate.
      for (d.due += dt * 120; d.due >= 1; d.due--) {
        const up = Math.random();
        const wide = 0.04 + up * 0.2;
        this.fx.add(
          "devil",
          d.x + Math.cos(turn + up * 7) * wide,
          y + up * 1.1,
          d.z + Math.sin(turn + up * 7) * wide,
          0.5 + up,
        );
      }
    }
  }
}
