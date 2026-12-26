// A sandstorm or a belt of rain as a thing on the map: a wall of dust that rolls along the ground, or shafts of rain
// under dark cloud, over the third that it covers. Both are marched through like the clouds.
import * as THREE from "three";
import type { Camera } from "./camera.ts";
import type { Ground } from "./ground.ts";

export type SkyMap = Pick<Ground, "width" | "depth" | "dots" | "height"> & {
  uniforms: Pick<Ground["uniforms"], "storm" | "shower" | "falls" | "size" | "time">;
  ocean?: boolean;
};

const TOP = 4.4;
const STEPS = 12;
/** Camera distance at which it thins out for the specks of weather.ts, and at which all of it shows. */
const [CLOSE, FULL] = [10, 34];

/** 1 where a kind of weather is, 0 outside it, with an uneven edge that drifts. `sky` is strength, from and to. */
export const ZONE = `
uniform sampler2D falls; uniform vec2 land;
float zone(vec3 sky, vec2 p, float time) {
  #ifdef OCEAN
  p.x=mod(p.x+p.y*.37-time*.36,96.);
  #endif
  float x = p.x + sin(p.y * 0.31 + time * 0.05) * 1.6 + sin(p.y * 0.83 - time * 0.09) * 0.9;
  return sky.x * smoothstep(sky.y - 3.0, sky.y + 3.0, x) * (1.0 - smoothstep(sky.z - 3.0, sky.z + 3.0, x));
}
/** Rain where rainfall.ts lets it fall. */
float wetAt(vec3 sky, vec2 p, float time) {
  float here = texture2D(falls, vec2((p.x + 0.5) / land.x, (p.y + 0.4330127) / land.y)).r;
  return zone(sky, p, time) * smoothstep(0.1, 0.8, here);
}`;
const VERTEX = `varying vec3 at;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAGMENT = `precision highp sampler3D;
uniform sampler2D dots; uniform sampler3D puffs;
uniform vec3 dust, rain, light, glow, low; uniform vec2 size, screen; uniform float time, far;
varying vec3 at;
const float TOP = ${TOP.toFixed(2)};
${ZONE}
float grain(vec2 p) { return texture2D(dots, p / 64.0).r; }
/** How thick the dust is: rolls of it, highest along the front. */
float sand(vec3 p, float z) {
  vec2 q = p.xz - vec2(time * 0.55, time * 0.1);
  float wall = smoothstep(0.1, 0.45, z) * (1.0 - smoothstep(0.6, 1.0, z));
  float tall = TOP * (0.2 + 0.42 * smoothstep(0.35, 0.65, grain(q * 0.26)) + 0.38 * wall);
  float base = 1.0 - smoothstep(tall * 0.45, tall, p.y);
  if (base <= 0.0) return 0.0;
  vec3 r = vec3(q.x * 0.1, p.y * 0.17 - time * 0.012, q.y * 0.1);
  float torn = texture(puffs, r).r * 0.55 + texture(puffs, r * 2.6 + 0.3).r * 0.45;
  return clamp(base * 1.7 - torn * 1.5, 0.0, 1.0) * smoothstep(0.02, 0.4, z);
}
/** How thick the rain is. Everything along one slanted line falls together, which draws the shafts. */
float water(vec3 p, float z) {
  vec2 u = p.xz + vec2(0.42, 0.12) * p.y;
  vec2 g = u - vec2(time * 0.16, time * 0.04);
  float shaft = smoothstep(0.42, 0.68, grain(g * 0.34) * 0.6 + grain(g * 0.9) * 0.4);
  float fine = grain(vec2(u.x * 5.0 + 3.0, u.y * 2.2)) * 0.6 + grain(vec2(u.x * 11.0, u.y * 4.0 + 9.0)) * 0.4;
  float fall = 0.6 + 0.4 * grain(vec2(u.x * 4.0 + u.y * 7.0, p.y * 1.6 + time * 5.0));
  // From far above single streaks run together.
  float streaks = mix(smoothstep(0.3, 0.75, fine), 0.5, far * 0.75);
  return (0.1 + shaft * streaks) * fall * z;
}
void main() {
  vec3 dir = normalize(at - cameraPosition);
  if (dir.y > -0.02) discard;
  float wet = step(dust.x, rain.x);
  vec2 mid = gl_FragCoord.xy / screen - 0.5;
  // What you are looking at stays readable.
  float clear = mix(0.42, 1.0, smoothstep(0.12, 0.58, length(mid * vec2(1.0, 1.15))));
  // Most of the view has no storm in it.
  vec3 last = at + dir * TOP / -dir.y;
  if (max(zone(rain, at.xz, time) + zone(rain, last.xz, time), zone(dust, at.xz, time) + zone(dust, last.xz, time)) < 0.01) discard;
  float leap = TOP / -dir.y / float(${STEPS});
  float start = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
  float through = 1.0; vec3 sum = vec3(0.0);
  for (int i = 0; i < ${STEPS}; i++) {
    vec3 p = at + dir * leap * (float(i) + start);
    float z = (wet > 0.5 ? wetAt(rain, p.xz, time) : zone(dust, p.xz, time)) * smoothstep(0.0, 2.5, min(min(p.x, p.z), min(size.x - p.x, size.y - p.z)));
    if (z < 0.01) continue;
    float d; vec3 colour;
    if (wet > 0.5) {
      d = water(p, z) * 0.4;
      colour = vec3(0.6, 0.68, 0.76) * (low * 0.75 + glow * 0.35);
    } else {
      d = sand(p, z);
      if (d < 0.01) continue;
      float open_ = exp(-sand(p + light * 0.55, z) * 3.4);
      vec3 shade = vec3(0.3, 0.18, 0.09), bright = vec3(1.08, 0.84, 0.54);
      colour = shade * low * 1.1 + bright * glow * open_ * (0.4 + 0.6 * smoothstep(0.0, TOP * 0.7, p.y));
    }
    float stop = exp(-d * leap * mix(2.6, 1.7, wet));
    sum += through * (1.0 - stop) * colour;
    through *= stop;
    if (through < 0.03) break;
  }
  float a = 1.0 - through;
  if (a < 0.004) discard;
  #ifdef OCEAN
  clear*=.45;
  #endif
  gl_FragColor = vec4(sum / a, a * clear * mix(0.4, mix(0.94, 0.8, wet), far));
  #include <colorspace_fragment>
}`;

export class Front {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(ground: SkyMap, puffs: THREE.Data3DTexture) {
    const { width, depth, dots } = ground;
    const { storm, shower, time } = ground.uniforms;
    const material = new THREE.ShaderMaterial({
      defines: ground.ocean ? { OCEAN: 1 } : {},
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        dots: { value: dots },
        puffs: { value: puffs },
        dust: storm,
        rain: shower,
        falls: ground.uniforms.falls,
        land: ground.uniforms.size,
        time,
        far: { value: 0 },
        light: { value: new THREE.Vector3(0, 1, 0) },
        glow: { value: new THREE.Color() },
        low: { value: new THREE.Color() },
        size: { value: new THREE.Vector2(width, depth) },
        screen: { value: new THREE.Vector2(1, 1) },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(width / 2, TOP, depth / 2);
    // Under the clouds, which are drawn after it.
    this.mesh.renderOrder = 6.5;
  }
  /** For a picture of another size than the window. */
  screen(wide: number, high: number) {
    this.mesh.material.uniforms.screen.value.set(wide, high);
  }
  update(camera: Camera, renderer: THREE.WebGLRenderer) {
    const { uniforms: u } = this.mesh.material;
    u.far.value = THREE.MathUtils.smoothstep(camera.distance, CLOSE, FULL);
    renderer.getDrawingBufferSize(u.screen.value);
    this.mesh.visible = Math.max(u.dust.value.x, u.rain.value.x) > 0.01;
  }
}
