// SPDX-License-Identifier: MIT
// Run from project root with node sound/render.cjs
const fs=require('node:fs'), R=48000, tau=2*Math.PI
let seed=19420812, a
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
function layer(at,len,fn){
  const start=Math.round(R*(at+.008))
  for(let i=0;i<len*R && i+start<a.length;i++){
    let t=i/R
    a[start+i]+=fn(t)*Math.min(1,t*1800,(len-t)*60)
  }
}
function tone(at,f,g,d,drop=0){
  layer(at,7*d,t=>g*Math.exp(-t/d)*Math.sin(tau*(f*t+drop*.04*(1-Math.exp(-25*t)))))
}
function noise(at,f,g,d,rise=.001){
  let x=0,y=0,z=0,k=1-Math.exp(-tau*f/R)
  layer(at,7*d,t=>{
    x+=k*(rand()-x);y+=k*(x-y);z+=k*.23*(y-z)
    return (y-z)*g*3/Math.sqrt(k)*Math.exp(-t/d)*(1-Math.exp(-t/rise))
  })
}
function shot(t,f,g,d){
  noise(t,3300,g*.54,.023);noise(t,430,g,.09);noise(t+.012,f*2,g,d)
  tone(t,f,g*.76,d*.45,2*f)
}
function render(name,seconds,build){
  a=new Float64Array(R*seconds);build()
  let peak=0
  for(let i=0;i<a.length;i++){
    a[i]*=Math.min(1,(a.length-1-i)/2400)
    peak=Math.max(peak,Math.abs(a[i]))
  }
  const b=Buffer.alloc(44+2*a.length)
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
  for(const [i,v] of [[16,16],[24,R],[28,2*R],[40,b.length-44]])b.writeUInt32LE(v,i)
  for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]])b.writeUInt16LE(v,i)
  b.write('data',36)
  const gain=({'whoop':.35,alarm:.62,'pom-pom':.8})[name]??1
  for(let i=0;i<a.length;i++)b.writeInt16LE(Math.round(gain*30000*Math.tanh(1.8*a[i]/peak)),44+i*2)
  const path='sound/'+name+'.wav'
  fs.writeFileSync(path,b)
  const data=fs.readFileSync(path)
  let max=0,sum=0
  for(let i=44;i<data.length;i+=2){let v=data.readInt16LE(i);sum+=v*v;max=Math.max(max,Math.abs(v))}
  if(!data.equals(b)||max>=32767||sum===0)throw Error(name)
  console.log(name,(data.length-44)/2/R,max,Math.round(Math.sqrt(sum/a.length)))
}
render('water-entry',2.4,()=>{
  noise(0,2200,.22,.04);tone(0,463,.13,.046)
  noise(.08,900,.29,.24,.17);tone(.39,64,1,.105,212)
  noise(.39,320,1,.15);noise(.41,4600,.61,.34,.035)
  for(let j=0;j<90;j++)tone(.55+.68*(1+rand()),740+500*rand(),.045,.012,-130)
})
render('hull-hit',3.5,()=>{
  shot(0,49,1,.39);noise(.08,250,.8,.46,.07)
  for(let f of [78,121,207,341,578])tone(.03,f,.28,.56)
  noise(.21,2500,.33,.52,.1)
})
render('alarm',3.2,()=>{
  for(let j=0;j<10;j++){
    let t=j*.236
    noise(t,5600,.3,.009)
    for(let [f,g] of [[738,1],[746,.48],[1162,.62],[2014,.37],[3219,.24]])tone(t,f,g,175/f)
  }
})
render('whoop',2.8,()=>{
  let phase=0
  layer(0,2.75,t=>{
    let speed=(1-Math.exp(-4*t))*Math.exp(-1.3*Math.max(0,t-1.35))
    phase+=tau*(135+420*speed)/R
    return speed*(Math.sin(phase)+.44*Math.sin(2*phase)+.2*Math.sin(3*phase)+.08*rand())
  })
})
render('4-7-inch',2.6,()=>{
  for(let t of [0,.086,.215,.27]){
    noise(t,570,.48,.064,.01);noise(t,135,.88,.32,.019);tone(t,83,.4,.11,55)
  }
})
render('pom-pom',3,()=>{
  for(let j=0;j<12;j++)for(let k=0;k<3;k++){
    let t=j*.232+k*.039+.004*rand()+.01
    shot(t,127+12*rand(),.84+.16*rand(),.042);tone(t+.034,1190,.14,.013)
  }
})
render('14-inch',4.5,()=>{
  for(let t of [0,.058,.167]){
    shot(t,42,1,.58);noise(t+.05,175,.86,.64,.04);tone(t,61,.6,.24,72)
  }
})
render('asdic',2,()=>{
  for(let [t,g,f] of [[0,1,990],[.68,.35,975],[1.06,.11,970]]){
    tone(t,f,g,.084,46);tone(t,2*f,g*.21,.043)
  }
})
render('depth-charges',4.2,()=>{
  for(let t of [0,.87,1.47]){
    noise(t,225,.9,.21,.009);noise(t+.13,620,.28,.47,.07)
    for(let j=0;j<4;j++)tone(t+.145*j,48+6*j,1.3/(1+j),.096,57)
  }
})
render('star-shell',2.5,()=>{
  noise(0,6400,1,.018);noise(0,780,.86,.064);tone(0,218,.56,.035,210)
  noise(.07,5300,.18,1.08,.09)
  for(let j=0;j<44;j++)noise(.12+j*.043,7400,.08,.005)
})
