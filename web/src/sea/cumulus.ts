import * as THREE from "three";
import { puffs } from "../render/clouds.ts";

// Pack periodic gradient noise beside the land game's Worley distances.
function billows() {
  const t = puffs(),
    n = t.image.width,
    data = t.image.data!;
  const weight = (u: number) => 1 - THREE.MathUtils.smoothstep(Math.abs(u), 0, 1);
  const rg = new Uint8Array(data.length * 2);
  const gradients = Array.from({ length: 64 }, (_, i) =>
    new THREE.Vector3(Math.cos(i * 51), Math.sin(i * 51), Math.sin(i * 73)).normalize(),
  );
  for (let i = 0; i < data.length; i++) {
    const x = ((i % n) * 4) / n,
      y = ((Math.floor(i / n) % n) * 4) / n,
      z = (Math.floor(i / n / n) * 4) / n;
    let value = 0.5;
    for (let j = 0; j < 8; j++) {
      const a = Math.floor(x) + (j & 1),
        b = Math.floor(y) + ((j >> 1) & 1),
        c = Math.floor(z) + (j >> 2);
      const g = gradients[(a & 3) + 4 * (b & 3) + 16 * (c & 3)];
      value +=
        weight(x - a) * weight(y - b) * weight(z - c) * (g.x * (x - a) + g.y * (y - b) + g.z * (z - c));
    }
    rg[2 * i] = data[i];
    rg[2 * i + 1] = 255 * THREE.MathUtils.clamp(value, 0, 1);
  }
  t.image.data = rg;
  t.format = THREE.RGFormat;
  return t;
}

// Both the water and the cloud look up the same column of air.
export const RAIN = `
uniform vec4 storms[32];
uniform int count;
uniform sampler2D mask;
uniform vec2 screen;
uniform float distant;
float squall(vec2 p){
  float wet=0.;
  for(int i=0;i<count;i++){
    vec4 s=storms[i];
    vec2 d=(p-s.xy)/s.z;
    wet=max(wet,s.w*(1.-smoothstep(mix(.76,.42,distant),1.,dot(d,d))));
  }
  return wet;
}
`;
const AIR = `
${RAIN}
uniform highp sampler3D cells;
uniform vec2 breeze;
float grain(vec2 p){return textureLod(dots,p/64.,0.).r;}
float body(vec3 p,float wet){
  float h=p.y-1.52;
  if(h<-.12)return 0.;
  vec3 q=p-vec3(breeze.x,0.,breeze.y)*(.142*time);
  vec2 lane=mat2(breeze.x,-breeze.y,breeze.y,breeze.x)*q.xz;
  float street=grain(lane*vec2(.053,.286));
  float cover=.46*grain(q.xz*.19)+.26*grain(lane*.46)+.28*street;
  float sheet=smoothstep(.42,.83,cloud);
  float mass=cover-.665+.204*cloud;
  mass+=sheet*(.095*(grain(lane*.82)-.5)-.035);
  float height=mix(.56+17.*max(mass,0.),.62+2.2*max(mass,0.),sheet);
  float tower=wet*smoothstep(.42,.95,street+.35*cover);
  height=max(height,wet*1.4+tower*(4.2+2.6*cover));
  if(h>height+1.35 || (mass<-.14 && wet<.01))return 0.;
  vec3 g=q*.103;
  vec2 base=textureLod(cells,g,0.).rg;
  g+=vec3(base.y,base.x,-base.y)*.052;
  float lobe=.57-base.x+.65*(base.y-.5);
  float cap=mix(mass,max(mass,wet*.28-.17+tower*.19+.1*wet*smoothstep(3.8,5.6,h)),smoothstep(0.,.32,wet));
  float shape=min(cap-.014*h,(height-h)*.14)+lobe*.24;
  if(shape<-.14)return 0.;
  float curl=.68*textureLod(cells,g*2.53,0.).r+.32*textureLod(cells,g*6.91,0.).r;
  float edge=mix(1.-curl,curl,smoothstep(.04,.8,h));
  return smoothstep(-.064,.115,shape-(edge-.48)*.244)*smoothstep(-.12,.15,h);
}
`;
const vertexShader = `
varying vec2 uvScreen;
void main(){
 uvScreen=uv;
 gl_Position=vec4(position.xy,0.,1.);
}`;
const fragmentShader = `
varying vec2 uvScreen;
uniform mat4 rays;
uniform sampler2D dots;
uniform float cloud,time,reach,inside;
uniform vec3 light,glow,ambient;
uniform vec4 star;
${AIR}
layout(location=1) out vec4 shadow;
// From very high up a squall is one torn heap of cloud, never wider than its rain.
float chance(vec2 c){
  vec3 k=fract(vec3(c.xyx)*.1031);
  k+=dot(k,k.yzx+33.33);
  return fract((k.x+k.y)*k.z);
}
float swell(vec2 p){
  vec2 c=floor(p),f=p-c;
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(chance(c),chance(c+vec2(1.,0.)),f.x),mix(chance(c+vec2(0.,1.)),chance(c+1.),f.x),f.y);
}
float heap(vec2 p){
  // Noise in five sizes, each turned against the last. That of the tiles repeats too soon to be seen from here.
  float rough=0.,part=.5;
  vec2 u=(p-breeze*(.142*time))*.045;
  for(int j=0;j<5;j++){
    rough+=part*(swell(u)-.5);
    u=mat2(1.6,1.2,-1.2,1.6)*u+7.3;
    part*=.55;
  }
  float wet=0.;
  for(int i=0;i<count;i++){
    vec4 s=storms[i];
    vec2 d=(p-s.xy)/s.z;
    wet=max(wet,s.w*(.78-length(d)+1.25*rough)*(1.-smoothstep(.74,1.,length(d))));
  }
  return wet;
}
void main(){
 vec3 dir=normalize((rays*vec4(uvScreen*2.-1.,1.,1.)).xyz);
 float y=dir.y<0.?min(dir.y,-.001):max(dir.y,.001);
 float a=-cameraPosition.y/y;
 float openSky=1.-mix(.86,.22,smoothstep(.35,.8,cloud))*texture2D(mask,uvScreen).r;
 vec3 sea=cameraPosition+dir*a;
 float wetSea=a>0.?squall(sea.xz):0.;
 float shadeSea=0.;
 if(distant<1. && a>0. && a<reach){
   vec3 ray=light/max(.1,light.y);
   for(int j=0;j<5;j++){
     vec3 pos=sea+ray*(1.69+float(j)*.93);
     shadeSea+=body(pos,squall(pos.xz));
     if(shadeSea>1.45)break;
   }
 }
 shadow=vec4((1.-exp(-shadeSea*1.65))*(1.-distant));
 gl_FragColor=vec4(0.);

 vec3 grey=ambient*vec3(1.12,1.15,1.18)+glow*.21;
 if(wetSea>0. && distant>0.){
   float high=heap(sea.xz);
   // Bright towards the light, dark behind.
   float side=high-heap(sea.xz+light.xz/max(.2,length(light.xz))*3.);
   grey*=.62+.55*smoothstep(0.,.6,high)+clamp(side*2.2,-.3,.5);
   wetSea=mix(wetSea,smoothstep(.0,.26,high)*(.55+.45*smoothstep(.1,.5,high)),distant);
 }
 if(distant>=1.){
   gl_FragColor=vec4(grey,1.)*(wetSea*.8*openSky);
   return;
 }
 float stormLayer=smoothstep(.2,.28,cloud);
 a+=1.38*(1.-stormLayer)/y;
 float b=(mix(6.4,10.,stormLayer)-cameraPosition.y)/y;
 float first=max(1.,min(a,b)), last=min(reach,max(a,b));
 if(first>=last) return;

 openSky*=smoothstep(2.,10.,first+.35*(last-first));
 openSky*=mix(.54,1.,smoothstep(2.,12.,cameraPosition.y));
 // Whoever looks into a squall looks under its cloud, at rain on dark water.
 openSky*=1.-.86*inside;
 float lengthAir=last-first;
 float steps=clamp(lengthAir*2.8,9.,float(STEPS));
 float stepSize=lengthAir/steps;
 // Offset four neighbouring rays by quarters of a step. Keep them fixed in time.
 vec2 pixel=floor(gl_FragCoord.xy);
 vec2 bit=mod(pixel,2.);
 float noise=.25*(bit.x+2.*mod(bit.x+bit.y,2.)+grain(pixel*3.71));
 vec3 sum=vec3(0.);
 float through=1.;
 float forwardLight=pow(max(dot(dir,light),0.),6.);
 for(int i=0;i<STEPS;i++){
   if(float(i)+noise>=steps)break;
   float t=first+stepSize*(float(i)+noise);
   vec3 p=cameraPosition+dir*t;
   float wet=squall(p.xz);
   float d=body(p,wet);
   float rain=0.;
   if(wet>.001 && p.y<2.){
     vec2 shaft=p.xz+vec2(.12,.04)*p.y-breeze*time*.18;
     rain=wet*(.05+.9*grain(shaft*.88)+.54*grain(shaft*6.));
   }
   if(d+rain<.002)continue;
   float shade=0.;
   if(d>.002){
     shade=body(p+light*.24,wet)*1.58;
     #if STEPS > 12
       shade+=body(p+light*.78,wet)*1.1+body(p+light*1.74,wet)*.84;
     #endif
   }
   float powder=1.-exp(-d*3.);
   float top=smoothstep(1.4,4.5,p.y);
   vec3 sky=ambient*(.22+.42*top)*(1.-wet*(.74-.52*top));
   vec3 lit=glow*exp(-shade)*(.79+.34*powder)*(.62+.5*top+forwardLight*1.3);
   vec3 colour=sky+lit;
   // Storm clouds are grey. Only their tops catch the colour of the sun.
   colour=mix(colour,vec3(dot(colour,vec3(.3,.5,.2)))*vec3(.92,.98,1.08),max(wet,smoothstep(.55,.95,cloud)*.5)*(.85-.35*top));
   if(rain>0.){
     float streak=grain((p.xz+vec2(.12,.04)*p.y-breeze*time*.18)*vec2(3.4,.18));
     colour=mix(colour,grey*(.22+.58*streak),rain/(rain+d));
   }
   vec3 delta=p-star.xyz;
   colour+=vec3(1.,.55,.23)*star.w*exp(-dot(delta,delta)*.065);
   float stop=1.-exp(-(d*3.1+rain*.32)*min(stepSize,1.7)*smoothstep(3.,10.,t));
   sum+=through*stop*colour;
   through*=1.-stop;
   if(through<.025)break;
 }
 if(through>.996 && wetSea==0.)return;
 gl_FragColor=mix(vec4(sum/max(.001,1.-through),1.-through),vec4(grey,.8*wetSea),distant);
 gl_FragColor.a*=openSky;
 gl_FragColor.rgb*=gl_FragColor.a;
 #include <colorspace_fragment>
}`;

// A small screen mask keeps the sea clear along hulls and torpedo wakes.
const W = 144,
  H = 81;
const fade = Uint8Array.from(
  { length: 256 },
  (_, i) => 255 * (1 - THREE.MathUtils.smoothstep(Math.sqrt(i / 255), 0.14, 1)),
);
export class Cumulus {
  private pixels = new Uint8Array(W * H);
  private target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, count: 2 });
  readonly shared = {
    shadowSea: { value: this.target.textures[1] },
    cells: { value: billows() },
    storms: { value: Array.from({ length: 32 }, () => new THREE.Vector4()) },
    count: { value: 0 },
    mask: { value: new THREE.DataTexture(this.pixels, W, H, THREE.RedFormat) },
    distant: { value: 0 },
    breeze: { value: new THREE.Vector2(0.91, 0.41) },
    screen: { value: new THREE.Vector2() },
  };
  readonly material: THREE.ShaderMaterial;
  readonly mesh: THREE.Mesh;

  divisor: number;
  constructor(dots: THREE.Texture, time: { value: number }, divisor: number) {
    const mask = this.shared.mask.value;
    mask.minFilter = mask.magFilter = THREE.LinearFilter;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        ...this.shared,
        dots: { value: dots },
        time,
        cloud: { value: 0 },
        light: { value: new THREE.Vector3() },
        glow: { value: new THREE.Color() },
        ambient: { value: new THREE.Color() },
        star: { value: new THREE.Vector4() },
        rays: { value: new THREE.Matrix4() },
        reach: { value: 0 },
        inside: { value: 0 },
      },
      defines: { STEPS: divisor === 2 ? 36 : 12 },
      vertexShader,
      fragmentShader,

      depthTest: false,
      depthWrite: false,
    });
    this.divisor = divisor;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader,
        uniforms: { layer: { value: this.target.texture } },
        fragmentShader: `varying vec2 uvScreen; uniform sampler2D layer;
            void main(){
              // Half a pixel to each side: the four rays of a square weigh the same, so their pattern goes.
              vec2 d=.5/vec2(textureSize(layer,0));
              gl_FragColor=.25*(texture2D(layer,uvScreen+d)+texture2D(layer,uvScreen-d)+texture2D(layer,uvScreen+vec2(d.x,-d.y))+texture2D(layer,uvScreen+vec2(-d.x,d.y)));
              gl_FragColor.rgb/=max(.001,gl_FragColor.a);
              #include <colorspace_fragment>
            }`,
        // Blend after the sea, before opaque hulls and aircraft.
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
  }
  clear() {
    this.pixels.fill(0);
    this.shared.mask.value.needsUpdate = true;
  }
  protect(a: [number, number, boolean], b: [number, number, boolean], radius: number) {
    if (!a[2] || !b[2]) return;
    const x = (a[0] * W) / innerWidth,
      y = H - (a[1] * H) / innerHeight;
    const dx = (b[0] * W) / innerWidth - x,
      dy = H - (b[1] * H) / innerHeight - y;
    const r = Math.min(50, 10 + (radius * H) / innerHeight);
    const length = dx * dx + dy * dy + 0.001;
    const scale = 255 / (r * r);
    const left = Math.max(0, Math.floor(x + Math.min(0, dx) - r));
    const right = Math.min(W, x + Math.max(0, dx) + r);
    if (left >= right) return;
    for (
      let j = Math.max(0, Math.floor(y + Math.min(0, dy) - r));
      j < Math.min(H, y + Math.max(0, dy) + r);
      j++
    )
      for (let i = left; i < right; i++) {
        const u = i + 0.5 - x,
          v = j + 0.5 - y,
          t = THREE.MathUtils.clamp((u * dx + v * dy) / length, 0, 1);
        const d = ((u - t * dx) ** 2 + (v - t * dy) ** 2) * scale;
        if (d < 255) this.pixels[j * W + i] = Math.max(this.pixels[j * W + i], fade[d | 0]);
      }
  }
  paint(renderer: THREE.WebGLRenderer, lens: THREE.PerspectiveCamera, flare: THREE.PointLight) {
    const u = this.material.uniforms;
    this.mesh.visible = this.shared.distant.value < 1 || this.shared.count.value > 0;
    if (!this.mesh.visible) return;
    u.star.value.set(...flare.position.toArray(), flare.intensity * 0.019);
    u.rays.value.extractRotation(lens.matrixWorld).multiply(lens.projectionMatrixInverse);
    const size = renderer.getDrawingBufferSize(this.shared.screen.value);

    this.target.setSize(Math.ceil(size.x / this.divisor), Math.ceil(size.y / this.divisor));
    const display = this.mesh.material;
    this.mesh.material = this.material;

    renderer.setRenderTarget(this.target);
    renderer.render(this.mesh, lens);
    renderer.setRenderTarget(null);

    this.mesh.material = display;
  }
}
