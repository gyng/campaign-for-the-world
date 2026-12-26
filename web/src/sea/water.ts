import * as THREE from "three";
import { RAIN } from "./cumulus.ts";
import type { Daylight } from "../render/daylight.ts";
import type { Sky, conditions } from "./sky.ts";
import { dice, rough } from "../render/noise.ts";
import type { Point, SeaCatalog } from "./day.ts";

/** Units of the picture in a kilometre. */
export const KM = 2;
const DOTS = 256;
/** Points of the coast map in a kilometre. */
const FINE = 2;
/** The plate reaches this far past what is in view. */
const PLATE = 3200;
// Stretch only the last rows to the horizon.
function surface(rows: number) {
  if (!rows) return new THREE.PlaneGeometry(PLATE, PLATE).rotateX(-Math.PI / 2);
  const g = new THREE.PlaneGeometry(16, 16, rows, rows).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const edge = (x: number) => x + Math.sign(x) * (PLATE / 2 - 8) * Math.max(0, Math.abs(x) - 7) ** 4;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, edge(p.getX(i)), 0, edge(p.getZ(i)));
  return g;
}
const bands = [
  [4.1, 0.13, 0.013],
  [7.3, -0.46, 0.008],
  [11.7, 0.64, 0.005],
  [16.5, -0.12, 0.003],
];
const SWELL = `
uniform vec4 seas[4];
uniform vec2 centre;
uniform float lift;
varying vec3 rise;
vec3 sea(vec2 p) {
 vec3 shift=vec3(0.);
 rise=vec3(0.);
 for(int i=0;i<4;i++){
   vec4 w=seas[i];
   float t=dot(w.xy,p)-w.z;
   vec2 d=normalize(w.xy);
   shift+=vec3(d.x*cos(t)*.65,sin(t),d.y*cos(t)*.65)*w.w;
   rise+=vec3(w.xy*cos(t),length(w.xy)*sin(t))*w.w;
 }
 float fade=lift*(1.-smoothstep(5.,7.,length(p-centre)));
 rise*=fade;
 return shift*fade;
}`;

/** Slopes of many small waves that fit together at the edges, with their height in blue. */
function waves() {
  const data = new Uint8Array(DOTS * DOTS * 4);
  const roll = dice(940);
  const all = Array.from({ length: 49 }, (_, i) => {
    // Most of them run the way of the wind.
    const angle = (roll() - 0.5) * 2.5 + (i % 5 === 0 ? 1.6 : 0);
    const f = 3 + roll() ** 1.6 * 23;
    return {
      a: Math.round(Math.cos(angle) * f),
      b: Math.round(Math.sin(angle) * f),
      p: roll() * 6.28,
      s: 1 / (1 + f * 0.3 + f * f * 0.014),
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
      data[i] = 128 + dx * 2.1;
      data[i + 1] = 128 + dy * 2.1;
      data[i + 2] = 128 + h * 17;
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
    fires: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    burning: { value: 0 },
    sunset: { value: 0 },
    cloud: { value: 0 },
    dots: { value: null as THREE.Texture | null },
    night: { value: 0 },
    seas: { value: bands.map(() => new THREE.Vector4()) },
    wind: { value: new THREE.Vector2() },
    force: { value: 0 },
    lift: { value: 1 },
    centre: { value: new THREE.Vector2() },
    sunward: { value: new THREE.Vector3() },
    sky: { value: new THREE.Color() },
    glow: { value: new THREE.Color() },
    waves: { value: waves() },
    shores: { value: null as THREE.Texture | null },
    span: { value: new THREE.Vector2() },
    time: { value: 0 },
    /** The light of a star shell: where, and how strong. */
    flare: { value: new THREE.Vector3() },
  };
  private plate: THREE.Mesh;
  private step: number;

  constructor(catalog: SeaCatalog, sky: Sky | undefined, rows: number) {
    this.step = rows ? 16 / rows : 0;
    this.uniforms.dots.value = sky?.dots ?? this.uniforms.waves.value;

    const map = shores(catalog);
    const picture = new THREE.CanvasTexture(map.canvas);
    picture.flipY = false;
    this.uniforms.shores.value = picture;
    this.uniforms.span.value.set(catalog.size[0] * KM, catalog.size[1] * KM);
    const m = new THREE.MeshStandardMaterial({ color: "#1c5068", roughness: 0.34, metalness: 0 });
    if (!sky) m.defines = { LOW_SEA: 1 };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms, sky?.clouds.shared);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 spot;" + SWELL)
        .replace(
          "#include <begin_vertex>",
          "spot = (modelMatrix * vec4(position, 1.0)).xz; vec3 transformed=position+sea(spot);",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec2 spot; uniform sampler2D waves, shores; uniform vec2 span; uniform float time; uniform vec3 flare;
          varying vec3 rise;
          uniform vec2 wind,centre; uniform float force;
          uniform vec3 sunward,sky,glow;
          vec3 slope; uniform float cloud,sunset; uniform vec4 fires[4]; uniform int burning; uniform float night; uniform sampler2D dots;
          #ifndef LOW_SEA
          ${RAIN}
          uniform sampler2D shadowSea;
          #endif`,
        )
        .replace(
          "#include <color_fragment>",
          `float pixel = length(fwidth(spot));
          mat2 turn = mat2(wind.x,-wind.y,wind.y,wind.x);
          vec2 q=turn*spot;
          mat2 a=mat2(.8,.6,-.6,.8), b=mat2(.6,-.8,.8,.6);
          vec3 swell=texture2D(waves,a*spot*.0019+time*.0002).xyz-.5;
          vec3 drift=texture2D(waves,b*spot*.0137+swell.xy*.32-time*.003).xyz-.5;
          vec3 wave=texture2D(waves,q*.087+drift.xy*.54-vec2(.019,.004)*time).xyz-.5;
          vec3 chop=texture2D(waves,a*q*.327+wave.xy*.21-vec2(.044,.02)*time).xyz-.5;
          vec3 ripple=texture2D(waves,b*q*1.39+chop.xy*.18-vec2(.09,-.07)*time).xyz-.5;
          float detail=1.-smoothstep(.012,.095,pixel);
          vec2 fine=wave.xy*.76+chop.xy*a*.92+ripple.xy*b*.62*(1.-smoothstep(.004,.042,pixel));
          slope=vec3(rise.xy*1.28+fine*turn*(.35+force*.55),0.)*detail;
          vec2 near = texture2D(shores, spot / span).rg * step(0.0, spot.x) * step(0.0, spot.y) * step(spot.x, span.x) * step(spot.y, span.y);
          vec3 deep=mix(vec3(.009,.041,.098),vec3(.026,.086,.105),sunset);
          deep*=1.07+swell.z*.85+drift.z*.24*detail;
          vec3 shallow = vec3(0.1, 0.38, 0.37);
          float low = smoothstep(0.06, 0.46, near.r) + smoothstep(0.15, 0.85, near.g) * 0.55;
          diffuseColor.rgb = mix(deep, shallow, clamp(low, 0.0, 1.0) * 0.8);
          #ifdef LOW_SEA
          float wet=0.,shade=cloud*.4;
          #else
          float wet=squall(spot);
          float shade=distant>=1.?0.:texture2D(shadowSea,gl_FragCoord.xy/screen).r;
          if(wet>.01 && pixel<.033){
            vec2 cell=mat2(.86,.5,-.5,.86)*spot*8.5;
            cell+=swell.xy*1.7;
            vec3 seed=fract(textureLod(waves,(floor(cell)+.5)/256.,0.).rgb*13.71);
            float age=fract(time*1.6+seed.z);
            vec2 r=fract(cell)-.5-(seed.xy-.5)*.57;
            float ring=1.-smoothstep(.0,.06,abs(length(r)-age*.21));
            slope.xy+=r*ring*(1.-age)*wet*1.7*(1.-smoothstep(.009,.033,pixel));
          }
          #endif
          vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
          vec3 V=normalize(cameraPosition-vec3(spot.x,0.,spot.y));
          float fresnel=pow(1.-max(0.,dot(N,V)),4.);
          vec3 H=normalize(V+sunward);
          float back=smoothstep(.046,.29,rise.z+wave.z*.39+chop.z*.39+ripple.z*.18);
          diffuseColor.rgb*=1.+.17*detail*clamp((rise.z+wave.z*.28)*5.,-1.,1.);
          diffuseColor.rgb+=vec3(.012,.046,.064)*detail*back;
          totalEmissiveRadiance+=sky*(.008+.39*fresnel)*detail;
          // Overlapping crests break first. The wind pulls the froth into threads.
          float peak=rise.z+wave.z*.32+chop.z*.49+ripple.z*.29;
          float foam=smoothstep(.29-.14*force,.43-.14*force,peak);
          #ifndef LOW_SEA
          float threads=texture2D(waves,q*vec2(.18,1.89)-vec2(time*.022,.0)).b;
          foam+=smoothstep(.58,.94,force)*smoothstep(.65,.95,threads+chop.z*.64+ripple.z*.38)*.28;
          #endif
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.84,.84),min(foam,1.)*detail);
          // Slopes that would reflect the light into the eye.
          vec2 mirror=H.xz/max(.1,H.y);
          float width=(.076+.115*force+.083*sunset)*(1.-.44*night);
          vec2 error=(mirror-N.xz*.52)/width;
          float path=exp(-.5*dot(error,error)-.34*dot(mirror,mirror)/(width*width));
          float sparkle=.035+path*path*(.065+.45*sunset+.39*night);
          #ifndef LOW_SEA
          vec2 facet=spot*57.+chop.xy*1.5-time*vec2(.43,.26);
          float seed=texture2D(dots,facet/64.).r;
          float glitter=smoothstep(.77,.98,seed);
          sparkle+=detail*glitter*(4.6+6.*sunset);
          sparkle*=1.-.23*texture2D(mask,gl_FragCoord.xy/screen).r;
          #endif
          totalEmissiveRadiance+=glow*path*sparkle*(1.-shade)*(1.-wet);
          float sunlit=1.-.39*shade-.31*wet;
          // Blue light on blue water glares. At night it is nearer to grey.
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.5,1.08,.52),night);
          diffuseColor.rgb*=sunlit;
          totalEmissiveRadiance*=sunlit*sunlit;
          totalEmissiveRadiance+=sky*cloud*.019*(1.-wet);
          // Surf along the coast.
          float edge = smoothstep(0.4, 0.47, near.r + chop.z * 0.05 + 0.012 * sin(time * 0.7));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.86, 0.8), edge * 0.55 * (0.4 + smoothstep(-0.1, 0.2, ripple.z + chop.z)));`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // Warm glints on the crests under a star shell.
          for(int i=0;i<4;i++){
            if(i>=burning) break;
            vec4 f=fires[i];
            vec2 delta=(spot-f.xy)/f.w;
            totalEmissiveRadiance+=vec3(.74,.16,.022)*f.z*exp(-dot(delta,delta))*(.52+chop.z+wave.z);
          }
          float lit = flare.z * exp(-dot(spot - flare.xy, spot - flare.xy) / 26.0);
          totalEmissiveRadiance += vec3(1.0, 0.62, 0.26) * lit * (0.05 + 0.75 * smoothstep(0.12, 0.5, chop.z * 0.7 + wave.z * 0.6 + ripple.z * 0.5));`,
        )
        .replace(
          "#include <lights_fragment_end>",
          "#include <lights_fragment_end>\n reflectedLight.directSpecular=vec3(0.);",
        )
        .replace("#include <normal_fragment_maps>", `normal = (viewMatrix * vec4(N, 0.0)).xyz;`);
    };
    this.plate = new THREE.Mesh(surface(rows), m);
    this.plate.receiveShadow = true;
    this.group.add(this.plate, land(catalog, map));
  }
  // Use the same waves for the hull and both edges of each wake.
  wash(m: THREE.MeshBasicMaterial) {
    // Trails writes two triangles per segment, left and right in this order.
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader =
        SWELL +
        "varying vec2 place; varying float across, age;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `int corner=gl_VertexID%6;
          across=(corner==1||corner>=4)?1.:-1.;
          age=max(0.,position.y-1.);
          place=position.xz;
          vec3 transformed=vec3(place.x,.006,place.y)+sea(place);`,
        );
      s.fragmentShader =
        "uniform sampler2D waves; uniform float time; varying vec2 place; varying float across, age;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec3 patchy=texture2D(waves,place*1.68-time*.027).rgb-.5;
          float froth=patchy.b+texture2D(waves,place*8.3+patchy.xy*.23+time*.06).r-.5;
          float edge=abs(across+patchy.g*.67);
          float width=.43+.54*smoothstep(0.,.45,age);
          float foam=smoothstep(-.17,.13,froth+.17-age*.66-edge*.24);
          float track=1.-smoothstep(.0,width,abs(across));
          diffuseColor.a*=track*.32+foam*(1.-smoothstep(width*.38,width,edge));`,
        );
    };
  }
  height(x: number, z: number) {
    const u = this.uniforms;
    if (!u.lift.value) return 0;
    let h = 0;
    for (const w of u.seas.value) h += Math.sin(x * w.x + z * w.y - w.z) * w.w;
    return (
      h *
      u.lift.value *
      (1 - THREE.MathUtils.smoothstep(Math.hypot(x - u.centre.value.x, z - u.centre.value.y), 5, 7))
    );
  }
  ahead(dx: number, dz: number) {
    const { force, wind } = this.uniforms;
    return force.value * Math.max(0, -dx * wind.value.x - dz * wind.value.y);
  }
  fire(x: number, z: number, power: number, size: number) {
    const { fires, burning } = this.uniforms;
    if (burning.value < fires.value.length) fires.value[burning.value++].set(x, z, power, size);
  }
  light(x: number, z: number, power: number) {
    this.uniforms.flare.value.set(x, z, power);
  }
  update(
    dt: number,
    x: number,
    z: number,
    light: Daylight,
    distance: number,
    { angle, force, state, cloud, moon }: ReturnType<typeof conditions>,
  ) {
    const u = this.uniforms;
    const night = light.night;
    u.night.value = night;
    u.burning.value = 0;
    u.sunset.value =
      (1 - THREE.MathUtils.smoothstep(light.from.y, 0.22, 0.39)) * (1 - night) * (1 - cloud * 0.94);
    u.time.value += dt;
    u.wind.value.set(Math.cos(angle), Math.sin(angle));
    u.force.value = force;
    u.cloud.value = cloud;
    u.sky.value.copy(light.fill).multiplyScalar(1 - night * 0.85);
    u.glow.value.copy(light.sun).multiplyScalar((1 - night + moon * night * 0.76) * (1 - cloud * 0.73));
    u.sunward.value.copy(light.from);
    u.centre.value.set(x, z);
    u.lift.value = this.step ? 1 - THREE.MathUtils.smoothstep(distance, 11, 28) : 0;
    bands.forEach(([k, offset, height], i) => {
      const a = angle + offset;
      u.seas.value[i].set(
        k * Math.cos(a),
        k * Math.sin(a),
        u.time.value * Math.sqrt(0.36 * k),
        height * (0.15 + state * 0.72 + force * 0.23),
      );
    });
    // Keep the moon dimmer than the ships.
    (this.plate.material as THREE.MeshStandardMaterial).roughness = 0.34 + night * 0.3;
    const step = this.step || 1;
    this.plate.position.set(Math.round(x / step) * step, 0, Math.round(z / step) * step);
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
