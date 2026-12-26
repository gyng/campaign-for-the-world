// Many copies of the models. Refilled every frame: `clear`, `add` or `put`, then `done`.
import * as THREE from "three";
import { CAMO } from "../data/look.ts";
import { MODELS, type ModelName } from "./models.ts";
import { SHIPS } from "./models/ships.ts";
import { WEAR } from "./patina.ts";

type Set_ = { mesh: THREE.InstancedMesh; state: THREE.InstancedBufferAttribute | null; used: number };

/** One in the desert, where paint is sand coloured and patterned. Green countries set it to zero. */
export const DRY = { value: 1 };
/** One while the British painted their vehicles in the slanting bands of the Caunter scheme, up to the end of 1941. */
export const BANDED = { value: 1 };

/** Paint for vehicles: a pattern in the vehicle's own metres, dust on the low parts, and soot on a wreck. */
function coated() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const uniforms = {
    slate: { value: new THREE.Color(CAMO.slate) },
    silver: { value: new THREE.Color(CAMO.silver) },
    green: { value: new THREE.Color(CAMO.green) },
    sand: { value: new THREE.Color(CAMO.sand) },
    earth: { value: new THREE.Color(CAMO.earth) },
    stripe: { value: new THREE.Color(CAMO.stripe) },
    dry: DRY,
    banded: BANDED,
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 paint; attribute float state;
        varying vec3 own; varying vec3 hue; varying float pattern; varying float soot;`,
      )
      .replace(
        "#include <color_vertex>",
        "vColor = vec4(color, 1.0); hue = instanceColor.rgb; pattern = paint.x; own = position; soot = max(-state, 0.0);",
      )
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = position; transformed.x -= paint.y * max(state, 0.0);",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 slate, silver, green, sand, earth, stripe; uniform float dry, banded;
        varying vec3 own; varying vec3 hue; varying float pattern; varying float soot;
        float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973) + 0.17); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float blot(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `vec3 coat = hue;
        if (pattern > 4.5) {
          // Japanese: soft patches of brown and green, and a yellow line that winds across them.
          vec3 at = own * vec3(0.8, 1.3, 0.9);
          coat = mix(hue, earth, 0.75 * smoothstep(0.5, 0.56, blot(at + 3.0)));
          coat = mix(coat, green, 0.8 * smoothstep(0.52, 0.58, blot(at + 11.0)));
          float wind = abs(own.x - 0.2 + 0.45 * sin(own.y * 2.6 + own.z * 2.2));
          float level = abs(own.y - 1.15 + 0.18 * sin(own.x * 2.1 + own.z));
          coat = mix(coat, stripe, 0.75 * (1.0 - smoothstep(0.045, 0.075, min(wind, level))));
        } else if (pattern > 3.5) {
          // Sand brushed thinly over grey.
          coat = mix(hue, sand, dry * 0.6 * smoothstep(0.46, 0.66, blot(own * vec3(1.1, 2.2, 1.6))));
        } else if (pattern > 2.5) {
          coat = mix(hue, green, 0.8 * smoothstep(0.5, 0.58, blot(own * vec3(1.5, 2.4, 1.8) + 5.0)));
        } else if (pattern > 1.5 && dry * banded > 0.5) {
          // Caunter: straight-edged bands that run down the side.
          float band = fract((own.x * 0.8 + own.y * 0.95 + abs(own.z) * 0.35 + 1.1) / 4.4);
          coat = band < 0.2 ? mix(hue, silver, 0.85) : band < 0.45 ? mix(hue, slate, 0.8) : hue;
        }
        diffuseColor.rgb *= vColor.rgb * mix(vec3(1.0), coat, step(0.5, pattern));
        // Plates and their edges, paint that has faded, and bare metal where boots and stones have been.
        vec3 bent = abs(normalize(cross(dFdx(own), dFdy(own))));
        vec2 flat_ = bent.y > 0.6 ? own.xz : bent.x > bent.z ? own.zy : own.xy;
        vec2 e = fwidth(flat_ / 0.9), d = abs(fract(flat_ / 0.9 - 0.27) - 0.5);
        vec2 gap = 0.5 - d;
        float line = max((1.0 - smoothstep(0.01, 0.01 + e.x, gap.x)) * (1.0 - smoothstep(0.2, 0.6, e.x)), (1.0 - smoothstep(0.01, 0.01 + e.y, gap.y)) * (1.0 - smoothstep(0.2, 0.6, e.y)));
        float mine = step(0.5, pattern);
        diffuseColor.rgb *= 1.0 - 0.3 * line * mine;
        diffuseColor.rgb *= 1.0 + mine * (0.26 * blot(own * vec3(2.3, 1.7, 2.3)) - 0.13);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.29, 0.27), 0.45 * mine * smoothstep(0.74, 0.86, blot(own * 5.5 + 9.0)) * (1.0 - smoothstep(0.1, 0.5, e.x)));
        float low = (1.0 - smoothstep(0.1, 1.3, own.y)) * step(0.01, own.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, sand, low * (0.12 + 0.18 * dry));
        float burnt = soot * smoothstep(0.1, 0.45, blot(own * 1.7) + soot * 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.019, 0.017), burnt * 0.94);`,
      );
  };
  return m;
}

/** Ships: plates with seams, portholes, planks, and rust that runs down from the edge of the deck. In the ship's own
 * lengths, where 1 is about 50 m. All of it fades where it would be finer than a pixel. */
function plated() {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    metalness: 0.08,
    flatShading: true,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 own; attribute float state; varying float wet;",
      )
      .replace("#include <begin_vertex>", "vec3 transformed = position; own = position; wet=state;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${WEAR}\nvarying float wet;`)
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
      roughnessFactor*=1.-.74*wet*step(.8,face.y);`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 face = abs(normalize(cross(dFdx(own), dFdy(own))));
        vec3 paint = diffuseColor.rgb;
        float wood = smoothstep(1.35, 1.7, paint.r / max(paint.b, 0.001));
        if (face.y > 0.8) {
          // Planks along the deck, each with a tone of its own, or steel plates.
          float row = own.z * 46.0;
          float plank = hash2(vec2(floor(row), floor(own.x * 5.0 + hash2(vec2(floor(row), 7.0)) * 5.0)));
          float plate = hash2(floor(own.xz * vec2(7.0, 9.0)));
          float fine = 1.0 - smoothstep(0.4, 1.2, fwidth(row));
          paint *= mix(0.94 + 0.12 * plate, 0.94 + mix(0.0, 0.22 * plank - 0.05, fine), wood);
          paint *= 1.0 - 0.3 * wood * seam(row, 0.06) - 0.14 * (1.0 - wood) * max(seam(own.x * 7.0, 0.02), seam(own.z * 9.0, 0.02));
          paint *= 0.88 + 0.2 * soft2(own.xz * 6.0);
          paint *= mix(vec3(1.),vec3(.53,.64,.78),wet);
        } else {
          float along = face.x > face.z ? own.z : own.x;
          float line = floor(own.y * 17.0);
          vec2 plate = vec2(along * 2.6 + mod(line, 2.0) * 0.5, own.y * 17.0);
          paint *= 1.0 + (0.07 * hash2(floor(plate) + 3.0) - 0.035) * (1.0 - wood);
          paint *= 1.0 - 0.1 * (1.0 - wood) * max(seam(plate.x, 0.006), seam(plate.y, 0.02));
          // Portholes: one row in the hull, and one for each deck above.
          vec2 hole = vec2(fract(along * 19.0) - 0.5, (fract((own.y - 0.145) * 9.5 + 0.5) - 0.5) * 2.0);
          float ring = length(hole), sharp = 1.0 - smoothstep(0.2, 0.6, fwidth(along * 19.0));
          float room = step(face.x, face.z) * step(0.105, abs(own.z)) * step(0.12, own.y) * step(0.3, hash2(floor(vec2(along * 4.0, own.y * 9.5 + 9.0)))) * (1.0 - wood);
          paint = mix(paint, vec3(0.03, 0.035, 0.04), 0.85 * sharp * room * (1.0 - smoothstep(0.17, 0.25, ring)));
          // Rust starts at the deck and thins out on the way down. Salt and slime at the waterline.
          float hull = 1.0 - smoothstep(0.2, 0.24, own.y);
          float run = smoothstep(0.6, 0.86, soft2(vec2(along * 21.0, own.y * 2.0)));
          float worn = smoothstep(0.4, 0.75, soft2(vec2(along * 2.3 + 4.0, 1.0)));
          paint = mix(paint, vec3(0.24, 0.095, 0.04), 0.55 * hull * run * worn * smoothstep(0.02, 0.17, own.y) * (1.0 - wood));
          paint = mix(paint, vec3(0.08, 0.1, 0.085), 0.55 * (1.0 - smoothstep(0.015, 0.05, own.y + 0.012 * soft2(vec2(along * 9.0, 0.0)))));
          paint *= 0.86 + 0.22 * soft2(vec2(along * 3.0, own.y * 9.0));
        }
        diffuseColor.rgb = paint;`,
      );
  };
  return m;
}

export class Crowd {
  readonly group = new THREE.Group();
  private sets = new Map<string, Set_>();
  private at = new THREE.Object3D();
  private tint = new THREE.Color();
  private most: number;

  /** `own` are shapes that only this crowd has, by name. Those without a coat of paint are ships. */
  constructor(most: number, names: ModelName[], own: Record<string, THREE.BufferGeometry> = {}) {
    this.most = most;
    const shapes: Record<string, THREE.BufferGeometry> = { ...MODELS, ...own };
    const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
    const paint = coated();
    const hull = plated();
    for (const name of [...names, ...Object.keys(own)]) {
      const painted = !!shapes[name].getAttribute("paint");
      // The buffers of one crowd are its own, so the shape is not shared with another.
      const ship = !painted && (name in SHIPS || name in own);
      const g = painted || ship ? shapes[name].clone() : shapes[name];
      const mesh = new THREE.InstancedMesh(g, painted ? paint : ship ? hull : plain, most);
      let state: THREE.InstancedBufferAttribute | null = null;
      if (painted || ship) {
        state = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
        state.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute("state", state);
      }
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.setColorAt(0, this.tint);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      this.sets.set(name, { mesh, state, used: 0 });
      this.group.add(mesh);
    }
  }
  clear() {
    for (const s of this.sets.values()) s.used = 0;
  }
  add(
    name: ModelName | (string & {}),
    x: number,
    y: number,
    z: number,
    turn: number,
    scale: number,
    colour: string | THREE.Color,
  ) {
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, turn, 0);
    this.at.scale.setScalar(scale);
    this.at.updateMatrix();
    this.put(name, this.at.matrix, colour);
  }
  /** `state` is deck wetness for ships. For tanks it is how far the barrel is back, in metres, or below zero how burnt it is. */
  put(name: ModelName | (string & {}), matrix: THREE.Matrix4, colour: string | THREE.Color, state = 0) {
    const s = this.sets.get(name);
    if (!s || s.used >= this.most) return;
    s.mesh.setMatrixAt(s.used, matrix);
    s.mesh.setColorAt(s.used, this.tint.set(colour));
    s.state?.setX(s.used, state);
    s.used++;
  }
  done() {
    for (const { mesh, state, used } of this.sets.values()) {
      mesh.count = used;
      mesh.visible = used > 0;
      if (!used) continue;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor, state]) {
        if (!a) continue;
        a.clearUpdateRanges();
        a.addUpdateRange(0, used * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
  /** Triangles drawn now, for a look at the cost. */
  get triangles() {
    let sum = 0;
    for (const { mesh, used } of this.sets.values())
      sum += (used * mesh.geometry.getAttribute("position").count) / 3;
    return sum;
  }
}
