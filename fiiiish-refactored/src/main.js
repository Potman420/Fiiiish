
"use strict";
const Con={out:null,inp:null,el:null,filters:{info:true,warn:true,error:true,test:true},history:[],hIdx:-1,commands:{},
 init(){
  this.out=document.getElementById('consoleOut');this.inp=document.getElementById('consoleIn');this.el=document.getElementById('console');
  document.querySelectorAll('#consoleFilters input').forEach(cb=>{cb.addEventListener('change',()=>{this.filters[cb.dataset.f]=cb.checked;this.applyFilters();});});
  document.getElementById('consoleClear').addEventListener('click',()=>this.clear());
  document.getElementById('consoleClose').addEventListener('click',()=>this.hide());
  document.getElementById('consoleOpen').addEventListener('click',()=>this.show());
  document.querySelectorAll('#consoleQuick button').forEach(b=>{b.addEventListener('click',()=>this.exec(b.dataset.cmd));});
  this.inp.addEventListener('keydown',e=>{
   if(e.key==='Enter'){const v=this.inp.value;this.inp.value='';if(v.trim()){this.history.push(v);this.hIdx=this.history.length;this.exec(v);}}
   else if(e.key==='ArrowUp'){e.preventDefault();if(this.hIdx>0){this.hIdx--;this.inp.value=this.history[this.hIdx]||'';}}
   else if(e.key==='ArrowDown'){e.preventDefault();if(this.hIdx<this.history.length){this.hIdx++;this.inp.value=this.history[this.hIdx]||'';}}});
  window.addEventListener('keydown',e=>{if(e.key==='`'||e.key==='~'||e.key==='F2'){e.preventDefault();this.toggle();}});
  window.addEventListener('error',e=>this.log('error','UNCAUGHT: '+e.message+' (line '+e.lineno+')'));
  window.addEventListener('unhandledrejection',e=>this.log('error','PROMISE: '+((e.reason&&e.reason.message)||e.reason)));
 },
 show(){this.el.classList.remove('hidden');document.getElementById('consoleOpen').classList.add('hidden');},
 hide(){this.el.classList.add('hidden');document.getElementById('consoleOpen').classList.remove('hidden');},
 toggle(){this.el.classList.contains('hidden')?this.show():this.hide();},
 clear(){this.out.innerHTML='';},
 applyFilters(){for(const f in this.filters)this.out.classList.toggle('hide-'+f,!this.filters[f]);},
 log(level,msg){
  const d=document.createElement('div');d.className='cl c-'+level;
  const t=new Date().toTimeString().slice(0,8);
  d.textContent='['+t+'] '+msg;
  this.out.appendChild(d);
  while(this.out.children.length>400)this.out.firstChild.remove();
  this.out.scrollTop=this.out.scrollHeight;
  (level==='error'?console.error:level==='warn'?console.warn:console.log)('[ECOSYS]['+level+']',msg);},
 info(m){this.log('info',m);},warn(m){this.log('warn',m);},error(m){this.log('error',m);},test(m){this.log('test',m);},
 cmd(name,desc,fn){this.commands[name]={desc,fn};},
 exec(input){
  this.log('info','› '+input);
  const parts=input.trim().split(/\s+/);const name=(parts.shift()||'').toLowerCase();
  if(!name)return;
  const c=this.commands[name];
  if(!c){this.error('Unknown command "'+name+'". Type "help".');return;}
  try{const r=c.fn(parts);if(r!==undefined&&r!=='')this.info(String(r));}
  catch(e){this.error('Command "'+name+'" failed: '+e.message);if(e.stack)this.error('   at '+(e.stack.split('\n')[1]||'').trim());}}
};
const CONFIG={TAU:Math.PI*2,SWAY_AMP:24,PLANT_LIMITS:{height:[18,280],thickness:[.8,12],flex:[0,1],branchProb:[0,1],maxDepth:[1,4],branchAngle:[.06,1.45],curl:[0,1],symmetry:[-1,1],leafDensity:[0,1],leafSize:[1.5,16],leafAspect:[.2,2.4],buoyancy:[0,1],glow:[0,1],translucency:[0,1],hue:[0,360],sat:[0,100]}};
const BIOME_DEFS={surface:{name:'Sunlit Shallows',yMin:0,yMax:.32},reef:{name:'Twilight Reef',yMin:.32,yMax:.72},abyss:{name:'Abyssal Vents',yMin:.72,yMax:1}};
function getBiomeAt(y){const r=y/safeH();return r<.32?'surface':r<.72?'reef':'abyss';}
const DOM={};
[['canvas','ecosystem'],['toggleUi','toggleUi'],['ui','ui'],['seed','seed'],['randomSeed','randomSeed'],['richnessMode','richnessMode'],['richnessInfo','richnessInfo'],
 ['plants','plants'],['plantsVal','plantsVal'],['mini','mini'],['miniVal','miniVal'],['grass','grass'],['grassVal','grassVal'],['fauna','fauna'],['faunaVal','faunaVal'],['fish','fish'],['fishVal','fishVal'],
 ['depth','depth'],['depthVal','depthVal'],['flow','flow'],['flowVal','flowVal'],['light','light'],['lightVal','lightVal'],['nutrients','nutrients'],['nutrientsVal','nutrientsVal'],
 ['toxicity','toxicity'],['toxicityVal','toxicityVal'],['alienness','alienness'],['aliennessVal','aliennessVal'],['mutation','mutation'],['mutationVal','mutationVal'],
 ['fishMinLen','fishMinLen'],['fishMinLenVal','fishMinLenVal'],['fishMaxLen','fishMaxLen'],['fishMaxLenVal','fishMaxLenVal'],
 ['fishMinWidth','fishMinWidth'],['fishMinWidthVal','fishMinWidthVal'],['fishMaxWidth','fishMaxWidth'],['fishMaxWidthVal','fishMaxWidthVal'],
 ['pixel','pixel'],['pixelVal','pixelVal'],['autoRegen','autoRegen'],['regen','regen'],
 ['statPlants','statPlants'],['statFloat','statFloat'],['statCreat','statCreat'],['statFish','statFish'],['statKills','statKills'],['hover','hover']]
 .forEach(p=>{DOM[p[0]]=document.getElementById(p[1]);});
const displayCtx=DOM.canvas.getContext('2d');
const renderCanvas=document.createElement('canvas');let ctx=renderCanvas.getContext('2d');
const terrainCanvas=document.createElement('canvas');const terrainCtx=terrainCanvas.getContext('2d');
const causticCanvas=document.createElement('canvas');const causticCtx=causticCanvas.getContext('2d');
let plants=[],floaters=[],grasses=[],creatures=[],creatureSpecies=[],fishes=[],fishSpecies=[],detritus=[];
let currentEnv=null,terrain=null,worldKills=0;
const SWAY_OUT=[0,0,0];const camera={x:0,y:0,zoom:1};
let isDragging=false,lastMouse={x:0,y:0},hoveredCreature=null;
const Perf={fps:60,avg:60,min:60,worstLogic:0,_acc:0,_n:0,frame(dt,logic){const fps=1/Math.max(dt,1e-4);this.fps=fps;this._acc+=fps;this._n++;this.avg=this._acc/this._n;if(fps<this.min)this.min=fps;if(logic>this.worstLogic)this.worstLogic=logic;}};
class SpatialGrid{constructor(cell){this.cell=cell;this.map=new Map();}clear(){this.map.clear();}
insert(x,y,obj,kind){const cx=Math.floor(x/this.cell),cy=Math.floor(y/this.cell),k=cx+','+cy;let a=this.map.get(k);if(!a){a=[];this.map.set(k,a);}a.push({x,y,obj,kind});}
query(x,y,r){const out=[],c=this.cell,x0=Math.floor((x-r)/c),x1=Math.floor((x+r)/c),y0=Math.floor((y-r)/c),y1=Math.floor((y+r)/c);
for(let cx=x0;cx<=x1;cx++)for(let cy=y0;cy<=y1;cy++){const a=this.map.get(cx+','+cy);if(a)for(const e of a)out.push(e);}return out;}}
const grid=new SpatialGrid(72);
function rebuildGrid(){grid.clear();
for(const c of creatures)if(!c.dead)grid.insert(c.x,c.y,c,'creature');
for(const f of fishes)if(!f.dead)grid.insert(f.head.x,f.head.y,f,'fish');
for(const fl of floaters)if(fl.alive)grid.insert(fl.x,fl.y,fl,'floater');
for(const d of detritus)grid.insert(d.x,d.y,d,'detritus');
for(const p of plants)if(p.segments.length>0)grid.insert(p.x,p.y,p,'plant');}
function pixelFactor(){const v=parseFloat(DOM.pixel?DOM.pixel.value:1);return clamp(isFinite(v)?v:1,1,8);}
function safeW(){return Math.max(1,DOM.canvas.width);}
function safeH(){return Math.max(1,DOM.canvas.height);}
function clamp(v,min,max){return Math.min(max,Math.max(min,v));}
function lerp(a,b,t){return a+(b-a)*t;}
function smoothstep(e0,e1,x){const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t);}
function angleDiff(c,t){let d=c-t;while(d>Math.PI)d-=CONFIG.TAU;while(d<-Math.PI)d+=CONFIG.TAU;return d;}
function angLerp(a,b,t){return a+angleDiff(a,b)*Math.min(1,t);}
function hueDist(a,b){let d=Math.abs(a-b)%360;return d>180?360-d:d;}
function debounce(fn,ms){let t;return(...args)=>{clearTimeout(t);t=setTimeout(()=>fn(...args),ms);};}
function mulberry32(a){return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
class Rand{constructor(seed){this.f=mulberry32(seed>>>0);}next(){return this.f();}range(min,max){return min+(max-min)*this.next();}chance(p){return this.next()<p;}
gauss(mean=0,std=1,min=-Infinity,max=Infinity){if(std===0)return clamp(mean,min,max);let u=0,v=0;while(u===0)u=this.next();while(v===0)v=this.next();
const n=Math.sqrt(-2*Math.log(u))*Math.cos(CONFIG.TAU*v);return clamp(mean+n*std,min,max);}
pickWeighted(items){let total=0;for(const item of items)total+=Math.max(0,item.w);if(total<=0)return items[0].item;
let r=this.next()*total;for(const item of items){r-=Math.max(0,item.w);if(r<=0)return item.item;}return items[items.length-1].item;}}

/* ===== PERLIN NOISE for smooth wandering (placed AFTER Rand) ===== */
class PerlinNoise{
 constructor(seed){
  this.perm=new Uint8Array(512);
  const p=new Uint8Array(256);
  for(let i=0;i<256;i++)p[i]=i;
  const rng=new Rand(seed);
  for(let i=255;i>0;i--){const j=Math.floor(rng.next()*(i+1));[p[i],p[j]]=[p[j],p[i]];}
  for(let i=0;i<512;i++)this.perm[i]=p[i&255];
 }
 fade(t){return t*t*t*(t*(t*6-15)+10);}
 lerp(a,b,t){return a+t*(b-a);}
 grad(hash,x,y){const h=hash&3;const u=h<2?x:y;const v=h<2?y:x;return((h&1)?-u:u)+((h&2)?-v:v);}
 noise(x,y){
  const X=Math.floor(x)&255,Y=Math.floor(y)&255;
  x-=Math.floor(x);y-=Math.floor(y);
  const u=this.fade(x),v=this.fade(y);
  const A=this.perm[X]+Y,B=this.perm[X+1]+Y;
  return this.lerp(this.lerp(this.grad(this.perm[A],x,y),this.grad(this.perm[B],x-1,y),u),
                   this.lerp(this.grad(this.perm[A+1],x,y-1),this.grad(this.perm[B+1],x-1,y-1),u),v);
 }
}
let perlin=new PerlinNoise(12345);

function makeNoise1D(seed){const r=new Rand(seed);const size=512;const values=new Float32Array(size);
for(let i=0;i<size;i++)values[i]=r.range(-1,1);
return function(x){const xi=Math.floor(x),xf=x-xi,i0=((xi%size)+size)%size,i1=(i0+1)%size,t=xf*xf*(3-2*xf);return lerp(values[i0],values[i1],t);};}
function fbm1D(noise,x,octaves=4,lac=2,gain=.5){let amp=1,freq=1,sum=0,norm=0;
for(let i=0;i<octaves;i++){sum+=noise(x*freq)*amp;norm+=amp;amp*=gain;freq*=lac;}return norm>0?sum/norm:0;}
function sampleH(values,step,coord){if(!values||values.length<2)return 0;
const idx=clamp(Math.floor(coord/step),0,values.length-2),t=clamp(coord/step-idx,0,1);return lerp(values[idx],values[idx+1],t);}
function groundYAt(x){return!terrain?safeH()*.98:sampleH(terrain.heights,terrain.step,x);}
function ceilingYAt(x){return!terrain?0:sampleH(terrain.ceilingHeights,terrain.step,x);}
function leftWallXAt(y){return!terrain?0:sampleH(terrain.leftWidths,terrain.wallStep,y);}
function rightWallXAt(y){return!terrain?safeW():safeW()-sampleH(terrain.rightWidths,terrain.wallStep,y);}
function isInWater(x,y){if(!terrain)return true;
return y<groundYAt(x)-4&&y>ceilingYAt(x)+4&&x>leftWallXAt(y)+4&&x<rightWallXAt(y)-4;}
function findWaterPos(rng){const W=safeW(),H=safeH();
for(let i=0;i<30;i++){const x=rng.range(W*.08,W*.92),top=ceilingYAt(x)+16,bot=groundYAt(x)-16;
if(bot>top){const y=rng.range(top,bot);if(x>leftWallXAt(y)+16&&x<rightWallXAt(y)-16)return{x,y};}}
return{x:W*.5,y:H*.4};}
function generateTerrainData(env){
const W=safeW(),H=safeH();
const step=Math.max(2,Math.round(W/360)),count=Math.ceil(W/step)+2;
const wallStep=Math.max(2,Math.round(H/260)),wallCount=Math.ceil(H/wallStep)+2;
const heights=new Float32Array(count),ceilingHeights=new Float32Array(count),leftWidths=new Float32Array(wallCount),rightWidths=new Float32Array(wallCount);
const seed=env.seed>>>0;
const baseNoise=makeNoise1D(seed^0x1a2b3c),ridgeNoise=makeNoise1D(seed^0x89abcd),shelfNoise=makeNoise1D(seed^0x445566),ceilingNoise=makeNoise1D(seed^0x66aa77),leftNoise=makeNoise1D(seed^0x112233),rightNoise=makeNoise1D(seed^0x4455aa);
const roughness=clamp(.22+env.flow*.26+env.alienness*.34+env.toxicity*.14,0,1);
const groundRand=new Rand((seed^0x5eedc0de)>>>0),groundRoll=groundRand.next();
let groundStyle=groundRoll<.24?'edge':groundRoll<.5?'bumps':groundRoll<.7?'smallPeak':groundRoll<.88?'bigPeak':'mixed';
const peaks=[];const addPeak=(minH,maxH,minW,maxW)=>peaks.push({center:groundRand.range(.18,.82)*W,width:Math.max(12,groundRand.range(minW,maxW)*W),height:groundRand.range(minH,maxH)*H});
if(groundStyle==='smallPeak')addPeak(.07,.16,.07,.16);
else if(groundStyle==='bigPeak')addPeak(.2,.44,.1,.22);
else if(groundStyle==='mixed'){const pc=1+Math.floor(groundRand.next()*3);for(let i=0;i<pc;i++){if(groundRand.chance(.35))addPeak(.18,.38,.09,.2);else addPeak(.05,.16,.06,.15);}}
const groundBase=H*clamp(.016+env.depth*.01,.008,.035),groundRelief=H*clamp(.03+roughness*.14+env.richness*.02,.02,.2);
let reliefMult=groundStyle==='edge'?.14:groundStyle==='bumps'?.95:.5,minGroundY=H;
for(let i=0;i<count;i++){const x=i*step,nx=x/Math.max(1,W);
const h=fbm1D(baseNoise,nx*4+seed*1e-5,5,2.1,.52);
const ridgeRaw=fbm1D(ridgeNoise,nx*7+20,4,2.2,.55),ridge=Math.pow(clamp(1-Math.abs(ridgeRaw),0,1),2.35)*.55;
const shelfRaw=fbm1D(shelfNoise,nx*1.6+80,3,2,.5),shelf=smoothstep(.08,.55,shelfRaw)*.22;
const shape=clamp(.18+h*.38+ridge*.75+shelf*.45,0,1);
let pt=0;for(const peak of peaks){const dx=x-peak.center,w=Math.max(1,peak.width);pt+=peak.height*Math.exp(-(dx*dx)/(2*w*w));}
const thickness=groundBase+groundRelief*shape*reliefMult+pt;
const y=clamp(H-thickness,H*.36,H-2);heights[i]=y;if(y<minGroundY)minGroundY=y;}
const smoothed=new Float32Array(count);
for(let i=0;i<count;i++){let s=0,n=0;for(let j=-2;j<=2;j++){const idx=i+j;if(idx>=0&&idx<count){s+=heights[idx];n++;}}smoothed[i]=s/Math.max(1,n);}
minGroundY=H;for(let i=0;i<count;i++)if(smoothed[i]<minGroundY)minGroundY=smoothed[i];
const ceilingBase=H*clamp(.0015+env.alienness*.001,0,.006),ceilingRelief=H*clamp(.002+env.alienness*.01+roughness*.004,0,.03);let maxCeil=0;
for(let i=0;i<count;i++){const x=i*step,nx=x/Math.max(1,W);
const maskRaw=fbm1D(ceilingNoise,nx*3.1+140,4,2,.5),mask=smoothstep(.38,.86,maskRaw);
const detail=fbm1D(baseNoise,nx*9+200,3,2.2,.5)*.25;
let ch=ceilingBase+ceilingRelief*clamp(mask+detail*mask,0,1);ch=clamp(ch,0,H*.055);ceilingHeights[i]=ch;if(ch>maxCeil)maxCeil=ch;}
const wallBase=W*clamp(.004+roughness*.004,.002,.012),wallRelief=W*clamp(.012+roughness*.035+env.alienness*.02,0,.055);let maxLeft=0,maxRight=0;
for(let j=0;j<wallCount;j++){const y=j*wallStep,ny=y/Math.max(1,H);
const lh=fbm1D(leftNoise,ny*3.6+300,4,2,.52),lr=fbm1D(ridgeNoise,ny*8+340,3,2.2,.55);
const lshape=clamp(.18+lh*.45+Math.pow(clamp(1-Math.abs(lr),0,1),2.2)*.4,0,1);
let lw=wallBase+wallRelief*lshape;if(env.alienness<.25)lw*=.7;lw=clamp(lw,0,W*.095);leftWidths[j]=lw;if(lw>maxLeft)maxLeft=lw;
const rh=fbm1D(rightNoise,ny*3.8+380,4,2,.52),rr=fbm1D(ridgeNoise,ny*8.4+420,3,2.2,.55);
const rshape=clamp(.18+rh*.45+Math.pow(clamp(1-Math.abs(rr),0,1),2.2)*.4,0,1);
let rw=wallBase+wallRelief*rshape;if(env.alienness<.25)rw*=.7;rw=clamp(rw,0,W*.095);rightWidths[j]=rw;if(rw>maxRight)maxRight=rw;}
const rockRand=new Rand((seed^0x9e3779b9)>>>0);
const rockDensity=clamp(roughness*.65+env.richness*.25+env.flow*.12,0,1);
const rockCount=Math.floor(clamp(W/lerp(160,60,rockDensity),3,34));const rocks=[];
for(let i=0;i<rockCount;i++){let x=rockRand.range(0,W);const gy=sampleH(smoothed,step,x);
const lx=sampleH(leftWidths,wallStep,gy)+4,rx=W-sampleH(rightWidths,wallStep,gy)-4;
if(rx>lx)x=clamp(x,lx,rx);else x=W*.5;
const radius=clamp(Math.pow(rockRand.next(),2.3)*lerp(6,24,roughness)+2,1.5,28),y=gy+radius*.22;
const vCount=Math.floor(rockRand.range(6,11)),vertices=[];
for(let v=0;v<vCount;v++){const a=(v/vCount)*CONFIG.TAU,rad=radius*rockRand.range(.62,1.25);vertices.push({x:Math.cos(a)*rad,y:Math.sin(a)*rad*.62});}
rocks.push({x,y,radius,vertices,hueShift:rockRand.range(-20,20),glow:clamp(env.alienness*rockRand.next()*.35,0,.35)});}
const hue=(204+env.toxicity*55+env.alienness*48)%360;
return{step,wallStep,heights:smoothed,ceilingHeights,leftWidths,rightWidths,rocks,roughness,hue,minGroundY,maxCeil,maxLeft,maxRight};}
function renderTerrain(env){
const W=safeW(),H=safeH();terrainCanvas.width=W;terrainCanvas.height=H;terrainCtx.clearRect(0,0,W,H);
if(!terrain)return;const t=terrain;
const topL=clamp(7+env.light*16+env.richness*5,4,34);
if(t.maxCeil>.5){
terrainCtx.beginPath();terrainCtx.moveTo(0,0);
for(let i=0;i<t.ceilingHeights.length;i++)terrainCtx.lineTo(Math.min(W,i*t.step),t.ceilingHeights[i]);
terrainCtx.lineTo(W,0);terrainCtx.closePath();
const cg=terrainCtx.createLinearGradient(0,0,0,Math.max(8,t.maxCeil+18));
cg.addColorStop(0,`hsla(${t.hue},50%,${topL*.75}%,.58)`);cg.addColorStop(1,`hsla(${(t.hue+18)%360},55%,${topL*.45}%,.24)`);
terrainCtx.fillStyle=cg;terrainCtx.fill();}
if(t.maxLeft>.5){
terrainCtx.beginPath();terrainCtx.moveTo(0,0);terrainCtx.lineTo(t.leftWidths[0],0);
for(let j=1;j<t.leftWidths.length;j++)terrainCtx.lineTo(t.leftWidths[j],Math.min(H,j*t.wallStep));
terrainCtx.lineTo(t.leftWidths[t.leftWidths.length-1],H);terrainCtx.lineTo(0,H);terrainCtx.closePath();
const lg=terrainCtx.createLinearGradient(0,0,Math.max(20,t.maxLeft+25),0);
lg.addColorStop(0,`hsla(${t.hue},45%,${topL*.72}%,.88)`);lg.addColorStop(1,`hsla(${(t.hue+16)%360},48%,${topL*.45}%,.42)`);
terrainCtx.fillStyle=lg;terrainCtx.fill();}
if(t.maxRight>.5){
terrainCtx.beginPath();terrainCtx.moveTo(W,0);terrainCtx.lineTo(W-t.rightWidths[0],0);
for(let j=1;j<t.rightWidths.length;j++)terrainCtx.lineTo(W-t.rightWidths[j],Math.min(H,j*t.wallStep));
terrainCtx.lineTo(W-t.rightWidths[t.rightWidths.length-1],H);terrainCtx.lineTo(W,H);terrainCtx.closePath();
const rg=terrainCtx.createLinearGradient(W,0,W-Math.max(20,t.maxRight+25),0);
rg.addColorStop(0,`hsla(${t.hue},45%,${topL*.72}%,.88)`);rg.addColorStop(1,`hsla(${(t.hue+16)%360},48%,${topL*.45}%,.42)`);
terrainCtx.fillStyle=rg;terrainCtx.fill();}
terrainCtx.beginPath();terrainCtx.moveTo(0,t.heights[0]);
for(let i=1;i<t.heights.length;i++)terrainCtx.lineTo(Math.min(W,i*t.step),t.heights[i]);
terrainCtx.lineTo(W,H);terrainCtx.lineTo(0,H);terrainCtx.closePath();
const gg=terrainCtx.createLinearGradient(0,Math.max(0,t.minGroundY-6),0,H);
gg.addColorStop(0,`hsla(${t.hue},42%,${topL}%,.98)`);gg.addColorStop(.35,`hsla(${(t.hue+14)%360},48%,${topL*.62}%,.98)`);gg.addColorStop(1,`hsla(${(t.hue+28)%360},60%,3%,1)`);
terrainCtx.fillStyle=gg;terrainCtx.fill();
for(let layer=1;layer<=2;layer++){
terrainCtx.beginPath();
for(let i=0;i<t.heights.length;i++){const x=Math.min(W,i*t.step),y=t.heights[i]+layer*lerp(5,12,t.roughness)+Math.sin(i*.32+layer*2.1)*2;
if(i===0)terrainCtx.moveTo(x,y);else terrainCtx.lineTo(x,y);}
terrainCtx.lineTo(W,H);terrainCtx.lineTo(0,H);terrainCtx.closePath();
terrainCtx.fillStyle=`hsla(${(t.hue+layer*14)%360},48%,${Math.max(3,topL-layer*4)}%,.12)`;terrainCtx.fill();}
terrainCtx.beginPath();
for(let i=0;i<t.heights.length;i++){const x=Math.min(W,i*t.step);if(i===0)terrainCtx.moveTo(x,t.heights[i]);else terrainCtx.lineTo(x,t.heights[i]);}
terrainCtx.strokeStyle=`hsla(${(t.hue-15+360)%360},70%,${topL+18}%,${.12+env.light*.16})`;
terrainCtx.lineWidth=1.5;terrainCtx.stroke();
for(const rock of t.rocks){
terrainCtx.save();terrainCtx.translate(rock.x,rock.y);
terrainCtx.beginPath();terrainCtx.moveTo(rock.vertices[0].x,rock.vertices[0].y);
for(let i=1;i<rock.vertices.length;i++)terrainCtx.lineTo(rock.vertices[i].x,rock.vertices[i].y);
terrainCtx.closePath();
const rockL=clamp(7+env.light*10,4,22);
terrainCtx.fillStyle=`hsla(${(t.hue+rock.hueShift+360)%360},26%,${rockL}%,.92)`;terrainCtx.fill();
if(rock.glow>.02){
terrainCtx.globalCompositeOperation='lighter';const glowR=rock.radius*2.1;
const grad=terrainCtx.createRadialGradient(0,0,0,0,0,Math.max(1,glowR));
grad.addColorStop(0,`hsla(${(t.hue+60)%360},100%,70%,${rock.glow*.12})`);grad.addColorStop(1,`hsla(${(t.hue+60)%360},100%,70%,0)`);
terrainCtx.fillStyle=grad;terrainCtx.beginPath();terrainCtx.arc(0,0,glowR,0,CONFIG.TAU);terrainCtx.fill();
terrainCtx.globalCompositeOperation='source-over';}
terrainCtx.restore();}
const sr=new Rand((env.seed^0xd1ce)>>>0);
const sc=Math.floor(clamp(W*lerp(.06,.24,env.richness),30,380));
for(let i=0;i<sc;i++){let x=sr.range(0,W);const yBase=groundYAt(x);
const lx=leftWallXAt(yBase)+3,rx=rightWallXAt(yBase)-3;if(rx>lx)x=clamp(x,lx,rx);
const y=yBase+sr.range(-3,12),r=sr.range(.35,1.3);
terrainCtx.fillStyle=`hsla(${(t.hue+sr.range(-20,30)+360)%360},60%,${topL+18}%,${sr.range(.03,.09)})`;
terrainCtx.beginPath();terrainCtx.arc(x,y,r,0,CONFIG.TAU);terrainCtx.fill();}}
function buildTerrain(env){terrain=generateTerrainData(env);renderTerrain(env);}
const DEFAULT_GENES={height:[90,35],thickness:[4.5,2],flex:[.5,.2],branchProb:[.35,.18],maxDepth:[2.4,.9],branchAngle:[.55,.25],curl:[.2,.15],symmetry:[0,.5],leafDensity:[.4,.2],leafSize:[6.5,2.5],leafAspect:[1,.4],buoyancy:[.25,.2],glow:[.08,.08],translucency:[.4,.25],hue:[160,70],sat:[55,25]};
const ARCHETYPES=[
{id:'flow_streamliner',weight:e=>.12+e.flow*1.3+(1-e.depth)*.12,bodyPlan:'rooted',genes:{height:[75,26],thickness:[4,1.8],flex:[.86,.08],branchProb:[.18,.1],maxDepth:[1.8,.7],branchAngle:[.32,.14],curl:[.12,.08],leafDensity:[.22,.12],leafSize:[6.5,2.2],buoyancy:[.14,.1],glow:[.04,.04],hue:[170,45]}},
{id:'phototropic_canopy',weight:e=>.1+e.light*1.05+(1-e.flow)*.45+e.nutrients*.25,bodyPlan:'rooted',genes:{height:[150,55],thickness:[5.5,2.5],flex:[.52,.16],branchProb:[.42,.16],maxDepth:[3.1,.9],branchAngle:[.7,.24],curl:[.18,.12],leafDensity:[.62,.18],leafSize:[9,3.2],buoyancy:[.3,.16],glow:[.06,.06],hue:[130,50]}},
{id:'deep_sparse',weight:e=>.08+e.depth*1.15+(1-e.light)*.65+e.toxicity*.12,bodyPlan:'rooted',genes:{height:[120,60],thickness:[2.8,1.2],flex:[.65,.18],branchProb:[.2,.12],maxDepth:[2.5,.9],branchAngle:[.45,.18],curl:[.35,.2],leafDensity:[.16,.1],leafSize:[4.5,1.8],buoyancy:[.2,.14],glow:[.22,.16],translucency:[.65,.2],hue:[205,55]}},
{id:'floating_mat',weight:e=>.07+(1-e.flow)*.7+e.nutrients*.8+e.light*.3,bodyPlan:'floating',genes:{height:[70,30],thickness:[3.2,1.5],flex:[.75,.14],branchProb:[.55,.18],maxDepth:[2.8,.9],branchAngle:[1.05,.25],curl:[.32,.18],leafDensity:[.72,.18],leafSize:[7.5,2.8],buoyancy:[.75,.15],glow:[.1,.08],hue:[150,55]}},
{id:'crevice_clinger',weight:e=>.1+e.alienness*.75+e.flow*.35+(1-e.light)*.3,bodyPlan:'rooted',genes:{height:[70,32],thickness:[3.4,1.6],flex:[.7,.16],branchProb:[.35,.16],maxDepth:[2.8,.9],branchAngle:[.78,.26],curl:[.42,.2],leafDensity:[.36,.16],leafSize:[5.8,2.4],buoyancy:[.22,.14],glow:[.2,.16],hue:[190,60]}},
{id:'toxic_alien',weight:e=>.05+e.toxicity*.9+e.alienness*1.1+e.depth*.15,bodyPlan:'rooted',genes:{height:[95,50],thickness:[4.6,2.4],flex:[.6,.2],branchProb:[.38,.18],maxDepth:[3.2,1],branchAngle:[.85,.3],curl:[.65,.22],leafDensity:[.36,.18],leafSize:[6.5,2.8],buoyancy:[.45,.2],glow:[.5,.22],translucency:[.65,.2],hue:[285,75]}}];
function biomeForArch(id){if(['floating_mat','flow_streamliner'].includes(id))return'surface';if(['deep_sparse','toxic_alien'].includes(id))return'abyss';return'reef';}
const RICHNESS_PRESETS={restricted:.05,lean:.28,balanced:.52,rich:.76,lush:.94};
const RICHNESS_LABELS={restricted:'Restricted',lean:'Lean',balanced:'Balanced',rich:'Rich',lush:'Lush'};
function seedRichness(seed){const r=new Rand((seed>>>0)^0x9e3779b9),cat=r.next(),jit=r.next();
if(cat<.22)return{value:clamp(.04+jit*.14,0,1),label:'Restricted'};
if(cat<.44)return{value:clamp(.24+jit*.14,0,1),label:'Lean'};
if(cat<.72)return{value:clamp(.45+jit*.14,0,1),label:'Balanced'};
if(cat<.9)return{value:clamp(.65+jit*.16,0,1),label:'Rich'};
return{value:clamp(.86+jit*.12,0,1),label:'Lush'};}
function getRichness(seed,mode){if(mode==='auto')return seedRichness(seed);
return{value:RICHNESS_PRESETS[mode]||.5,label:RICHNESS_LABELS[mode]||'Custom'};}
function chooseNutrition(arch,env,rng){return rng.pickWeighted([
{item:'photo',w:.55+env.light*.85+(arch.id==='phototropic_canopy'?1.15:0)},
{item:'mixotroph',w:.22+env.alienness*.35+env.nutrients*.25},
{item:'chemo',w:.08+env.toxicity*.7+env.nutrients*.38+env.depth*.3+env.alienness*.55+(arch.id==='toxic_alien'?.9:0)},
{item:'detritus',w:.08+env.nutrients*.55+env.flow*.3+(1-env.light)*.45+(arch.id==='floating_mat'?.35:0)},
{item:'filter',w:.06+env.flow*.75+env.nutrients*.35+(1-env.light)*.18+(arch.id==='flow_streamliner'?.55:0)}]);}
function chooseSizeStrategy(nut,arch,env,rng){
if(rng.chance(.12+env.light*.18+(arch.id==='phototropic_canopy'?.16:0)))return'compact';
if(rng.chance(.1+(nut==='chemo'?.18:0)+(nut==='filter'?.14:0)+(arch.id==='deep_sparse'?.24:0)))return'reach';
if(rng.chance(.1+(nut==='detritus'?.18:0)+(nut==='mixotroph'?.14:0)+(arch.id==='floating_mat'?.18:0)))return'bulk';
return'balanced';}
function nutritionHueOffset(n){return n==='chemo'?42:n==='detritus'?18:n==='filter'?10:n==='mixotroph'?14:0;}
function makeAnchorWeights(archId,bodyPlan,env,rng){
if(bodyPlan==='floating')return{floating:1};
let g=1,l=.22,r=.22,c=.05;
if(archId==='crevice_clinger'){g=.45;l=1.15;r=1.15;c=.35;}
else if(archId==='toxic_alien'){g=.8;l=.7;r=.7;c=.22;}
else if(archId==='deep_sparse'){g=1.2;l=.35;r=.35;c=.1;}
else if(archId==='flow_streamliner'){g=1.35;l=.14;r=.14;c=.02;}
const wb=.35+env.alienness*.55+env.richness*.3+rng.next()*.12;
l*=wb;r*=wb;c*=.3+env.alienness*.65+rng.next()*.1;
return{ground:g,leftWall:l,rightWall:r,ceiling:c};}
function pickAnchor(w,rng){const items=[];for(const k in w)items.push({item:k,w:Math.max(0,w[k])});return rng.pickWeighted(items);}
function generateSpeciesPool(env){
const count=clamp(Math.floor(lerp(5,30,env.richness)),3,30);const pool=[];
for(let i=0;i<count;i++){
const br=new Rand((env.seed^(0x9e3779b9+i*104729))>>>0);
const arch=br.pickWeighted(ARCHETYPES.map(a=>({item:a,w:Math.max(0,a.weight(env))+br.next()*.18})));
const genome={bodyPlan:arch.bodyPlan||'rooted'};
for(const key in CONFIG.PLANT_LIMITS){const[min,max]=CONFIG.PLANT_LIMITS[key];const dist=(arch.genes&&arch.genes[key])||DEFAULT_GENES[key];genome[key]=br.gauss(dist[0],dist[1],min,max);}
const blueprint={maxDepth:genome.maxDepth,branchAngle:genome.branchAngle,curl:genome.curl,branchProb:genome.branchProb,symmetry:genome.symmetry};
const aw=makeAnchorWeights(arch.id,genome.bodyPlan,env,br);
const pa=pickAnchor(aw,br);
const vc=clamp(.06+env.alienness*.18+(arch.id==='crevice_clinger'?.28:0)+(pa==='ground'?.04:.2),0,.8);
const nut=chooseNutrition(arch,env,br);
const ss=chooseSizeStrategy(nut,arch,env,br);
const comp=ss==='compact'?br.range(.55,.95):br.range(0,.22);
pool.push({id:i,archetypeId:arch.id,genome,blueprint,anchorWeights:aw,preferredAnchor:pa,vineChance:vc,
abundance:br.range(.6,1.7)*lerp(.7,1.35,env.richness),patchRadius:br.range(.05,.2),preferredFloatT:br.range(.2,.7),
nutrition:nut,sizeStrategy:ss,compactness:comp,homeBiome:biomeForArch(arch.id)});}
return pool;}
function generatePatches(env,pool){
const pr=new Rand((env.seed^0x7a7c4e5)>>>0);
const bp=Math.min(pool.length,Math.max(4,env.plants)),ep=Math.floor(env.plants/8),pc=clamp(bp+ep,1,70);
const patches=[],si=pool.map(s=>({item:s,w:s.abundance}));
if(pc>=pool.length){for(const sp of pool)patches.push(makePatch(env,sp,pr));}
else{for(let i=0;i<pc;i++)patches.push(makePatch(env,pr.pickWeighted(si),pr));}
let extra=pc-patches.length;while(extra>0){patches.push(makePatch(env,pr.pickWeighted(si),pr));extra--;}
return patches;}
function makePatch(env,species,rng){
const W=safeW(),H=safeH();
const radius=Math.max(18,species.patchRadius*Math.min(W,H)*rng.range(.7,1.3));
const biome=BIOME_DEFS[species.homeBiome||'reef'];
let yMin=H*biome.yMin+30,yMax=H*biome.yMax-30;if(yMax<=yMin){yMin=H*.3;yMax=H*.7;}
let anchor=species.preferredAnchor;
if(species.genome.bodyPlan!=='floating'&&rng.chance(.25))anchor=pickAnchor(species.anchorWeights,rng);
let cx=W*.5,cy=H*.5;
if(anchor==='floating'){cx=rng.range(W*.1,W*.9);cy=lerp(yMin,Math.min(yMax,H*.4),species.preferredFloatT)+rng.range(-H*.04,H*.04);}
else if(anchor==='ground'){cx=rng.range(W*.08,W*.92);cy=clamp(groundYAt(cx),yMin,yMax);}
else if(anchor==='leftWall'){cy=rng.range(yMin,yMax);cx=leftWallXAt(cy)+radius*.08;}
else if(anchor==='rightWall'){cy=rng.range(yMin,yMax);cx=rightWallXAt(cy)-radius*.08;}
else if(anchor==='ceiling'){cx=rng.range(W*.1,W*.9);cy=clamp(ceilingYAt(cx),yMin,yMax);}
return{species,anchor,cx,cy,radius,weight:species.abundance*rng.range(.75,1.35)};}
function placeAtAnchor(anchor,cx,cy,radius,rng,bodyPlan,pheno){
const W=safeW(),H=safeH();
const out={anchor,baseAngle:-Math.PI/2,targetAngle:-Math.PI/2,surfaceScale:1};
if(bodyPlan==='floating'||anchor==='floating'){
out.anchor='floating';
let x=cx+rng.gauss(0,radius*.3),y=cy+rng.gauss(0,radius*.22);
y=clamp(y,Math.max(18,ceilingYAt(x)+18),Math.max(19,groundYAt(x)-22));
const lx=leftWallXAt(y)+14,rx=rightWallXAt(y)-14;if(rx>lx)x=clamp(x,lx,rx);else x=W*.5;
out.x=x;out.y=y;out.baseAngle=rng.range(0,CONFIG.TAU);out.targetAngle=out.baseAngle;out.surfaceScale=1;return out;}
if(anchor==='ground'){
let lX=leftWallXAt(H*.97)+14,rX=rightWallXAt(H*.97)-14;if(rX<=lX){lX=W*.25;rX=W*.75;}
out.x=clamp(cx+rng.gauss(0,radius*.35),lX,rX);out.y=groundYAt(out.x)+rng.range(-1,4);
out.baseAngle=-Math.PI/2;out.targetAngle=-Math.PI/2+(pheno?pheno.currentLean:0);out.surfaceScale=1;
}else if(anchor==='leftWall'){
out.y=clamp(cy+rng.gauss(0,radius*.35),H*.14,H*.96);out.x=leftWallXAt(out.y)+rng.range(-2,4);
out.baseAngle=0;out.targetAngle=rng.range(-.55,.35);out.surfaceScale=.6;
}else if(anchor==='rightWall'){
out.y=clamp(cy+rng.gauss(0,radius*.35),H*.14,H*.96);out.x=rightWallXAt(out.y)+rng.range(-4,2);
out.baseAngle=Math.PI;out.targetAngle=Math.PI+rng.range(-.55,.35);out.surfaceScale=.6;
}else{
let lX=leftWallXAt(H*.06)+18,rX=rightWallXAt(H*.06)-18;if(rX<=lX){lX=W*.3;rX=W*.7;}
out.x=clamp(cx+rng.gauss(0,radius*.35),lX,rX);out.y=ceilingYAt(out.x)+rng.range(-1,3);
out.baseAngle=Math.PI/2;out.targetAngle=Math.PI/2+rng.range(-.35,.35);out.surfaceScale=.52;}
return out;}
class Plant{
constructor(env,worldSeed,index,species,patch){
this.env=env;this.species=species;this.patch=patch;
this.rng=new Rand((worldSeed+index*7919+env.plants*13+((species&&species.id)||0)*101)>>>0);
this.anchor='ground';this.baseAngle=-Math.PI/2;this.targetAngle=-Math.PI/2;this.surfaceScale=1;this.isVine=false;
if(species){
this.archetype={id:species.archetypeId,bodyPlan:species.genome.bodyPlan};
this.genome={...species.genome};Object.assign(this.genome,species.blueprint);
this.nutrition=species.nutrition||'photo';this.sizeStrategy=species.sizeStrategy||'balanced';this.compactness=species.compactness||0;
}else{
this.selectArchetype();this.sampleGenome();
this.nutrition=chooseNutrition(this.archetype,this.env,this.rng);
this.sizeStrategy=chooseSizeStrategy(this.nutrition,this.archetype,this.env,this.rng);
this.compactness=this.sizeStrategy==='compact'?this.rng.range(.55,.95):this.rng.range(0,.22);}
this.mutateGenome();this.solvePhenotype();this.place();this.build();}
selectArchetype(){this.archetype=this.rng.pickWeighted(ARCHETYPES.map(a=>({item:a,w:Math.max(0,a.weight(this.env))+this.rng.next()*.18})));}
sampleGenome(){this.genome={bodyPlan:this.archetype.bodyPlan||'rooted'};
for(const k in CONFIG.PLANT_LIMITS){const[min,max]=CONFIG.PLANT_LIMITS[k];const dist=(this.archetype.genes&&this.archetype.genes[k])||DEFAULT_GENES[k];this.genome[k]=this.rng.gauss(dist[0],dist[1],min,max);}}
mutateGenome(){const m=this.env.mutation;if(m<=0)return;const bk=['maxDepth','branchAngle','curl','branchProb','symmetry'];
for(const k in CONFIG.PLANT_LIMITS){if(this.species&&bk.includes(k))continue;
if(this.rng.chance(m*.55)){const[min,max]=CONFIG.PLANT_LIMITS[k];this.genome[k]=clamp(this.genome[k]+this.rng.gauss(0,(max-min)*.06*m),min,max);}}}
solvePhenotype(){
const g=this.genome,e=this.env,rich=typeof e.richness==='number'?e.richness:.5;
const nut=this.nutrition||'photo',strat=this.sizeStrategy||'balanced',comp=clamp(this.compactness||0,0,1);
const photo=nut==='photo'||nut==='mixotroph';
const le=clamp(e.light,0,1),ce=clamp(e.nutrients*.35+e.toxicity*.3+e.depth*.2+e.flow*.15,0,1),de=clamp(e.nutrients*.38+e.flow*.34+(1-e.light)*.28,0,1),fe=clamp(e.flow*.55+e.nutrients*.35+(1-e.depth)*.1,0,1);
let energy=.5;
if(nut==='photo')energy=le;else if(nut==='mixotroph')energy=clamp(le*.6+Math.max(ce,de)*.55,0,1);else if(nut==='chemo')energy=ce;else if(nut==='detritus')energy=de;else if(nut==='filter')energy=fe;
const eq=clamp(energy*.78+rich*.22,0,1),stress=clamp(1-eq,0,1);
let ll=photo?lerp(.28,1.3,e.light):lerp(.9,1.08,1-e.light);
let dl=photo?lerp(1.18,.42,e.depth):(nut==='chemo'?lerp(.88,1.22,e.depth):lerp(1.05,.82,e.depth));
let nl=photo?lerp(.55,1.35,e.nutrients):lerp(.75,1.35,e.nutrients);
let rf=1,bf=1;
if(strat==='reach'){rf=lerp(1,2.6,stress);bf=lerp(1,.55,stress);}
else if(strat==='bulk'){rf=lerp(1,.68,stress);bf=lerp(1,2.4,stress);}
else if(strat==='compact'){rf=lerp(.82,.42,comp);bf=lerp(1,1.18,comp);}
else{rf=lerp(.95,1.35,stress*.45);bf=lerp(.95,1.25,stress*.35);}
const chp=lerp(1,.28,comp);
const p={};const maxH=Math.max(90,safeH()*(strat==='reach'?.95:.68));
p.height=clamp(g.height*ll*dl*nl*lerp(.7,1.22,rich)*rf*chp,14,maxH);
p.radius=g.bodyPlan==='floating'?p.height*clamp(.34*bf,.22,.8):p.height;
p.thickness=clamp(g.thickness*lerp(.62,1.22,e.nutrients)*lerp(.85,1.12,rich)*bf,.4,16);
p.flex=clamp(g.flex*.62+e.flow*.44,0,1);
p.branchProb=clamp(g.branchProb*lerp(.45,1.3,e.nutrients)*lerp(1.05,.55,e.flow)*lerp(.55,1.45,rich)*(strat==='bulk'?1.18:1)*(strat==='reach'?.82:1),0,1);
p.maxDepth=clamp(Math.round(g.maxDepth+(rich-.5)+(strat==='bulk'?.5:0)-comp*.7),1,4);
p.branchAngle=g.branchAngle;
p.curl=clamp(g.curl*.55+e.alienness*.45,0,1);
p.leafDensity=clamp(g.leafDensity*lerp(.35,1.25,photo?e.light:eq)*lerp(1.12,.5,e.flow)*lerp(.42,1.62,rich)*(strat==='compact'?lerp(1,1.45,comp):1),0,1);
p.leafSize=g.leafSize*lerp(.55,1.25,photo?e.light:eq)*lerp(1.15,.65,e.flow)*lerp(.68,1.22,rich)*(strat==='bulk'?lerp(1,1.75,stress):1)*(strat==='reach'?lerp(1,.72,stress):1);
const lb=g.bodyPlan==='floating'?p.radius:p.height;
const mlb=clamp(lb*.085+rich*2,1.8,12.5);
const ml=clamp(mlb*(strat==='bulk'?lerp(1,1.55,stress):1),1.8,22);
p.leafSize=clamp(p.leafSize,1.1,ml);
p.leafAspect=clamp(g.leafAspect,.2,2.4);
p.buoyancy=clamp(g.buoyancy*lerp(1.1,.7,e.depth)*lerp(.85,1.15,rich),0,1);
p.glow=clamp(g.glow*.36+e.alienness*.42+(1-e.light)*.22+e.toxicity*.1+rich*.06+(nut==='chemo'?.1:0),0,1);
p.translucency=g.translucency;
p.currentLean=e.flow*lerp(.12,.9,p.flex)*(g.bodyPlan==='rooted'?1:.25);
let h=g.hue+e.depth*65+e.toxicity*e.alienness*125+nutritionHueOffset(nut);
h%=360;if(h<0)h+=360;p.hue=h;
p.baseSat=clamp(g.sat*.55+e.alienness*22+rich*8,5,100);
p.baseLight=clamp(9+rich*4-e.depth*15+p.glow*16+(photo?e.light*6:0),4,82);
p.baseAlpha=clamp(.42+(1-p.translucency)*.42,.22,.94);
p.phase=this.rng.range(0,CONFIG.TAU);
p.swaySpeed=lerp(.45,1.5,e.flow)+p.glow*.2;
this.phenotype=p;}
chooseAnchor(){const e=this.env;
const w=.16+e.alienness*.18+e.richness*.1+e.flow*.05;
const c=.02+e.alienness*.06+(1-e.light)*.02;
this.anchor=this.rng.pickWeighted([{item:'ground',w:1},{item:'leftWall',w},{item:'rightWall',w},{item:'ceiling',w:c}]);}
place(){if(this.patch)this.placeFromPatch();else this.placeWild();this.applyVineLogic();this.applyZScaleAndCaps();}
placeFromPatch(){const p=this.patch;
const pl=placeAtAnchor(p.anchor,p.cx,p.cy,p.radius,this.rng,this.genome.bodyPlan,this.phenotype);
this.anchor=pl.anchor;this.x=pl.x;this.y=pl.y;this.baseAngle=pl.baseAngle;this.targetAngle=pl.targetAngle;this.surfaceScale=pl.surfaceScale;}
placeWild(){const W=safeW(),H=safeH();
if(this.genome.bodyPlan==='floating'){
const pl=placeAtAnchor('floating',this.rng.range(W*.1,W*.9),this.rng.range(H*.16,H*.58),40,this.rng,this.genome.bodyPlan,this.phenotype);
this.anchor=pl.anchor;this.x=pl.x;this.y=pl.y;this.baseAngle=pl.baseAngle;this.targetAngle=pl.targetAngle;this.surfaceScale=pl.surfaceScale;return;}
this.chooseAnchor();
const pl=placeAtAnchor(this.anchor,W*.5,H*.5,Math.min(W,H)*.42,this.rng,this.genome.bodyPlan,this.phenotype);
this.x=pl.x;this.y=pl.y;this.baseAngle=pl.baseAngle;this.targetAngle=pl.targetAngle;this.surfaceScale=pl.surfaceScale;}
applyVineLogic(){
if(this.genome.bodyPlan==='floating'){this.isVine=false;return;}
const e=this.env,rich=typeof e.richness==='number'?e.richness:.5;
let vc;
if(this.species)vc=this.species.vineChance;
else{const ab=this.archetype&&(this.archetype.id==='crevice_clinger'||this.archetype.id==='toxic_alien')?.18:.05;
const avb=this.anchor==='ground'?.08:this.anchor==='ceiling'?.2:.26;
vc=clamp(.08+e.alienness*.2+rich*.1+ab+avb,0,.75);}
this.isVine=this.rng.chance(vc);
if(!this.isVine)return;
const p=this.phenotype;
if(this.anchor==='leftWall'||this.anchor==='rightWall'){const v=this.rng.chance(.62)?-Math.PI/2:Math.PI/2;
this.baseAngle=v+this.rng.range(-.55,.55);this.targetAngle=v+this.rng.range(-.28,.28);}
else if(this.anchor==='ceiling'){const h=this.rng.chance(.5)?0:Math.PI;
this.baseAngle=h+this.rng.range(-.45,.45);this.targetAngle=h+this.rng.range(-.25,.25);}
else{const h=this.rng.chance(.5)?0:Math.PI;const up=this.rng.chance(.65);
this.baseAngle=h+this.rng.range(-.35,.35);this.targetAngle=h+(up?this.rng.range(-.85,-.15):this.rng.range(.1,.65));}
p.height*=lerp(1.05,1.3,rich);p.thickness*=.72;p.flex=clamp(p.flex*1.15,0,1);p.curl=clamp(p.curl*.55+.45,0,1);
p.branchProb=clamp(p.branchProb*1.18,0,1);p.leafDensity=clamp(p.leafDensity*1.12,0,1);p.leafSize*=.85;
p.maxDepth=clamp(p.maxDepth+1,1,5);}
applyZScaleAndCaps(){
const W=safeW(),H=safeH();
this.z=this.rng.range(.65,1.35);
this.phenotype.height*=this.z;this.phenotype.radius*=this.z;this.phenotype.thickness*=this.z;
if(this.species){const hj=this.rng.range(.94,1.06);this.phenotype.height*=hj;this.phenotype.thickness*=this.rng.range(.95,1.05);
this.phenotype.leafSize*=this.rng.range(.94,1.06);if(this.genome.bodyPlan==='floating')this.phenotype.radius*=hj;}
if(this.genome.bodyPlan!=='floating'){
this.phenotype.height*=this.surfaceScale;this.phenotype.thickness*=Math.sqrt(this.surfaceScale);
let ml=Infinity;
if(this.anchor==='ground')ml=Math.max(24,this.y-ceilingYAt(this.x)-16);
else if(this.anchor==='leftWall'){ml=Math.max(18,rightWallXAt(this.y)-this.x-W*.04);ml=Math.min(ml,W*.36);}
else if(this.anchor==='rightWall'){ml=Math.max(18,this.x-leftWallXAt(this.y)-W*.04);ml=Math.min(ml,W*.36);}
else if(this.anchor==='ceiling'){ml=Math.max(18,groundYAt(this.x)-this.y-18);ml=Math.min(ml,H*.34);}
if(this.isVine)ml*=1.15;
if(this.sizeStrategy==='reach')ml*=1.25;else if(this.sizeStrategy==='compact')ml*=.78;
if(this.phenotype.height>ml){const s=ml/this.phenotype.height;this.phenotype.height*=s;this.phenotype.thickness*=Math.sqrt(s);}}}
build(){
this.segments=[];this.leaves=[];this.buds=[];
const p=this.phenotype,g=this.genome,rich=typeof this.env.richness==='number'?this.env.richness:.5;
if(g.bodyPlan==='floating'){
const arms=Math.max(3,Math.floor(2+this.rng.range(0,3)+p.buoyancy*3+rich*3));
for(let i=0;i<arms;i++){const a=(i/arms)*CONFIG.TAU+this.rng.range(-.25,.25);
this.branch(0,0,a,p.radius*this.rng.range(.35,.72),p.thickness*this.rng.range(.65,1.05),0,a);}}
else this.branch(0,0,this.baseAngle+this.rng.range(-.14,.14),p.height,p.thickness,0,this.targetAngle+this.rng.range(-.05,.05));}
addLeaf(x,y,angle,rFac){const p=this.phenotype,rng=this.rng;
const len=clamp(p.leafSize*rng.range(.35,.95),1,22);
const bw=Math.max(.35,(p.leafSize/Math.max(.25,p.leafAspect))*rng.range(.28,.75));
this.leaves.push({x,y,angle,len,width:clamp(Math.min(bw,len*.64),.35,15),r:rFac});}
addBud(x,y,width,rFac){const p=this.phenotype,e=this.env,rich=typeof e.richness==='number'?e.richness:.5;
this.buds.push({x,y,r:clamp(width*.34+p.buoyancy*1.4+rich*.4,.45,4.6),rFac});}
branch(x,y,angle,length,width,depth,targetAngle){
if(this.segments.length>600)return;
const p=this.phenotype,g=this.genome,e=this.env,rng=this.rng,rich=typeof e.richness==='number'?e.richness:.5,rs=Math.max(1,p.radius);
if(length<3||width<.3||depth>p.maxDepth){if(rng.chance(.28+p.buoyancy*.28+rich*.12))this.addBud(x,y,width,Math.min(1,Math.hypot(x,y)/rs));return;}
const segs=Math.max(2,Math.floor(length/Math.max(7,16-e.nutrients*6-rich*2)));
let px=x,py=y,a=angle;
for(let i=0;i<segs;i++){const t=i/(segs-1);
a-=angleDiff(a,targetAngle)*(.14-p.curl*.06);
a+=rng.range(-1,1)*p.curl*(this.isVine?.3:.22);
if(g.bodyPlan==='rooted')a+=e.flow*.004;
if(this.isVine){if(this.anchor==='ceiling')a=lerp(a,Math.PI/2,.04);else if(this.anchor==='leftWall'||this.anchor==='rightWall')a=lerp(a,Math.PI/2,.04);}
const step=length/segs,nx=px+Math.cos(a)*step,ny=py+Math.sin(a)*step;
this.segments.push({x1:px,y1:py,x2:nx,y2:ny,w:Math.max(.35,width*(1-t*.42)),r1:Math.min(1,Math.hypot(px,py)/rs),r2:Math.min(1,Math.hypot(nx,ny)/rs)});
if(rng.chance(p.leafDensity*(this.isVine?.17:.14))){const side=rng.chance(.5)?1:-1;this.addLeaf(nx,ny,a+side*rng.range(.45,1.45),Math.min(1,Math.hypot(nx,ny)/rs));}
px=nx;py=ny;}
if(depth<p.maxDepth&&rng.chance(p.branchProb)){
const count=rng.chance(this.isVine?.4:.34)?2:1;
for(let b=0;b<count;b++){
const side=g.symmetry>.25?(rng.chance(.72)?1:-1):(b===0?1:-1);
const spread=p.branchAngle*rng.range(.45,this.isVine?1.7:1.35)*side;
let cl=length*rng.range(.4,this.isVine?.74:.68)*lerp(1.05,.72,e.flow)*lerp(.9,1.15,rich);
if(this.isVine)cl*=rng.range(.8,1.12);
this.branch(px,py,a+spread,cl,width*rng.range(.48,.74),depth+1,targetAngle+spread*.25);}}
else{
if(rng.chance(.2+p.buoyancy*.35+rich*.15))this.addBud(px,py,width*.85,Math.min(1,Math.hypot(px,py)/rs));
if(rng.chance(p.leafDensity*(this.isVine?.38:.32))){const n=Math.floor(rng.range(1,3+rich*2));
for(let i=0;i<n;i++)this.addLeaf(px,py,a+rng.range(-1.25,1.25),Math.min(1,Math.hypot(px,py)/rs));}}}
}
function makeMiniGeometry(species,rng){
let arms=Math.floor(rng.range(2,6)),lenBase=rng.range(4.5,10.5),widthBase=rng.range(.18,.34);
if(species.sizeStrategy==='reach'){arms=Math.floor(rng.range(2,4));lenBase*=1.45;widthBase*=.62;}
else if(species.sizeStrategy==='bulk'){arms=Math.floor(rng.range(3,7));lenBase*=.78;widthBase*=1.55;}
else if(species.sizeStrategy==='compact'){arms=Math.floor(rng.range(4,8));lenBase*=.62;widthBase*=1.05;}
arms=Math.max(2,arms);const leaves=[];
for(let i=0;i<arms;i++){const angle=(i/arms)*CONFIG.TAU+rng.range(-.45,.45);const len=lenBase*rng.range(.55,1.35);
leaves.push({angle,dist:len*.22,len,width:Math.max(.55,len*rng.range(widthBase,widthBase+.14))});}
return{leaves,coreR:rng.range(.7,2.1)};}
function generateFloaters(env,speciesPool,rng){
const W=safeW(),H=safeH();
const count=clamp(Math.floor(typeof env.mini==='number'?env.mini:120),0,250);
const arr=[];
if(!speciesPool||speciesPool.length===0||count===0)return arr;
const items=speciesPool.map(s=>({item:s,w:s.abundance}));
for(let i=0;i<count;i++){
const species=rng.pickWeighted(items);
const r=new Rand((env.seed^(0xF10A7+i*7919))>>>0);
const z=r.range(.35,1.25);
const pos=findWaterPos(r);
const scale=r.range(.18,.55)*lerp(.75,1.25,clamp((z-.35)/.9,0,1));
arr.push({species,x:pos.x,y:pos.y,z,scale,phase:r.range(0,CONFIG.TAU),rot:r.range(0,CONFIG.TAU),spin:r.range(-.35,.35),drift:r.range(.35,1.35),bob:r.range(.4,2.2),geometry:makeMiniGeometry(species,r),alive:true,energy:20+r.range(0,15)});}
return arr;}
function updateFloaters(time){
if(!currentEnv||!floaters.length)return;
const W=safeW(),speed=.1+currentEnv.flow*.85;
for(const f of floaters){
if(!f.alive)continue;
f.x+=speed*f.drift*f.z;f.y+=Math.sin(time*.6+f.phase)*.06*f.z;f.rot+=f.spin*.008*(.5+currentEnv.flow);
if(f.x>W+40)f.x=-40;if(f.x<-40)f.x=W+40;
const top=ceilingYAt(f.x)+8,bot=groundYAt(f.x)-8;
if(bot>top){if(f.y<top)f.y=top+Math.random()*5;if(f.y>bot)f.y=bot-Math.random()*5;}}
for(let i=floaters.length-1;i>=0;i--)if(!floaters[i].alive)floaters.splice(i,1);}
function drawFloater(f,time){
if(!f.alive)return;
const e=currentEnv,g=f.species.genome;
const df=clamp((f.z-.35)/.9,0,1);
let h=(g.hue||160)+e.depth*65+e.toxicity*e.alienness*125+nutritionHueOffset(f.species.nutrition);
h%=360;if(h<0)h+=360;
const sat=clamp((g.sat||50)*.55+e.alienness*22+e.richness*8,5,100)*lerp(.45,1,df);
const lit=clamp(10+e.light*30+(g.glow||0)*16,4,86)*lerp(.55,1,df);
const alpha=clamp(.1+df*.28,.05,.48);
const bobY=Math.sin(time*.8+f.phase)*f.bob,sway=Math.sin(time*.35+f.phase)*.22;
ctx.save();ctx.translate(f.x,f.y+bobY);ctx.rotate(f.rot+sway);ctx.scale(f.scale,f.scale);
ctx.fillStyle=`hsla(${h},${sat}%,${lit}%,${alpha})`;
ctx.beginPath();
for(const leaf of f.geometry.leaves){
const cx=Math.cos(leaf.angle)*leaf.dist,cy=Math.sin(leaf.angle)*leaf.dist;
const sx=cx+Math.cos(leaf.angle)*leaf.len,sy=cy+Math.sin(leaf.angle)*leaf.len;
ctx.moveTo(sx,sy);ctx.ellipse(cx,cy,leaf.len,leaf.width,leaf.angle,0,CONFIG.TAU);}
ctx.fill();
ctx.fillStyle=`hsla(${(h+25)%360},${clamp(sat+10,0,100)}%,${clamp(lit+14,0,92)}%,${clamp(alpha+.08,0,.65)})`;
ctx.beginPath();ctx.arc(0,0,f.geometry.coreR,0,CONFIG.TAU);ctx.fill();
ctx.restore();}
function generateGrasses(env,speciesPool,rng){
const W=safeW();
const count=clamp(Math.floor(env.grass||0),0,800);
const arr=[];
if(!terrain||count===0)return arr;
const items=speciesPool&&speciesPool.length?speciesPool.map(s=>({item:s,w:s.abundance})):[];
for(let i=0;i<count;i++){
let x=rng.range(W*.04,W*.96);let gy=groundYAt(x);
let lx=leftWallXAt(gy)+6,rx=rightWallXAt(gy)-6;
if(rx<=lx)continue;
x=clamp(x,lx,rx);gy=groundYAt(x);
const species=items.length?rng.pickWeighted(items):null;
let hue=species?species.genome.hue+nutritionHueOffset(species.nutrition):terrain.hue+rng.range(-20,20);
hue=((hue%360)+360)%360;
const h=rng.range(7,26),bladeCount=Math.floor(rng.range(3,7)),blades=[];
for(let b=0;b<bladeCount;b++)blades.push({ox:rng.range(-4,4),h:h*rng.range(.5,1.15),lean:rng.range(-.4,.4),phase:rng.range(0,CONFIG.TAU)});
arr.push({x,y:gy,h,blades,hue,phase:rng.range(0,CONFIG.TAU),z:rng.range(.6,1.15),width:rng.range(.55,1.5),species});}
arr.sort((a,b)=>a.z-b.z);return arr;}
function drawGrasses(time){
if(!currentEnv||!grasses.length)return;
const e=currentEnv;ctx.lineCap='round';
for(const g of grasses){
const df=clamp((g.z-.6)/.55,0,1);
const alpha=clamp(.2+df*.42,.08,.8);
const light=clamp(12+e.light*26,5,62)*lerp(.5,1,df);
const sat=clamp((g.species?g.species.genome.sat:55)*.62+e.richness*22,8,95)*lerp(.5,1,df);
ctx.strokeStyle=`hsla(${g.hue},${sat}%,${light}%,${alpha})`;
ctx.lineWidth=g.width*lerp(.7,1.15,df);
ctx.beginPath();
for(const b of g.blades){
const sway=Math.sin(time*(.9+e.flow*1.8)+g.phase+b.phase)*(1.5+e.flow*4)*(b.h/Math.max(1,g.h));
const baseX=g.x+b.ox,baseY=g.y;
const midX=baseX+b.lean*b.h*.4+sway*.4,midY=baseY-b.h*.55;
const tipX=baseX+b.lean*b.h+sway,tipY=baseY-b.h;
ctx.moveTo(baseX,baseY);ctx.quadraticCurveTo(midX,midY,tipX,tipY);}
ctx.stroke();}}
function spawnDetritus(x,y,energy,type,size){detritus.push({x,y,vy:.2+Math.random()*.4,energy,type,size:size||2.5,age:0});}
function updateDetritus(dt){
for(let i=detritus.length-1;i>=0;i--){const d=detritus[i];
d.y+=d.vy;d.age+=dt;const gy=groundYAt(d.x);
if(d.y>=gy-2){d.y=gy-2;d.vy=0;}
if(d.energy<=0||d.age>45)detritus.splice(i,1);}}
function drawDetritus(){
for(const d of detritus){const alpha=clamp(1-(d.age/45),.2,.8);
if(d.type==='fish_meat'){
ctx.fillStyle=`rgba(180,120,100,${alpha})`;ctx.beginPath();ctx.arc(d.x,d.y,d.size,0,CONFIG.TAU);ctx.fill();
ctx.fillStyle=`rgba(220,180,160,${alpha*.5})`;ctx.beginPath();ctx.arc(d.x,d.y,d.size*.5,0,CONFIG.TAU);ctx.fill();}
else{ctx.fillStyle=`rgba(140,180,120,${alpha})`;ctx.beginPath();ctx.arc(d.x,d.y,d.size*.7,0,CONFIG.TAU);ctx.fill();}}}
const DIET_COL={grazer:'#7df08c',filter:'#5ad1ff',predator:'#ffb454',omnivore:'#e08cff',detritivore:'#c9b458'};
const PLAN_LABEL={ciliate:'Ciliate',flagellate:'Flagellate',worm:'Worm',radiolarian:'Radiolarian',medusa:'Medusa',crawler:'Crawler',larva:'Larva'};
const FISH_ARCH_LABEL={THUNNIFORM:'Thunniform',ANGUILLIFORM:'Anguilliform',OSTRACIIFORM:'Ostraciiform',CARANGIFORM:'Carangiform',LABRIFORM:'Labriform',SELACHIMORPH:'Selachimorph',OSTARIOPHYSI:'Ostariophysi',PARACANTHOPTERYGII:'Paracanthopterygii'};
const FISH_ARCHETYPES={THUNNIFORM:'THUNNIFORM',ANGUILLIFORM:'ANGUILLIFORM',OSTRACIIFORM:'OSTRACIIFORM',CARANGIFORM:'CARANGIFORM',LABRIFORM:'LABRIFORM',SELACHIMORPH:'SELACHIMORPH',OSTARIOPHYSI:'OSTARIOPHYSI',PARACANTHOPTERYGII:'PARACANTHOPTERYGII'};
let creatureIdCounter=0,fishIdCounter=0;
const PLAN_W=[['ciliate',13],['flagellate',11],['larva',10],['worm',12],['radiolarian',9],['medusa',9],['crawler',11]];
const PLAN_TOTAL=PLAN_W.reduce((a,p)=>a+p[1],0);
function rollCreaturePlan(rng){let r=rng.next()*PLAN_TOTAL;for(let i=0;i<PLAN_W.length;i++){if(r<PLAN_W[i][1])return PLAN_W[i][0];r-=PLAN_W[i][1];}return'ciliate';}
function rollFishArchetype(rng){const r=rng.next();if(r<.15)return FISH_ARCHETYPES.THUNNIFORM;if(r<.25)return FISH_ARCHETYPES.ANGUILLIFORM;if(r<.4)return FISH_ARCHETYPES.CARANGIFORM;if(r<.52)return FISH_ARCHETYPES.LABRIFORM;if(r<.64)return FISH_ARCHETYPES.OSTRACIIFORM;if(r<.76)return FISH_ARCHETYPES.SELACHIMORPH;if(r<.88)return FISH_ARCHETYPES.OSTARIOPHYSI;return FISH_ARCHETYPES.PARACANTHOPTERYGII;}
function makeCreatureGenome(plan,rng){
const g={plan,id:Math.floor(rng.next()*16777215).toString(16).padStart(6,'0'),hue:Math.floor(rng.range(0,360)),sat:Math.floor(rng.range(55,95)),eyes:0,spikes:0,cilia:0,flag:0,segments:0,tentacles:0,legs:0,mouth:'graze',aggression:rng.range(.05,.4),metab:rng.range(.75,1.2)};
switch(plan){
case'ciliate':Object.assign(g,{size:rng.range(5.5,9),speed:rng.range(12,24),agil:rng.range(2,3.4),sense:rng.range(60,110),cilia:Math.floor(rng.range(12,18)),eyes:rng.next()<.45?1:0});break;
case'flagellate':Object.assign(g,{size:rng.range(4,7),speed:rng.range(26,46),agil:rng.range(3,4.6),sense:rng.range(70,120),flag:Math.floor(rng.range(1,2)),eyes:1,mouth:rng.next()<.4?'filter':'graze'});break;
case'worm':Object.assign(g,{size:rng.range(5.5,9),speed:rng.range(14,28),agil:rng.range(2,3),sense:rng.range(70,130),segments:Math.floor(rng.range(5,9))});if(rng.next()<.5){g.mouth='jaws';g.aggression=rng.range(.35,.65);}break;
case'radiolarian':Object.assign(g,{size:rng.range(6,11),speed:rng.range(3,8),agil:.5,sense:rng.range(40,80),mouth:'filter',spikes:Math.floor(rng.range(8,16)),aggression:rng.range(0,.15)});break;
case'medusa':Object.assign(g,{size:rng.range(7,13),speed:rng.range(16,30),agil:rng.range(1,1.8),sense:rng.range(60,110),tentacles:Math.floor(rng.range(4,8)),mouth:rng.next()<.5?'filter':'graze'});break;
case'crawler':Object.assign(g,{size:rng.range(6,10),speed:rng.range(8,15),agil:rng.range(1.6,2.6),sense:rng.range(50,90),legs:Math.floor(rng.range(6,8)),aggression:rng.range(0,.5)});break;
case'larva':Object.assign(g,{size:rng.range(4,6.5),speed:rng.range(30,46),agil:rng.range(3,4.4),sense:rng.range(90,150),cilia:Math.floor(rng.range(10,14)),eyes:rng.next()<.7?1:0,aggression:rng.range(.25,.55)});break;}
g.aggression=clamp(g.aggression,0,1);g.size=clamp(g.size*.4,1.2,12);g.speed*=.9;return g;}
function makeMixedGenome(planA,planB,rng,env){
const g1=makeCreatureGenome(planA,rng),g2=makeCreatureGenome(planB,rng);
const primary=rng.chance(.65)?g1:g2;const g=Object.assign({},primary);
const mix=rng.range(.25,.75);
g.size=clamp(lerp(g1.size,g2.size,mix),1.2,12);
g.speed=clamp(lerp(g1.speed,g2.speed,mix),3,80);
g.agil=clamp(lerp(g1.agil,g2.agil,mix),.4,5);
g.sense=clamp(lerp(g1.sense,g2.sense,mix),26,260);
g.aggression=clamp(lerp(g1.aggression,g2.aggression,mix),0,1);
g.metab=clamp(lerp(g1.metab,g2.metab,mix),.55,1.5);
let hue=lerp(g1.hue,g2.hue,mix);hue+=env.toxicity*18+env.alienness*26;
g.hue=Math.floor(((hue%360)+360)%360);
g.sat=Math.floor(clamp(lerp(g1.sat,g2.sat,mix),45,100));return g;}
function deriveDiet(g){
if(g.plan==='radiolarian'||g.mouth==='filter')return'filter';
if(g.mouth==='jaws'&&g.aggression>.55)return'predator';
if(g.plan==='crawler'&&g.aggression<.3)return'detritivore';
if(g.mouth==='jaws'||g.aggression>.45)return'omnivore';
return'grazer';}
function generateCreatureSpecies(env){
const rng=new Rand((env.seed^0xB10B)>>>0);
const count=clamp(Math.floor(lerp(6,20,env.richness||.5)),4,20);const arr=[];
for(let i=0;i<count;i++){
const planA=rollCreaturePlan(rng);
const planB=rng.chance(.55)?rollCreaturePlan(rng):planA;
const g=makeMixedGenome(planA,planB,rng,env);
const diet=deriveDiet(g);
const sizeNorm=clamp((g.size-1.2)/(12-1.2),0,1);
const flockMax=Math.round(lerp(26,3,sizeNorm)),flockRadius=lerp(78,30,sizeNorm);
let flockStrength=lerp(.95,.16,sizeNorm);
if(diet==='predator')flockStrength*=.22;else if(diet==='omnivore')flockStrength*=.55;else if(diet==='filter')flockStrength*=.92;else if(diet==='detritivore')flockStrength*=.75;
const abundance=lerp(1.55,.65,sizeNorm)*rng.range(.7,1.3);
let homeBiome='reef';if(diet==='detritivore')homeBiome='abyss';else if(diet==='filter'||g.plan==='larva')homeBiome='surface';
arr.push({id:'CS'+i,plan:g.plan,genome:g,diet,hue:g.hue,sat:g.sat,size:g.size,abundance,flockMax,flockRadius,flockStrength,homeBiome});}
return arr;}
function makeIndividualGenome(sp,rng){
const g=Object.assign({},sp.genome);
g.size=clamp(g.size*rng.range(.88,1.12),1.2,12);
g.speed=clamp(g.speed*rng.range(.88,1.12),3,80);
g.sense=clamp(g.sense*rng.range(.88,1.12),26,260);
g.aggression=clamp(g.aggression+rng.range(-.06,.06),0,1);
g.metab=clamp(g.metab+rng.range(-.05,.05),.55,1.5);
g.hue=(g.hue+Math.floor(rng.range(-9,9))+360)%360;return g;}
function makeCreature(genome,x,y,energy,species){
const diet=species?species.diet:deriveDiet(genome);
const maxE=100+genome.size*2.6;
const mendel=(currentEnv&&currentEnv.mendelHue!=null)?hueDist(genome.hue,currentEnv.mendelHue)<30:false;
return{id:++creatureIdCounter,g:genome,species:species||null,diet,x,y,hue:genome.hue,mendel,heading:Math.random()*CONFIG.TAU,energy:energy!==undefined?energy:maxE*.55,maxE,age:0,maturity:9+genome.size*.5,reproCd:Math.random()*5+3,phase:Math.random()*CONFIG.TAU,state:'wander',target:null,fedFlash:0,t:Math.random()*10,sense:genome.sense*(1+.3*genome.eyes)*(genome.eyes?1:.55),hist:[],st:1,dead:false,z:.5+Math.random()*.5,lastX:x,lastY:y,stuckT:0,detourT:0,flockRadius:species?species.flockRadius:45,flockStrength:species?species.flockStrength:.35,flockMax:species?species.flockMax:6,digestion:0,perlinOffset:Math.random()*1000,alarmLevel:0,isJuvenile:Math.random()<.3};}
function spawnCreature(rng){
if(!creatureSpecies.length)return null;
const sp=rng.pickWeighted(creatureSpecies.map(s=>({item:s,w:s.abundance})));
const g=makeIndividualGenome(sp,rng);
const H=safeH(),W=safeW();
const biome=BIOME_DEFS[sp.homeBiome||'reef'];
let yMin=H*biome.yMin+20,yMax=H*biome.yMax-20;if(yMax<=yMin){yMin=H*.3;yMax=H*.7;}
let pos=null;
for(let i=0;i<20;i++){const x=rng.range(W*.1,W*.9),y=rng.range(yMin,yMax);if(isInWater(x,y)){pos={x,y};break;}}
if(!pos)pos=findWaterPos(rng);
const c=makeCreature(g,pos.x,pos.y,undefined,sp);
creatures.push(c);return c;}
function creatureCanEatFloater(c,f){if(c.diet==='predator')return false;if(c.diet==='filter')return f.scale<.4;return true;}
function isBlockedAhead(x,y,heading,dist){return!isInWater(x+Math.cos(heading)*dist,y+Math.sin(heading)*dist);}
function seekMove(c,tx,ty,speed,dt){
const desired=Math.atan2(ty-c.y,tx-c.x);
c.heading=angLerp(c.heading,desired,c.g.agil*dt*1.4);
if(isBlockedAhead(c.x,c.y,c.heading,10+c.g.size)){
c.detourT=.65+Math.random()*.9;
c.heading+=(Math.random()<.5?-1:1)*(Math.PI*.4+Math.random()*.65);
c.target=null;c.state='detour';return;}
moveCreature(c,speed,dt);}
function applyFlocking(c,dt){
if(!c.species||c.state==='flee'||c.detourT>0)return;
const r=c.flockRadius||45,maxN=c.flockMax||6;
const nb=grid.query(c.x,c.y,r*1.5);
let sepX=0,sepY=0,sepCount=0;
let aliX=0,aliY=0,aliCount=0;
let cohX=0,cohY=0,cohCount=0;
for(const e of nb){
if(e.kind!=='creature')continue;
const o=e.obj;if(o===c||o.dead||o.species!==c.species)continue;
const dx=o.x-c.x,dy=o.y-c.y;
const d=Math.hypot(dx,dy);
if(d>r||d<0.01)continue;
if(d<r*.4){
  const strength=1-(d/(r*.4));
  sepX-=(dx/d)*strength;
  sepY-=(dy/d)*strength;
  sepCount++;}
aliX+=Math.cos(o.heading);
aliY+=Math.sin(o.heading);
aliCount++;
cohX+=o.x;
cohY+=o.y;
cohCount++;
if(o.state==='flee'&&o.alarmLevel>.5){
  c.alarmLevel=Math.max(c.alarmLevel,o.alarmLevel*.8);
  if(c.state!=='flee'&&Math.random()<.3){
    c.state='flee';
    c.target=o.target;}}
if(sepCount+aliCount+cohCount>=maxN*2)break;}
const str=c.flockStrength||.4;
if(sepCount>0){
const sepAngle=Math.atan2(sepY,sepX);
c.heading=angLerp(c.heading,sepAngle,3.5*str*dt);}
if(aliCount>0){
const aliAngle=Math.atan2(aliY/aliCount,aliX/aliCount);
c.heading=angLerp(c.heading,aliAngle,2.0*str*dt);}
if(cohCount>0){
const centerX=cohX/cohCount,centerY=cohY/cohCount;
const cohAngle=Math.atan2(centerY-c.y,centerX-c.x);
c.heading=angLerp(c.heading,cohAngle,1.2*str*dt);}
const territorialR=r*2;
const tnb=grid.query(c.x,c.y,territorialR);
let terrX=0,terrY=0,terrCount=0;
for(const e of tnb){
if(e.kind!=='creature')continue;
const o=e.obj;if(o===c||o.dead||o.species!==c.species)continue;
const dx=o.x-c.x,dy=o.y-c.y;
const d=Math.hypot(dx,dy);
if(d>territorialR||d<r||d<0.01)continue;
const strength=(1-(d-r)/(territorialR-r))*.3;
terrX-=(dx/d)*strength;
terrY-=(dy/d)*strength;
terrCount++;}
if(terrCount>0){
const terrAngle=Math.atan2(terrY,terrX);
c.heading=angLerp(c.heading,terrAngle,1.5*dt);}
c.alarmLevel=Math.max(0,c.alarmLevel-dt*.5);}
function wanderCreature(c,g,dt){
c.state='wander';
const time=c.t*.3+c.perlinOffset;
const noiseX=perlin.noise(time*.5,c.id*.1);
const noiseY=perlin.noise(c.id*.1,time*.5);
const wanderAngle=Math.atan2(noiseY,noiseX);
const wanderStrength=c.isJuvenile?1.8:1.0;
const randomWander=(Math.random()-.5)*wanderStrength*.5;
c.heading+=wanderAngle*.15+randomWander;
let sp=g.speed*.55;
if(g.plan==='medusa')sp=g.speed*(.15+Math.max(0,Math.sin(c.t*2+c.phase))*.9);
else if(g.plan==='radiolarian')sp=g.speed*.5;
const circadianPhase=(performance.now()*.0001)%1;
const circadianMult=.7+.3*Math.sin(circadianPhase*CONFIG.TAU);
if(c.isJuvenile)sp*=circadianMult*1.2;
else sp*=circadianMult;
moveCreature(c,sp,dt);}
function moveCreature(c,sp,dt){
if(!currentEnv)return;
const oldX=c.x,oldY=c.y;const flow=currentEnv.flow;
c.x+=Math.cos(c.heading)*sp*dt+(Math.random()-.5)*flow*1.1;
c.y+=Math.sin(c.heading)*sp*dt+(Math.random()-.5)*flow*1.1;
const W=safeW(),H=safeH();
c.x=clamp(c.x,2,W-2);c.y=clamp(c.y,2,H-2);
const margin=c.g.size+4;
const gy=groundYAt(c.x),cy=ceilingYAt(c.x),lx=leftWallXAt(c.y),rx=rightWallXAt(c.y);
if(c.y>gy-margin){c.y=Math.max(2,gy-margin);c.heading=angLerp(c.heading,-Math.PI/2,.65);}
if(c.y<cy+margin){c.y=Math.min(H-2,cy+margin);c.heading=angLerp(c.heading,Math.PI/2,.65);}
if(c.x<lx+margin){c.x=Math.max(2,lx+margin);c.heading=angLerp(c.heading,0,.65);}
if(c.x>rx-margin){c.x=Math.min(W-2,rx-margin);c.heading=angLerp(c.heading,Math.PI,.65);}
if(!isInWater(c.x,c.y)){
if(isInWater(oldX,oldY)){c.x=oldX;c.y=oldY;c.heading+=Math.PI*.5;}
else{const rng=new Rand((Date.now()&0xffffffff)>>>0);const pos=findWaterPos(rng);c.x=pos.x;c.y=pos.y;c.hist.length=0;}}
const moved=Math.hypot(c.x-oldX,c.y-oldY),expected=Math.max(.2,sp*dt);
if(moved<expected*.25){
c.stuckT+=dt;
if(c.stuckT>.28){c.stuckT=0;c.detourT=Math.max(c.detourT,.75+Math.random()*.85);
c.heading+=(Math.random()<.5?-1:1)*(Math.PI*.45+Math.random()*.7);c.target=null;c.state='detour';}}
else c.stuckT=0;
if(c.g.plan==='worm'){const h=c.hist,lp=h[h.length-1];
if(!lp||Math.hypot(c.x-lp.x,c.y-lp.y)>1.6){h.push({x:c.x,y:c.y});while(h.length>60)h.shift();}}}
function mutateCreatureGenome(g){
g.size=clamp(g.size*(.92+Math.random()*.16),1.2,12);
g.speed=clamp(g.speed*(.92+Math.random()*.16),3,80);
g.sense=clamp(g.sense*(.92+Math.random()*.16),26,260);
g.metab=clamp(g.metab*(.94+Math.random()*.12),.55,1.5);
g.aggression=clamp(g.aggression+(Math.random()-.5)*.14,0,1);
g.hue=(g.hue+Math.floor((Math.random()-.5)*28)+360)%360;
if(Math.random()<.05)g.size*=2.5;
g.size=clamp(g.size,1.2,22);}
function updateCreatures(dt){
if(!currentEnv)return;
const speciesCounts={};
for(const c of creatures){
if(c.dead||!c.species)continue;
speciesCounts[c.species.id]=(speciesCounts[c.species.id]||0)+1;}
for(let i=creatures.length-1;i>=0;i--){
const c=creatures[i];
if(c.dead){creatures.splice(i,1);continue;}
c.t+=dt;c.age+=dt;c.reproCd-=dt;
if(c.digestion>0)c.digestion-=dt;
c.fedFlash=Math.max(0,c.fedFlash-dt*.8);
const g=c.g;
const margin=26+g.size;
const gy=groundYAt(c.x),cy=ceilingYAt(c.x),lx=leftWallXAt(c.y),rx=rightWallXAt(c.y);
if(c.y>gy-margin)c.heading=angLerp(c.heading,-Math.PI/2,.18);
if(c.y<cy+margin)c.heading=angLerp(c.heading,Math.PI/2,.18);
if(c.x<lx+margin)c.heading=angLerp(c.heading,0,.18);
if(c.x>rx-margin)c.heading=angLerp(c.heading,Math.PI,.18);
if(c.detourT>0){
c.detourT-=dt;c.state='detour';
if(Math.random()<.1)c.heading+=(Math.random()-.5)*.8;
moveCreature(c,g.speed*.62,dt);}
else{
let threat=null,td=Infinity;
if(g.eyes>0||c.diet==='filter'||c.diet==='detritivore'){
const nb=grid.query(c.x,c.y,c.sense*1.2+20);
for(const e of nb){
if(e.kind==='creature'){
const o=e.obj;if(o===c||o.dead)continue;
if(o.diet!=='predator'&&o.diet!=='omnivore')continue;
if(o.g.size<=c.g.size*1.2)continue;
const d2=(o.x-c.x)**2+(o.y-c.y)**2;
if(d2<(c.sense*.8)**2&&d2<td){td=d2;threat=o;}}
else if(e.kind==='fish'){
const f=e.obj;if(f.dead)continue;
if(f.genome.diet>.25&&f.genome.size*4>c.g.size){
const dx=f.head.x-c.x,dy=f.head.y-c.y,d2=dx*dx+dy*dy;
if(d2<(c.sense*1.2)**2&&d2<td){td=d2;threat={x:f.head.x,y:f.head.y,g:{size:f.genome.size*4}};}}}}}
if(threat){
c.state='flee';
c.alarmLevel=1.0;
c.heading=angLerp(c.heading,Math.atan2(c.y-threat.y,c.x-threat.x),g.agil*dt*1.7);
moveCreature(c,g.speed*1.45,dt);
c.energy-=dt*.8;}
else if(c.diet==='filter'){
c.state='filter';
c.heading+=Math.sin(c.t*.6+c.phase)*.2*dt;
moveCreature(c,g.speed*.4,dt);
const nb=grid.query(c.x,c.y,c.sense*.55);
for(const e of nb){
if(e.kind!=='floater')continue;
const f=e.obj;if(!f.alive)continue;
const d=Math.hypot(c.x-f.x,c.y-f.y);
if(d<c.sense*.55&&d>4){const dx=c.x-f.x,dy=c.y-f.y;f.x+=(dx/d)*20*dt;f.y+=(dy/d)*20*dt;}
if(d<g.size+3&&creatureCanEatFloater(c,f)){c.energy=Math.min(c.maxE,c.energy+f.energy);c.fedFlash=1;f.alive=false;}}}
else if(c.diet==='detritivore'){
c.state='seek';
const nb=grid.query(c.x,c.y,c.sense);
let targetD=null,minD=Infinity;
for(const e of nb){if(e.kind==='detritus'){const d=Math.hypot(e.x-c.x,e.y-c.y);if(d<minD){minD=d;targetD=e.obj;}}}
if(targetD&&minD<c.sense){
seekMove(c,targetD.x,targetD.y,g.speed*1.1,dt);
if(minD<g.size+targetD.size){c.energy=Math.min(c.maxE,c.energy+targetD.energy);c.digestion=2;targetD.energy=0;c.fedFlash=1;}}
else wanderCreature(c,g,dt);}
else if(c.diet==='predator'||c.diet==='omnivore'){
let prey=null,pd=Infinity,food=null,fd=Infinity;
const nb=grid.query(c.x,c.y,c.sense);
for(const e of nb){
if(e.kind==='creature'){
const o=e.obj;if(o===c||o.dead)continue;
if(c.diet==='predator'&&o.g.size>=c.g.size*.8)continue;
if(c.diet==='omnivore'&&o.g.size>=c.g.size*.55)continue;
const d2=(o.x-c.x)**2+(o.y-c.y)**2;
if(d2<pd){pd=d2;prey=o;}}
else if(e.kind==='floater'&&c.diet==='omnivore'){
const f=e.obj;if(!f.alive)continue;
const d2=(f.x-c.x)**2+(f.y-c.y)**2;
if(d2<fd){fd=d2;food=f;}}}
const wantPrey=(!food||c.energy<c.maxE*.6||g.aggression>.7)&&c.digestion<=0;
if(prey&&wantPrey){
c.state='hunt';c.target=prey;
seekMove(c,prey.x,prey.y,g.speed*(c.diet==='predator'?1.12:.95),dt);
if(!prey.dead&&Math.hypot(prey.x-c.x,prey.y-c.y)<g.size*.9+prey.g.size*.5){
prey.dead=true;c.energy=Math.min(c.maxE,c.energy+prey.g.size*2.5+prey.energy*.45);
c.digestion=4+prey.g.size*.5;c.fedFlash=1;worldKills++;}}
else if(food&&c.digestion<=0){
c.state='seek';
seekMove(c,food.x,food.y,g.speed*.9,dt);
if(Math.hypot(food.x-c.x,food.y-c.y)<g.size*.9+3){c.energy=Math.min(c.maxE,c.energy+food.energy);c.digestion=1.5;c.fedFlash=1;food.alive=false;}}
else wanderCreature(c,g,dt);}
else{
c.state='seek';
const nb=grid.query(c.x,c.y,c.sense*1.2);
let targetPlant=null,minD=Infinity;
for(const e of nb){if(e.kind==='plant'){const d=Math.hypot(e.x-c.x,e.y-c.y);if(d<minD){minD=d;targetPlant=e.obj;}}}
if(targetPlant&&minD<c.sense&&c.digestion<=0){
seekMove(c,targetPlant.x,targetPlant.y,g.speed*.8,dt);
if(minD<g.size*2.5){
targetPlant.phenotype.leafDensity=Math.max(.05,targetPlant.phenotype.leafDensity*.96);
targetPlant.phenotype.height=Math.max(10,targetPlant.phenotype.height*.99);
c.energy=Math.min(c.maxE,c.energy+3);c.digestion=.8;c.fedFlash=1;}}
else{
let food=null,fd=Infinity;
for(const e of nb){
if(e.kind!=='floater')continue;
const f=e.obj;if(!f.alive||!creatureCanEatFloater(c,f))continue;
const d2=(f.x-c.x)**2+(f.y-c.y)**2;
if(d2<fd){fd=d2;food=f;}}
if(food&&c.energy<c.maxE*.92&&c.digestion<=0){
c.state='seek';
seekMove(c,food.x,food.y,g.speed,dt);
if(Math.hypot(food.x-c.x,food.y-c.y)<g.size*.9+3){c.energy=Math.min(c.maxE,c.energy+food.energy);c.digestion=1;c.fedFlash=1;food.alive=false;}}
else wanderCreature(c,g,dt);}}
if(c.state!=='flee'&&c.state!=='hunt')applyFlocking(c,dt);}
c.energy-=(.9+g.size*.075+g.speed*.03)*g.metab*dt;
const speciesCount=c.species?(speciesCounts[c.species.id]||0):0;
const carryingCapacity=25;
const crowdedness=speciesCount/carryingCapacity;
const reproMult=crowdedness>1?.2:1-crowdedness*.5;
if(c.energy>c.maxE*.86&&c.age>c.maturity&&c.reproCd<=0&&creatures.length<80&&Math.random()<reproMult){
c.reproCd=9+g.size*.6;c.energy*=.52;
const cg=Object.assign({},c.g);mutateCreatureGenome(cg);
const child=makeCreature(cg,c.x+(Math.random()-.5)*20,c.y+(Math.random()-.5)*20,c.energy*.85,c.species);
if(!isInWater(child.x,child.y)){child.x=c.x;child.y=c.y;}
creatures.push(child);}
if(c.energy<=0||c.age>55+g.size*3.4){
c.dead=true;
spawnDetritus(c.x,c.y,10+g.size*2,'meat',1.5+g.size*.5);}}}
function drawCreature(c){
const g=c.g,s=g.size*clamp(.55+.45*c.age/3,.55,1);
const h=g.hue,sat=g.sat;
const mem=a=>`hsla(${h},${sat}%,62%,${a})`;
const core=a=>`hsla(${h},${sat}%,40%,${a})`;
const rim=a=>`hsla(${h},${Math.min(100,sat+10)}%,72%,${a})`;
const dark=a=>`hsla(${h},${clamp(sat*.9,15,100)}%,9%,${a})`;
const outline=()=>{
ctx.strokeStyle=dark(.26);ctx.lineWidth=1.2;ctx.stroke();
if(c.mendel){
const mp=.16+.28*Math.max(0,Math.sin(c.t*2.6+c.phase));
if(mp>.05){ctx.strokeStyle=`hsla(${h},95%,76%,${mp})`;ctx.lineWidth=1.8;ctx.stroke();}}};
ctx.save();ctx.translate(c.x,c.y);
const facing=(g.plan==='radiolarian')?c.t*.25*((g.spikes%2)?1:-1):c.heading+((g.plan==='medusa')?Math.PI/2:0);
ctx.rotate(facing);
switch(g.plan){
case'ciliate':{
const sq=1+Math.sin(c.t*9+c.phase)*.05;
ctx.strokeStyle=rim(.55);ctx.lineWidth=1;
for(let i=0;i<g.cilia;i++){const a=(i/g.cilia)*CONFIG.TAU;const bx=Math.cos(a)*s,by=Math.sin(a)*s*.72*sq;const w=Math.sin(c.t*13+i*1.4)*1.5;
ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+Math.cos(a)*(3.5+w),by+Math.sin(a)*(3.5+w));ctx.stroke();}
ctx.beginPath();ctx.ellipse(0,0,s,s*.72*sq,0,0,CONFIG.TAU);
const gr=ctx.createRadialGradient(0,0,0,0,0,s*1.3);
gr.addColorStop(0,mem(.9));gr.addColorStop(1,mem(.22));
ctx.fillStyle=gr;ctx.fill();
outline();
ctx.fillStyle=core(.8);ctx.beginPath();ctx.arc(-s*.15,s*.1,s*.3,0,CONFIG.TAU);ctx.fill();break;}
case'flagellate':{
ctx.strokeStyle=rim(.7);ctx.lineWidth=1.1;
for(let k=0;k<g.flag;k++){const off=k*4-2*(g.flag-1);ctx.beginPath();let px=-s*.9,py=off;ctx.moveTo(px,py);
for(let i=1;i<=8;i++){px-=s*.22;py=off+Math.sin(c.t*18-i*1.1+k*2)*3;ctx.lineTo(px,py);}ctx.stroke();}
ctx.beginPath();ctx.moveTo(s*1.15,0);
ctx.bezierCurveTo(s*.7,-s*.75,-s*.5,-s*.7,-s*.95,0);
ctx.bezierCurveTo(-s*.5,s*.7,s*.7,s*.75,s*1.15,0);
ctx.fillStyle=mem(.9);ctx.fill();
outline();
ctx.fillStyle=core(.8);ctx.beginPath();ctx.arc(-s*.15,0,s*.3,0,CONFIG.TAU);ctx.fill();break;}
case'worm':{
const segN=g.segments,hist=c.hist,spacing=Math.max(2.4,s*.55);
const pts=[{x:0,y:0}];
for(let i=hist.length-1;i>=0&&pts.length<segN;i--){const q=hist[i];const lp=pts[pts.length-1];
const d=Math.hypot(q.x-c.x-lp.x,q.y-c.y-lp.y);if(d>60)break;if(d>=spacing*.8)pts.push({x:q.x-c.x,y:q.y-c.y});}
for(let i=pts.length-1;i>=0;i--){const p=pts[i];const rr=s*(1-(i/pts.length)*.55);const wob=Math.sin(c.t*7-i*1.1)*.6;
ctx.fillStyle=`hsla(${h},${sat}%,${56+(i*2)%10}%,.78)`;ctx.beginPath();ctx.arc(p.x+wob,p.y,Math.max(.5,rr),0,CONFIG.TAU);ctx.fill();
ctx.strokeStyle=dark(.15);ctx.lineWidth=.7;ctx.stroke();}
ctx.fillStyle=`hsla(${h},${sat}%,40%,.9)`;ctx.beginPath();ctx.arc(-s*.1,s*.15,Math.max(.5,s*.28),0,CONFIG.TAU);ctx.fill();
outline();
if(g.mouth==='jaws'){ctx.strokeStyle=`hsla(${h},${sat}%,80%,.8)`;ctx.lineWidth=1.2;
ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(s*.8,s*.3);ctx.moveTo(0,0);ctx.lineTo(s*.8,-s*.3);ctx.stroke();}break;}
case'radiolarian':{
ctx.strokeStyle=rim(.5);ctx.lineWidth=1;
for(let i=0;i<g.spikes;i++){const a=(i/g.spikes)*CONFIG.TAU;const l=s*(1.5+Math.sin(c.t*2+i)*.12);
ctx.beginPath();ctx.moveTo(Math.cos(a)*s*.45,Math.sin(a)*s*.45);ctx.lineTo(Math.cos(a)*l,Math.sin(a)*l);ctx.stroke();
ctx.fillStyle=mem(.8);ctx.beginPath();ctx.arc(Math.cos(a)*l,Math.sin(a)*l,1.1,0,CONFIG.TAU);ctx.fill();}
ctx.fillStyle=core(.55);ctx.beginPath();ctx.arc(0,0,s*.3,0,CONFIG.TAU);ctx.fill();
outline();break;}
case'medusa':{
const pul=Math.sin(c.t*2.2+c.phase);
ctx.strokeStyle=rim(.4);ctx.lineWidth=1;
for(let i=0;i<g.tentacles;i++){const bx=(i/(g.tentacles-1)-.5)*s*1.4;const sw=Math.sin(c.t*3+i*1.7)*s*.4;
ctx.beginPath();ctx.moveTo(bx,s*.15);ctx.quadraticCurveTo(bx+sw*.5,s*1.1,bx+sw,s*(1.7+pul*.15));ctx.stroke();}
ctx.beginPath();ctx.ellipse(0,-s*.1,s*(1-pul*.08),s*(.8+pul*.16),0,Math.PI,0);
ctx.fillStyle=mem(.85);ctx.fill();
outline();
ctx.fillStyle=core(.6);ctx.beginPath();ctx.arc(0,-s*.25,s*.24,0,CONFIG.TAU);ctx.fill();break;}
case'crawler':{
ctx.strokeStyle=rim(.6);ctx.lineWidth=1.6;
for(let i=0;i<g.legs;i++){const side=(i%2)?1:-1;const bx=((i>>1)/(g.legs/2-1)-.5)*s*1.6;const ph=Math.sin(c.t*6+i*2.1)*.5;
ctx.beginPath();ctx.moveTo(bx,side*s*.5);ctx.lineTo(bx+Math.cos(ph)*4,side*(s*.5+4+Math.sin(c.t*6+i*2.1)*2.5));ctx.stroke();}
ctx.beginPath();ctx.ellipse(0,0,s*1.15,s*.7,0,0,CONFIG.TAU);
const gr=ctx.createRadialGradient(0,0,0,0,0,s*1.3);
gr.addColorStop(0,mem(.9));gr.addColorStop(1,mem(.22));
ctx.fillStyle=gr;ctx.fill();
outline();
ctx.fillStyle=core(.8);ctx.beginPath();ctx.arc(-s*.15,s*.1,s*.3,0,CONFIG.TAU);ctx.fill();break;}
case'larva':{
const wob=Math.sin(c.t*9+c.phase)*.15;ctx.rotate(wob);
ctx.strokeStyle=rim(.5);ctx.lineWidth=.9;
for(let i=0;i<g.cilia;i++){const a=(i/g.cilia)*CONFIG.TAU;const bx=Math.cos(a)*s*1.05,by=Math.sin(a)*s*.5;const w=Math.sin(c.t*14+i*1.2)*1.3;
ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+Math.cos(a)*(2.6+w),by+Math.sin(a)*(2.6+w));ctx.stroke();}
ctx.beginPath();ctx.ellipse(0,0,s*1.05,s*.5,0,0,CONFIG.TAU);
ctx.fillStyle=mem(.7);ctx.fill();
outline();
ctx.fillStyle=core(.6);ctx.beginPath();ctx.arc(-s*.25,s*.08,s*.1,0,CONFIG.TAU);ctx.fill();break;}}
if(c.fedFlash>0){ctx.fillStyle=`rgba(140,240,150,${c.fedFlash*.5})`;ctx.beginPath();ctx.arc(0,0,s*.5,0,CONFIG.TAU);ctx.fill();}
ctx.restore();}
class FishSegment{constructor(x,y,radius){this.x=x;this.y=y;this.px=x;this.py=y;this.radius=radius;this.panic=0;}
update(){let vx=(this.x-this.px)*.9,vy=(this.y-this.py)*.9;
if(this.panic>.1){vx+=(Math.random()-.5)*this.panic*2;vy+=(Math.random()-.5)*this.panic*2;this.panic*=.95;}
this.px=this.x;this.py=this.y;this.x+=vx;this.y+=vy;}
scanLocal(threats){for(const t of threats){const dx=t.x-this.x,dy=t.y-this.y;if(dx*dx+dy*dy<this.radius*this.radius*64)this.panic=Math.min(1,this.panic+.15);}}
constrainTo(prev,target){const dx=this.x-prev.x,dy=this.y-prev.y;const d=Math.sqrt(dx*dx+dy*dy);
if(d===0)return;const diff=(target-d)/d*.5;
this.x+=dx*diff;this.y+=dy*diff;prev.x-=dx*diff;prev.y-=dy*diff;}}
function fishSizeMultiplier(rng){const r=rng.next();
if(r<.55)return .8+rng.next()*.5;
if(r<.9)return 1.3+rng.next()*.7;
return 2+rng.next()*.6;}
class FishGenome{
constructor(parentA,parentB,envTemp){
this.generation=(parentA&&parentB)?Math.max(parentA.generation,parentB.generation)+1:1;
this.speciesId=(parentA&&parentB)?parentA.speciesId:Math.random().toString(36).substr(2,6);
if(parentA&&parentB){
const blend=k=>(parentA[k]+parentB[k])/2;
this.archetype=Math.random()>.5?parentA.archetype:parentB.archetype;
this.size=blend('size');this.bodyLength=blend('bodyLength');this.maxDepth=blend('maxDepth');
this.depthPosition=blend('depthPosition');this.headTaper=blend('headTaper');this.tailTaper=blend('tailTaper');
this.dorsal1Height=blend('dorsal1Height');this.pectoralSize=blend('pectoralSize');this.headSize=blend('headSize');
this.melanophores=blend('melanophores');this.xanthophores=blend('xanthophores');
this.diet=blend('diet');this.segmentCount=Math.round(blend('segmentCount'));}
else{
this.archetype=rollFishArchetype({next:()=>Math.random()});
const sizeMult=fishSizeMultiplier({next:()=>Math.random()});
this.size=sizeMult;
this.bodyLength=(80+Math.random()*80)*(.8+sizeMult*.4);
this.maxDepth=25+Math.random()*25;
const shapeRoll=Math.random();
if(shapeRoll<.25){this.bodyLength*=1.4;this.maxDepth*=.6;}
else if(shapeRoll>=.7){this.bodyLength*=.65;this.maxDepth*=1.6;}
this.depthPosition=.35+Math.random()*.15;
this.headTaper=.4+Math.random()*.3;this.tailTaper=.4+Math.random()*.3;
this.dorsal1Height=.2+Math.random()*.4;this.pectoralSize=.3+Math.random()*.3;
this.headSize=.3+Math.random()*.5;
this.melanophores=Math.random();this.xanthophores=Math.random();
this.bioluminescence=Math.random()>.9?Math.random():0;
this.diet=Math.random();
this.segmentCount=10+Math.floor(Math.random()*10);}
if(Math.random()<.1)this.size+=(Math.random()-.5)*.3;
if(Math.random()<.05)this.segmentCount+=Math.random()>.5?1:-1;
this.segmentCount=Math.max(6,Math.min(20,this.segmentCount));
this.size=Math.max(.3,this.size);
if(envTemp<.3)this.size*=1.15;else if(envTemp>.7)this.size*=.9;
if(this.generation>3)this.size*=1.03;
this.size=clamp(this.size,.7,2.6);
if(currentEnv&&currentEnv.fishMinLen!=null){
this.bodyLength=clamp(this.bodyLength,currentEnv.fishMinLen,currentEnv.fishMaxLen);
this.maxDepth=clamp(this.maxDepth,currentEnv.fishMinWidth,currentEnv.fishMaxWidth);}
this.mass=1+this.size*.5;
this.textureDrag=.1+Math.random()*.3;}}
class Fish{
constructor(x,y,genome,species){
this.id=++fishIdCounter;this.genome=genome;this.species=species||null;
this.L=genome.bodyLength;this.D=genome.maxDepth;
this.energy=100;this.state='wander';this.target=null;this.dead=false;
this.angle=Math.random()*Math.PI*2;this.targetAngle=this.angle;
this.phase=Math.random()*Math.PI*2;this.phaseSpeed=.1;
this.sizeMultiplier=1+(Math.random()-.5)*.15;
this.finSizeMultiplier=1+(Math.random()-.5)*.2;
this.softness=.4+Math.random()*.3;
this.wobble=Math.random()*.05;this.wobblePhase=Math.random()*Math.PI*2;
this.bulge=.4+Math.random()*.3;this.hueShift=(Math.random()-.5)*15;
this.timer=0;this.headVx=0;this.headVy=0;
this.segments=[];
const segDist=this.L/(genome.segmentCount-1);
for(let i=0;i<genome.segmentCount;i++){
const taper=1-(i/genome.segmentCount)*.6;
this.segments.push(new FishSegment(x-Math.cos(this.angle)*i*segDist,y-Math.sin(this.angle)*i*segDist,this.D*taper*.5));}
this.head=this.segments[0];
this.x=this.head.x;this.y=this.head.y;
this.age=0;this.reproCd=Math.random()*10+5;
this.stuckT=0;this.lastHeadX=this.head.x;this.lastHeadY=this.head.y;
this.digestion=0;
const xanth=genome.xanthophores||0,melan=genome.melanophores||0;
let bh=xanth>.5?30+xanth*40:200+melan*40;
bh=(bh+this.hueShift+360)%360;
if(genome.bioluminescence>0)bh=180;
this.baseHue=bh;
this.mendel=(currentEnv&&currentEnv.mendelHue!=null)?hueDist(bh,currentEnv.mendelHue)<32:false;}
getDepthAt(pct){const g=this.genome,peak=g.depthPosition;
return(pct<peak?this.D*Math.sin(Math.PI*(pct/peak)*.5)*g.headTaper:this.D*Math.cos(Math.PI*((pct-peak)/(1-peak))*.5)*g.tailTaper);}
getBodyPoint(pct,isTop,phase){
const x=(this.L/2)-(this.L*pct);
const baseY=this.getDepthAt(pct)*(isTop?-.5:.5);
let def=0;const g=this.genome;
if(g.archetype===FISH_ARCHETYPES.ANGUILLIFORM)def=(this.D*.4)*Math.sin(3*pct*Math.PI-phase);
else if(g.archetype===FISH_ARCHETYPES.THUNNIFORM&&pct>.7)def=(this.D*.3)*Math.pow((pct-.7)/.3,2)*Math.sin(1.5*pct*Math.PI-phase);
else if(g.archetype===FISH_ARCHETYPES.CARANGIFORM&&pct>.6)def=(this.D*.35)*Math.pow((pct-.6)/.4,2.5)*Math.sin(1.5*pct*Math.PI-phase);
else if(g.archetype===FISH_ARCHETYPES.LABRIFORM&&pct>.75)def=(this.D*.2)*Math.pow((pct-.75)/.25,3)*Math.sin(1.5*pct*Math.PI-phase);
else if(g.archetype===FISH_ARCHETYPES.OSTRACIIFORM&&pct>.9)def=(this.D*.25)*Math.pow((pct-.9)/.1,2)*Math.sin(1.5*pct*Math.PI-phase);
else if(g.archetype===FISH_ARCHETYPES.SELACHIMORPH&&pct>.65)def=(this.D*.32)*Math.pow((pct-.65)/.35,2.2)*Math.sin(1.5*pct*Math.PI-phase);
else if(g.archetype===FISH_ARCHETYPES.OSTARIOPHYSI&&pct>.65)def=(this.D*.3)*Math.pow((pct-.65)/.35,2)*Math.sin(1.5*pct*Math.PI-phase);
else if(g.archetype===FISH_ARCHETYPES.PARACANTHOPTERYGII&&pct>.7)def=(this.D*.28)*Math.pow((pct-.7)/.3,2.3)*Math.sin(1.5*pct*Math.PI-phase);
return{x,y:baseY+def};}
update(allFish,dt){
if(this.dead)return;
this.age+=dt;this.reproCd-=dt;this.state='wander';
if(this.digestion>0)this.digestion-=dt;
let closestPrey=null,closestPred=null;
let minPD=400,minTD=400;
const nb=grid.query(this.head.x,this.head.y,420);
for(const e of nb){
if(e.kind==='fish'){
const o=e.obj;if(o===this||o.dead)continue;
const dx=o.head.x-this.head.x,dy=o.head.y-this.head.y;
const dist=Math.hypot(dx,dy);
if(this.genome.diet>.5&&o.genome.size<this.genome.size*.7&&dist<minPD){minPD=dist;closestPrey={type:'fish',ref:o,x:o.head.x,y:o.head.y,size:o.genome.size};}
if(o.genome.diet>.6&&o.genome.size>this.genome.size*1.2&&dist<minTD){minTD=dist;closestPred={type:'fish',ref:o,x:o.head.x,y:o.head.y};}}
else if(e.kind==='creature'){
const c=e.obj;if(c.dead)continue;
if(this.genome.diet>.3&&c.g.size<this.genome.size*3){
const dist=Math.hypot(c.x-this.head.x,c.y-this.head.y);
if(dist<minPD){minPD=dist;closestPrey={type:'creature',ref:c,x:c.x,y:c.y,size:c.g.size};}}}
else if(e.kind==='floater'){
const f=e.obj;if(!f.alive)continue;
if(this.genome.diet<.6){
const dist=Math.hypot(f.x-this.head.x,f.y-this.head.y);
if(dist<minPD*.8){minPD=dist;closestPrey={type:'floater',ref:f,x:f.x,y:f.y,size:1};}}}}
if(closestPred&&minTD<250){this.state='flee';this.target=closestPred;}
else if(closestPrey&&(this.energy<80||this.genome.diet>.6)&&this.digestion<=0){this.state='hunt';this.target=closestPrey;}
let maxSpeed=(1.5+this.genome.size*.2)*(this.state==='flee'?2:this.state==='hunt'?1.5:1);
if(this.digestion>0)maxSpeed*=.6;
const accel=.08;
if(this.state==='flee'){
this.targetAngle=Math.atan2(this.head.y-this.target.y,this.head.x-this.target.x)+(Math.random()-.5)*.3;
this.phaseSpeed=.12;}
else if(this.state==='hunt'){
this.targetAngle=Math.atan2(this.target.y-this.head.y,this.target.x-this.head.x);
this.phaseSpeed=.1;
const d=Math.hypot(this.target.x-this.head.x,this.target.y-this.head.y);
if(d<this.genome.size*15){
if(this.target.type==='fish'){this.energy+=40;this.target.ref.dead=true;worldKills++;this.digestion=5;}
else if(this.target.type==='creature'){this.energy+=20+this.target.size;this.target.ref.dead=true;worldKills++;this.digestion=3;}
else if(this.target.type==='floater'){this.energy+=5;this.target.ref.alive=false;this.digestion=.5;}
this.target=null;}}
else{
this.timer--;
if(this.timer<=0){this.targetAngle=this.angle+(Math.random()-.5)*1.2;this.timer=60+Math.random()*120;}
this.phaseSpeed=.08;}
const W=safeW(),H=safeH();
const lookAhead=26+this.genome.size*6;
const fx=this.head.x+Math.cos(this.angle)*lookAhead;
const fy=this.head.y+Math.sin(this.angle)*lookAhead;
if(!isInWater(fx,fy)){
let best=null,bestScore=Infinity;
for(let k=-4;k<=4;k++){
const cand=this.angle+k*(Math.PI/9);
const px=this.head.x+Math.cos(cand)*lookAhead;
const py=this.head.y+Math.sin(cand)*lookAhead;
if(isInWater(px,py)){const score=Math.abs(k);if(score<bestScore){bestScore=score;best=cand;}}}
this.targetAngle=(best!==null)?best:this.angle+Math.PI;}
const em=46;
if(this.head.x<em)this.targetAngle=0;
else if(this.head.x>W-em)this.targetAngle=Math.PI;
if(this.head.y<em)this.targetAngle=Math.PI/2;
else if(this.head.y>H-em)this.targetAngle=-Math.PI/2;
let dAng=this.targetAngle-this.angle;
while(dAng>Math.PI)dAng-=Math.PI*2;
while(dAng<-Math.PI)dAng+=Math.PI*2;
this.angle+=dAng*.1;
this.headVx+=Math.cos(this.angle)*accel;this.headVy+=Math.sin(this.angle)*accel;
this.headVx*=.92;this.headVy*=.92;
const speed=Math.hypot(this.headVx,this.headVy);
if(speed>maxSpeed){this.headVx=(this.headVx/speed)*maxSpeed;this.headVy=(this.headVy/speed)*maxSpeed;}
const nx=this.head.x+this.headVx,ny=this.head.y+this.headVy;
if(!isInWater(nx,ny)){
if(!isInWater(this.head.x+this.headVx,this.head.y))this.headVx*=-.5;
if(!isInWater(this.head.x,this.head.y+this.headVy))this.headVy*=-.5;
this.targetAngle=this.angle+Math.PI*(.5+Math.random()*.5)*(Math.random()<.5?1:-1);}
this.head.px=this.head.x;this.head.py=this.head.y;
this.head.x+=this.headVx;this.head.y+=this.headVy;
const movedD=Math.hypot(this.head.x-this.lastHeadX,this.head.y-this.lastHeadY);
if(movedD<.12){
this.stuckT+=dt;
if(this.stuckT>.5){
this.stuckT=0;
this.targetAngle=this.angle+(Math.random()<.5?1:-1)*(Math.PI*.5+Math.random());
this.headVx+=Math.cos(this.targetAngle)*1.4;
this.headVy+=Math.sin(this.targetAngle)*1.4;}}
else this.stuckT=0;
this.lastHeadX=this.head.x;this.lastHeadY=this.head.y;
this.head.x=clamp(this.head.x,20,W-20);
this.head.y=clamp(this.head.y,20,H-20);
if(!isInWater(this.head.x,this.head.y)){
this.head.x=this.head.px;this.head.y=this.head.py;
this.headVx*=-.6;this.headVy*=-.6;
this.targetAngle=this.angle+(Math.random()<.5?1:-1)*Math.PI*.5;}
const threats=allFish.filter(f=>f!==this&&!f.dead&&f.genome.diet>.6&&f.genome.size>this.genome.size*1.2).map(f=>({x:f.head.x,y:f.head.y}));
for(let i=0;i<this.segments.length;i++){
if(i>0)this.segments[i].scanLocal(threats);
this.segments[i].update();
if(i>0){const td=this.L/(this.genome.segmentCount-1)*.85;for(let k=0;k<6;k++)this.segments[i].constrainTo(this.segments[i-1],td);}
if(!isInWater(this.segments[i].x,this.segments[i].y)){const prev=i>0?this.segments[i-1]:this.head;this.segments[i].x=prev.x;this.segments[i].y=prev.y;}}
this.energy=Math.min(this.energy,220);
this.energy-=(.5+this.genome.size*.1)*.05;
if(this.energy<=0){
this.dead=true;
spawnDetritus(this.head.x,this.head.y,50,'fish_meat',3+this.genome.size*2);}
const maxFishPop=Math.min(60,Math.max(6,Math.round(currentEnv?currentEnv.fish:15)+8));
if(this.energy>150&&this.reproCd<=0&&Math.random()<.005&&allFish.length<maxFishPop){
const mate=allFish.find(f=>f!==this&&!f.dead&&f.species===this.species&&f.energy>100&&Math.hypot(f.head.x-this.head.x,f.head.y-this.head.y)<150);
if(mate){
this.energy-=50;mate.energy-=50;
mate.reproCd=Math.max(mate.reproCd,12);
const childGenome=new FishGenome(this.genome,mate.genome,1-(this.head.y/H));
childGenome.speciesId=this.species?this.species.id:this.genome.speciesId;
const child=new Fish(this.head.x,this.head.y,childGenome,this.species);
if(!isInWater(child.head.x,child.head.y)){const pos=findWaterPos({next:()=>Math.random(),range:(a,b)=>a+(b-a)*Math.random(),chance:p=>Math.random()<p});child.head.x=pos.x;child.head.y=pos.y;}
allFish.push(child);
this.reproCd=15;}}
this.x=this.head.x;this.y=this.head.y;
this.phase+=this.phaseSpeed;}
draw(){
if(this.dead)return;
const g=this.genome;
const scale=g.size*this.sizeMultiplier*.28;
ctx.save();
ctx.translate(this.head.x,this.head.y);
ctx.rotate(this.angle);
ctx.scale(scale,scale);
const baseHue=this.baseHue;
const xanth=g.xanthophores||0,melan=g.melanophores||0;
let sat=40+xanth*50,light=50-melan*30;
if(g.bioluminescence>0){sat=100;light=20;}
ctx.fillStyle=`hsla(${baseHue},${sat}%,${light-10}%,.85)`;
ctx.strokeStyle=`hsla(${baseHue},${sat}%,${light-30}%,.9)`;
ctx.lineWidth=1/scale;
const fs=this.finSizeMultiplier;
if(g.dorsal1Height>.1){
const a=this.getBodyPoint(.4,true,this.phase),p=this.getBodyPoint(.5,true,this.phase),e=this.getBodyPoint(.6,true,this.phase);
ctx.beginPath();ctx.moveTo(a.x,a.y);
ctx.quadraticCurveTo(p.x,p.y-this.D*g.dorsal1Height*fs,e.x,e.y);
ctx.lineTo(a.x,a.y);ctx.fill();ctx.stroke();}
const pa=this.getBodyPoint(.15,false,this.phase);
const pw=g.archetype===FISH_ARCHETYPES.LABRIFORM?Math.sin(this.phase*2)*4:0;
ctx.beginPath();ctx.moveTo(pa.x,pa.y);
ctx.lineTo(pa.x-8,pa.y+this.D*g.pectoralSize*fs+pw);
ctx.lineTo(pa.x+8,pa.y+this.D*g.pectoralSize*fs*.8+pw);
ctx.closePath();ctx.fill();ctx.stroke();
const segs=12;
const sinA=Math.sin(-this.angle),cosA=Math.cos(-this.angle);
ctx.beginPath();
for(let i=0;i<=segs;i++){
const pct=i/segs,pos=this.getBodyPoint(pct,true,this.phase);
const bulge=Math.sin(pct*Math.PI)*this.bulge*this.softness;
const wob=Math.sin(pct*7+this.wobblePhase+this.phase*.5)*this.wobble*this.D*.15;
const si=Math.round(pct*(this.segments.length-1));
const seg=this.segments[si];
const ldx=seg.x-this.head.x,ldy=seg.y-this.head.y;
const localY=(ldx*sinA+ldy*cosA)*(1+seg.panic*.8);
const sy=pos.y-bulge*this.D*.1+wob+localY;
if(i===0)ctx.moveTo(pos.x,sy);
else{
const pp=(i-1)/segs,prev=this.getBodyPoint(pp,true,this.phase);
const pb=Math.sin(pp*Math.PI)*this.bulge*this.softness;
const pw2=Math.sin(pp*7+this.wobblePhase+this.phase*.5)*this.wobble*this.D*.15;
const psi=Math.round(pp*(this.segments.length-1));
const ps=this.segments[psi];
const pldx=ps.x-this.head.x,pldy=ps.y-this.head.y;
const plocalY=(pldx*sinA+pldy*cosA)*(1+ps.panic*.8);
const psy=prev.y-pb*this.D*.1+pw2+plocalY;
ctx.quadraticCurveTo((prev.x+pos.x)/2,(psy+sy)/2-this.softness*this.D*.05,pos.x,sy);}}
for(let i=segs;i>=0;i--){
const pct=i/segs,pos=this.getBodyPoint(pct,false,this.phase);
const bulge=Math.sin(pct*Math.PI)*this.bulge*this.softness;
const wob=Math.sin(pct*7+this.wobblePhase+this.phase*.5+Math.PI)*this.wobble*this.D*.15;
const si=Math.round(pct*(this.segments.length-1));
const seg=this.segments[si];
const ldx=seg.x-this.head.x,ldy=seg.y-this.head.y;
const localY=(ldx*sinA+ldy*cosA)*(1+seg.panic*.8);
const sy=pos.y+bulge*this.D*.1+wob+localY;
if(i<segs){
const np=(i+1)/segs,next=this.getBodyPoint(np,false,this.phase);
const nb2=Math.sin(np*Math.PI)*this.bulge*this.softness;
const nw=Math.sin(np*7+this.wobblePhase+this.phase*.5+Math.PI)*this.wobble*this.D*.15;
const nsi=Math.round(np*(this.segments.length-1));
const ns=this.segments[nsi];
const nldx=ns.x-this.head.x,nldy=ns.y-this.head.y;
const nlocalY=(nldx*sinA+nldy*cosA)*(1+ns.panic*.8);
const nsy=next.y+nb2*this.D*.1+nw+nlocalY;
ctx.quadraticCurveTo((next.x+pos.x)/2,(nsy+sy)/2+this.softness*this.D*.05,pos.x,sy);}
else ctx.lineTo(pos.x,sy);}
ctx.closePath();
const grad=ctx.createLinearGradient(0,-this.D/2,0,this.D/2);
grad.addColorStop(0,`hsl(${baseHue},${sat}%,${Math.max(0,light-20)}%)`);
grad.addColorStop(.5,`hsl(${baseHue},${sat}%,${light}%)`);
grad.addColorStop(1,`hsl(${baseHue},${Math.max(0,sat-20)}%,${Math.min(100,light+30)}%)`);
ctx.fillStyle=grad;ctx.fill();
ctx.lineWidth=1.8;
ctx.strokeStyle=`hsla(${baseHue},${Math.max(25,sat)}%,${Math.max(2,light-45)}%,.95)`;
ctx.stroke();
if(this.mendel){
const mp=.22+.38*Math.max(0,Math.sin(this.phase*.8+this.id*.7));
if(mp>.04){
ctx.lineWidth=2.7;
ctx.strokeStyle=`hsla(${baseHue},100%,80%,${mp})`;
ctx.stroke();}}
const ep=this.getBodyPoint(.1,true,this.phase),er=3+(g.headSize||.5)*3;
ctx.beginPath();ctx.arc(ep.x+er*.3,ep.y,er,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
ctx.beginPath();ctx.arc(ep.x+er*.3,ep.y,er*.6,0,Math.PI*2);ctx.fillStyle=`hsl(${(baseHue+180)%360},70%,50%)`;ctx.fill();
ctx.beginPath();ctx.arc(ep.x+er*.3,ep.y,er*.3,0,Math.PI*2);ctx.fillStyle='#000';ctx.fill();
ctx.restore();}}
function generateFishSpecies(env){
const rng=new Rand((env.seed^0xF15E)>>>0);
const speciesCount=clamp(Math.floor(lerp(4,12,env.richness||.5)),3,15);const arr=[];
for(let s=0;s<speciesCount;s++){
const H=safeH();
const baseY=H*rng.range(.15,.85);
const envTemp=1-(baseY/H);
const genome=new FishGenome(null,null,envTemp);
genome.speciesId='FS'+s;
const nicheRoll=rng.next();
if(nicheRoll<.5){genome.diet=.1+rng.next()*.3;genome.size*=.6;}
else if(nicheRoll<.85){genome.diet=.4+rng.next()*.2;}
else{genome.diet=.8+rng.next()*.2;genome.size*=1.8;genome.archetype=FISH_ARCHETYPES.SELACHIMORPH;}
genome.size=clamp(genome.size,.7,2.6);
if(creatures.length>20&&rng.next()<.35)genome.diet=Math.min(1,genome.diet+.2);
if(plants.length>30&&rng.next()<.3)genome.diet=Math.max(0,genome.diet-.2);
const abundance=Math.max(1,Math.round(10/genome.size))*rng.range(.8,1.3);
arr.push({id:genome.speciesId,genome,abundance,baseY});}
return arr;}
function spawnFish(rng,species){
const H=safeH();
const baseY=species.baseY+rng.range(-80,80);
let y=clamp(baseY,40,H-40);
const envTemp=1-(y/H);
const genome=new FishGenome(species.genome,species.genome,envTemp);
genome.speciesId=species.id;
genome.size*=(.9+rng.next()*.2);
genome.size=clamp(genome.size,.7,2.6);
let x=rng.range(safeW()*.1,safeW()*.9);
const gy=groundYAt(x),cy=ceilingYAt(x);
const lx=leftWallXAt(y)+30,rx=rightWallXAt(y)-30;
if(rx>lx)x=clamp(x,lx,rx);
if(!isInWater(x,y)){const pos=findWaterPos(rng);x=pos.x;y=pos.y;}
const fish=new Fish(x,y,genome,species);
fishes.push(fish);return fish;}
function resizeCanvas(){
DOM.canvas.width=Math.max(1,window.innerWidth||800);
DOM.canvas.height=Math.max(1,window.innerHeight||600);
resizeRenderBuffer();}
function resizeRenderBuffer(){
const pf=pixelFactor();
renderCanvas.width=Math.max(1,Math.floor(DOM.canvas.width/pf));
renderCanvas.height=Math.max(1,Math.floor(DOM.canvas.height/pf));}
function getBaseEnv(){
return{
seed:parseInt(DOM.seed.value||'1',10),
plants:parseInt(DOM.plants.value,10),mini:parseInt(DOM.mini.value,10),grass:parseInt(DOM.grass.value,10),
fauna:parseInt(DOM.fauna.value,10),fish:parseInt(DOM.fish.value,10),
depth:parseFloat(DOM.depth.value),flow:parseFloat(DOM.flow.value),light:parseFloat(DOM.light.value),
nutrients:parseFloat(DOM.nutrients.value),toxicity:parseFloat(DOM.toxicity.value),alienness:parseFloat(DOM.alienness.value),
mutation:parseFloat(DOM.mutation.value),
fishMinLen:parseFloat(DOM.fishMinLen.value),fishMaxLen:parseFloat(DOM.fishMaxLen.value),
fishMinWidth:parseFloat(DOM.fishMinWidth.value),fishMaxWidth:parseFloat(DOM.fishMaxWidth.value)};}
function buildCurrentEnv(){
const base=getBaseEnv();
const mode=DOM.richnessMode.value;
const rich=getRichness(base.seed,mode);
const richness=clamp(rich.value,0,1);
let fminL=base.fishMinLen,fmaxL=base.fishMaxLen;
if(fminL>fmaxL){const t=fminL;fminL=fmaxL;fmaxL=t;}
let fminW=base.fishMinWidth,fmaxW=base.fishMaxWidth;
if(fminW>fmaxW){const t=fminW;fminW=fmaxW;fmaxW=t;}
const mendelHue=Math.floor(new Rand((base.seed^0x5EED5EED)>>>0).range(0,360));
currentEnv={...base,richness,richnessLabel:rich.label,basePlants:base.plants,
plants:Math.round(clamp(base.plants*lerp(.35,1.75,richness),1,320)),
mini:Math.round(clamp((base.mini||0)*lerp(.45,1.65,richness),0,600)),
grass:Math.round(clamp((base.grass||0)*lerp(.5,1.6,richness),0,800)),
nutrients:clamp(base.nutrients*lerp(.35,1.35,richness)+(richness-.5)*.22,0,1),
light:clamp(base.light*lerp(.6,1.18,richness)+(richness-.5)*.14,0,1),
alienness:clamp(base.alienness*lerp(.88,1.15,richness),0,1),
fishMinLen:fminL,fishMaxLen:fmaxL,fishMinWidth:fminW,fishMaxWidth:fmaxW,mendelHue};
DOM.richnessInfo.textContent=`Seed biome: ${currentEnv.richnessLabel} · richness ${richness.toFixed(2)} · plants ${currentEnv.plants} · trait hue ${mendelHue}°`;}
function updateRenderEnv(){
if(!currentEnv)buildCurrentEnv();
currentEnv.flow=parseFloat(DOM.flow.value);
currentEnv.light=parseFloat(DOM.light.value);}
function syncLabels(){
const intIds=['plants','mini','grass','fauna','fish','fishMinLen','fishMaxLen','fishMinWidth','fishMaxWidth','pixel'];
const floatIds=['depth','flow','light','nutrients','toxicity','alienness','mutation'];
for(const id of intIds){const el=DOM[id],out=DOM[id+'Val'];if(el&&out)out.textContent=el.value;}
for(const id of floatIds){const el=DOM[id],out=DOM[id+'Val'];if(el&&out)out.textContent=Number(el.value).toFixed(2);}}
function makeTestEnv(seed=1337){
return{seed,plants:60,mini:120,grass:120,fauna:25,fish:15,depth:.5,flow:.5,light:.6,nutrients:.55,
toxicity:.2,alienness:.45,mutation:.2,richness:.6,richnessLabel:'Test',mendelHue:180,
fishMinLen:60,fishMaxLen:360,fishMinWidth:15,fishMaxWidth:60};}
function makeTestSpecies(arch,env){
const genome={bodyPlan:arch.bodyPlan||'rooted'};
for(const k in CONFIG.PLANT_LIMITS){const[mn,mx]=CONFIG.PLANT_LIMITS[k];
const d=(arch.genes&&arch.genes[k])||DEFAULT_GENES[k];genome[k]=clamp(d[0],mn,mx);}
return{id:0,archetypeId:arch.id,genome,
blueprint:{maxDepth:genome.maxDepth,branchAngle:genome.branchAngle,curl:genome.curl,branchProb:genome.branchProb,symmetry:genome.symmetry},
anchorWeights:makeAnchorWeights(arch.id,genome.bodyPlan,env,new Rand(1)),preferredAnchor:genome.bodyPlan==='floating'?'floating':'ground',
vineChance:.1,abundance:1,patchRadius:.1,preferredFloatT:.5,nutrition:'photo',sizeStrategy:'balanced',compactness:0,homeBiome:biomeForArch(arch.id)};}
function regenerate(){
if(!currentEnv)buildCurrentEnv();
perlin=new PerlinNoise(currentEnv.seed);
buildTerrain(currentEnv);
const speciesPool=generateSpeciesPool(currentEnv);
window._floraSpecies=speciesPool;
const patches=generatePatches(currentEnv,speciesPool);
const pr=new Rand((currentEnv.seed^0x13579bdf)>>>0);
const pi=patches.map(p=>({item:p,w:p.weight}));
plants=[];
for(let i=0;i<currentEnv.plants;i++){const patch=pr.pickWeighted(pi);plants.push(new Plant(currentEnv,currentEnv.seed,i,patch.species,patch));}
plants.sort((a,b)=>a.z-b.z);
const fr=new Rand((currentEnv.seed^0xf10a7)>>>0);
floaters=generateFloaters(currentEnv,speciesPool,fr);
const gr=new Rand((currentEnv.seed^0x6A55)>>>0);
grasses=generateGrasses(currentEnv,speciesPool,gr);
creatureSpecies=generateCreatureSpecies(currentEnv);
creatures=[];creatureIdCounter=0;
const faunaRng=new Rand((currentEnv.seed^0xC0FFEE)>>>0);
const faunaCount=currentEnv.fauna||0;
for(let i=0;i<faunaCount;i++)spawnCreature(faunaRng);
fishSpecies=generateFishSpecies(currentEnv);
fishes=[];fishIdCounter=0;detritus=[];
const fishRng=new Rand((currentEnv.seed^0xF15ED0)>>>0);
const fishTarget=Math.round(clamp(currentEnv.fish||0,0,80));
if(fishTarget>0&&fishSpecies.length>0){
let spawned=0;
for(const sp of fishSpecies){if(spawned>=fishTarget)break;spawnFish(fishRng,sp);spawned++;}
const fishItems=fishSpecies.map(s=>({item:s,w:s.abundance}));
while(spawned<fishTarget){spawnFish(fishRng,fishRng.pickWeighted(fishItems));spawned++;}}
worldKills=0;
Con.info(`world built → ${plants.length} flora · ${floaters.length} propagules · ${grasses.length} grass · ${creatures.length} fauna · ${fishes.length} fish`);}
function drawBackground(time){
const e=currentEnv;
const g=ctx.createLinearGradient(0,0,0,safeH());
g.addColorStop(0,`hsl(${185+e.alienness*40},65%,${Math.max(2,7+e.light*30+e.richness*6-e.depth*10)}%)`);
g.addColorStop(1,`hsl(${225+e.alienness*30},80%,${Math.max(1,3+e.light*7+e.richness*3-e.depth*2)}%)`);
ctx.fillStyle=g;
ctx.fillRect(0,0,safeW(),safeH());
if(e.light>.05){
ctx.save();ctx.globalCompositeOperation='lighter';
for(let i=0;i<5;i++){
const x=((i+.5)*safeW())/5+Math.sin(time*.1+i)*30;
const grad=ctx.createLinearGradient(x,0,x+100,safeH());
grad.addColorStop(0,`hsla(${180+e.alienness*60},80%,70%,${.04*e.light})`);
grad.addColorStop(1,'rgba(0,0,0,0)');
ctx.fillStyle=grad;
ctx.beginPath();ctx.moveTo(x-40,0);ctx.lineTo(x+60,0);ctx.lineTo(x+160,safeH());ctx.lineTo(x-140,safeH());ctx.closePath();ctx.fill();}
ctx.restore();}}
function updateCaustics(time){
const cw=renderCanvas.width,ch=renderCanvas.height;
if(causticCanvas.width!==cw)causticCanvas.width=cw;
if(causticCanvas.height!==ch)causticCanvas.height=ch;
causticCtx.clearRect(0,0,cw,ch);
causticCtx.globalCompositeOperation='lighter';
for(let i=0;i<6;i++){
const x=cw*(.2+.6*Math.sin(time*.1+i))+Math.cos(time*.15+i)*100;
const y=ch*(.3+.4*Math.cos(time*.08+i*2));
const r=200+Math.sin(time*.2+i)*50;
const grad=causticCtx.createRadialGradient(x,y,0,x,y,Math.max(1,r));
grad.addColorStop(0,`rgba(180,255,255,${.06*currentEnv.light})`);
grad.addColorStop(1,'rgba(180,255,255,0)');
causticCtx.fillStyle=grad;
causticCtx.fillRect(x-r,y-r,r*2,r*2);}}
function swayOffset(r,x,time,plant){
const p=plant.phenotype,e=plant.env;
const amp=(e.flow*CONFIG.SWAY_AMP+p.glow*4+1.5)*p.flex;
const sp=x*.015,t=time*p.swaySpeed;
SWAY_OUT[0]=Math.sin(t+p.phase+r*3.6+sp)*amp*r*r;
SWAY_OUT[1]=Math.cos(t*.72+p.phase*1.3+r*2.2+sp*.5)*amp*.14*r;
SWAY_OUT[2]=Math.sin(t+p.phase+r*3.6+sp)*.16*r;}
function drawPlant(plant,time){
const p=plant.phenotype,e=plant.env;
const df=clamp((plant.z-.65)/.7,0,1);
const va=clamp(p.baseAlpha*lerp(.35,1,df),.1,1);
const vl=clamp(p.baseLight+e.light*30,4,82)*lerp(.6,1,df);
const vs=clamp(p.baseSat+e.nutrients*28,5,100)*lerp(.5,1,df);
const sc=`hsla(${p.hue},${vs}%,${vl}%,${va})`;
const lc=`hsla(${(p.hue+18)%360},${clamp(vs+8,0,100)}%,${clamp(vl+12,0,90)}%,${clamp(va+.05,0,1)})`;
const bc=`hsla(${(p.hue+30)%360},${clamp(vs+10,0,100)}%,${clamp(vl+18,0,92)}%,${clamp(va+.1,0,1)})`;
ctx.save();
let bx=0,by=0;
if(plant.genome.bodyPlan==='floating'){bx=Math.sin(time*.22+p.phase)*e.flow*22;by=Math.sin(time*.52+p.phase)*3.5;}
ctx.translate(plant.x+bx,plant.y+by);
if(plant.genome.bodyPlan!=='floating'){
let nx=0,ny=1;
if(plant.anchor==='leftWall'){nx=-1;ny=0;}
else if(plant.anchor==='rightWall'){nx=1;ny=0;}
else if(plant.anchor==='ceiling'){nx=0;ny=-1;}
const tx=-ny,ty=nx;
const rc=Math.max(2,Math.min(plant.isVine?6:5,Math.floor(2+p.thickness*.35)));
const rl=Math.min(22,p.height*.035+6);
const spread=Math.max(8,p.thickness*4.5);
ctx.strokeStyle=sc;
for(let i=0;i<rc;i++){
const f=rc===1?0:i/(rc-1);
const tang=(f-.5)*spread;
const dx=nx*rl+tx*tang,dy=ny*rl+ty*tang;
ctx.lineWidth=Math.max(.4,p.thickness*.2);
ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(dx*.35,dy*.35,dx,dy);ctx.stroke();}}
const sb={};
for(const s of plant.segments){const w=Math.round(s.w*2)/2;if(!sb[w])sb[w]=[];sb[w].push(s);}
ctx.lineCap='round';ctx.strokeStyle=sc;
for(const w in sb){
ctx.lineWidth=parseFloat(w);ctx.beginPath();
for(const s of sb[w]){
swayOffset(s.r1,s.x1,time,plant);
const x1=s.x1+SWAY_OUT[0],y1=s.y1+SWAY_OUT[1];
swayOffset(s.r2,s.x2,time,plant);
const x2=s.x2+SWAY_OUT[0],y2=s.y2+SWAY_OUT[1];
if(!isFinite(x1)||!isFinite(y1)||!isFinite(x2)||!isFinite(y2))continue;
ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);}
ctx.stroke();}
ctx.fillStyle=lc;ctx.beginPath();
for(const leaf of plant.leaves){
swayOffset(leaf.r,leaf.x,time,plant);
const rx=clamp(leaf.len,.6,22),ry=clamp(leaf.width,.35,16);
const lx=leaf.x+SWAY_OUT[0],ly=leaf.y+SWAY_OUT[1],lr=leaf.angle+SWAY_OUT[2];
if(!isFinite(lx)||!isFinite(ly)||!isFinite(rx)||!isFinite(ry))continue;
ctx.moveTo(lx+Math.cos(lr)*rx,ly+Math.sin(lr)*rx);
ctx.ellipse(lx,ly,rx,ry,lr,0,CONFIG.TAU);}
ctx.fill();
ctx.fillStyle=bc;ctx.beginPath();
for(const bud of plant.buds){
swayOffset(bud.rFac,bud.x,time,plant);
const pulse=1+Math.sin(time*(1.2+p.glow*2.4)+p.phase+bud.rFac*6)*.12*p.glow;
const r=clamp(bud.r*pulse,.35,6);
const x=bud.x+SWAY_OUT[0],y=bud.y+SWAY_OUT[1];
if(!isFinite(x)||!isFinite(y))continue;
ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,CONFIG.TAU);}
ctx.fill();
if(p.glow>.02){
ctx.globalCompositeOperation='lighter';
for(const bud of plant.buds){
swayOffset(bud.rFac,bud.x,time,plant);
const pulse=1+Math.sin(time*(1.2+p.glow*2.4)+p.phase+bud.rFac*6)*.12*p.glow;
const r=clamp(bud.r*pulse,.35,6)*(1.35+p.glow*2);
const x=bud.x+SWAY_OUT[0],y=bud.y+SWAY_OUT[1];
if(!isFinite(x)||!isFinite(y))continue;
const grad=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,r));
grad.addColorStop(0,`hsla(${p.hue},100%,75%,${.12*p.glow*va})`);
grad.addColorStop(1,`hsla(${p.hue},100%,75%,0)`);
ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,r,0,CONFIG.TAU);ctx.fill();}
ctx.globalCompositeOperation='source-over';}
ctx.restore();}
function drawFrame(time){
const sx=renderCanvas.width/safeW(),sy=renderCanvas.height/safeH();
ctx.setTransform(sx,0,0,sy,0,0);
ctx.fillStyle='#02080d';
ctx.fillRect(0,0,safeW(),safeH());
drawBackground(time);
ctx.save();
ctx.translate(safeW()/2,safeH()/2);
ctx.scale(camera.zoom,camera.zoom);
ctx.translate(-safeW()/2+camera.x,-safeH()/2+camera.y);
if(terrainCanvas.width>0&&terrainCanvas.height>0)ctx.drawImage(terrainCanvas,0,0);
drawGrasses(time);
for(const f of floaters){if(f.z<.85&&f.alive)drawFloater(f,time);}
for(const plant of plants)drawPlant(plant,time);
const co=creatures.slice().sort((a,b)=>a.g.size-b.g.size);
for(const c of co){if(!c.dead)drawCreature(c);}
for(const f of fishes){if(!f.dead)f.draw();}
drawDetritus();
for(const f of floaters){if(f.z>=.85&&f.alive)drawFloater(f,time);}
ctx.restore();
updateCaustics(time);
ctx.save();ctx.globalCompositeOperation='overlay';
ctx.drawImage(causticCanvas,0,0,safeW(),safeH());
ctx.restore();
displayCtx.setTransform(1,0,0,1,0,0);
displayCtx.imageSmoothingEnabled=false;
displayCtx.clearRect(0,0,DOM.canvas.width,DOM.canvas.height);
displayCtx.drawImage(renderCanvas,0,0,DOM.canvas.width,DOM.canvas.height);}
function updateWorld(dt,time){
if(!currentEnv)return;
updateFloaters(time);
updateDetritus(dt);
rebuildGrid();
updateCreatures(dt*(currentEnv.flow*.5+.5));
for(const f of fishes)f.update(fishes,dt);
fishes=fishes.filter(f=>!f.dead);}
const Tests={
terrain(){
const env=makeTestEnv();const t=generateTerrainData(env);
let bad=0;
for(const h of t.heights)if(!isFinite(h))bad++;
for(const h of t.ceilingHeights)if(!isFinite(h))bad++;
for(const h of t.leftWidths)if(!isFinite(h))bad++;
for(const h of t.rightWidths)if(!isFinite(h))bad++;
return{pass:bad===0,detail:`${t.heights.length} ground + ${t.ceilingHeights.length} ceiling + ${t.leftWidths.length} wall samples, ${bad} non-finite`};},
plants(){
const sTerr=terrain,sEnv=currentEnv;
try{
const env=makeTestEnv();terrain=generateTerrainData(env);currentEnv=env;
let totalSegs=0,maxSegs=0,bad=0;const N=40;
for(let i=0;i<N;i++){
const arch=ARCHETYPES[i%ARCHETYPES.length];
const sp=makeTestSpecies(arch,env);
const p=new Plant(env,4242,i,sp,null);
totalSegs+=p.segments.length;maxSegs=Math.max(maxSegs,p.segments.length);
if(!isFinite(p.x)||!isFinite(p.y))bad++;}
return{pass:bad===0&&maxSegs<=600,detail:`${N} plants, avg ${(totalSegs/N)|0} segs, max ${maxSegs} (cap 600), ${bad} invalid pos`};
}finally{terrain=sTerr;currentEnv=sEnv;}},
grid(){
const g=new SpatialGrid(72);const M=5000;
for(let i=0;i<M;i++)g.insert(Math.random()*2000,Math.random()*2000,{id:i},'x');
let found=0,errs=0;
const R=150,C=72,TOL=(R+C)*Math.SQRT2+0.01;
for(let q=0;q<50;q++){const res=g.query(1000,1000,R);found+=res.length;
for(const r of res){if(Math.hypot(r.x-1000,r.y-1000)>TOL)errs++;}}
return{pass:errs===0,detail:`${M} inserted, avg ${(found/50)|0}/query, ${errs} out-of-range (tolerance=${TOL.toFixed(1)})`};},
fauna(){
const sEnv=currentEnv,sTerr=terrain,sC=creatures,sS=creatureSpecies;
try{
const env=makeTestEnv();terrain=generateTerrainData(env);currentEnv=env;
creatureSpecies=generateCreatureSpecies(env);creatures=[];
const rng=new Rand(99);for(let i=0;i<20;i++)spawnCreature(rng);
for(let s=0;s<60;s++){rebuildGrid();updateCreatures(1/60);}
let bad=0;for(const c of creatures){if(!isFinite(c.x)||!isFinite(c.y)||!isFinite(c.heading))bad++;}
return{pass:bad===0,detail:`${creatures.length} fauna, 60 sim steps, ${bad} invalid`};
}finally{currentEnv=sEnv;terrain=sTerr;creatures=sC;creatureSpecies=sS;}},
fish(){
const sEnv=currentEnv,sTerr=terrain,sF=fishes,sS=fishSpecies;
try{
const env=makeTestEnv();terrain=generateTerrainData(env);currentEnv=env;
fishSpecies=generateFishSpecies(env);fishes=[];
const rng=new Rand(7);for(let i=0;i<12;i++)spawnFish(rng,fishSpecies[i%fishSpecies.length]);
for(let s=0;s<60;s++){rebuildGrid();for(const f of fishes)f.update(fishes,1/60);}
let bad=0;for(const f of fishes){if(!isFinite(f.head.x)||!isFinite(f.head.y))bad++;
for(const seg of f.segments){if(!isFinite(seg.x)||!isFinite(seg.y)){bad++;break;}}}
return{pass:bad===0,detail:`${fishes.length} fish, 60 sim steps, ${bad} invalid segments`};
}finally{currentEnv=sEnv;terrain=sTerr;fishes=sF;fishSpecies=sS;}},
render(){
try{drawFrame(performance.now()*.001);return{pass:true,detail:'1 frame drawn without exception'};}
catch(e){return{pass:false,detail:'draw threw: '+e.message};}}
};
function runOneTest(name){
const fn=Tests[name];
if(!fn){Con.error('No such test: '+name);return false;}
const t0=performance.now();
let pass=false,detail='';
try{const r=fn();pass=r.pass;detail=r.detail;}
catch(e){pass=false;detail='EXCEPTION: '+e.message;}
const ms=(performance.now()-t0).toFixed(1);
Con.log(pass?'test':'error',`${pass?'✔ PASS':'✘ FAIL'}  test.${name}  (${ms}ms)  ${detail}`);
return pass;}
Con.cmd('help','list all commands',()=>{
for(const n in Con.commands)Con.info('  '+n.padEnd(9)+' — '+Con.commands[n].desc);
return'';});
Con.cmd('clear','clear the console',()=>{Con.clear();return'';});
Con.cmd('test','run test suite: test [name]',(args)=>{
const name=args[0];
if(name){if(!Tests[name])return Con.error('No test "'+name+'". Available: '+Object.keys(Tests).join(', '));
runOneTest(name);return'';}
Con.test('— running full suite —');
let pass=0,fail=0;
for(const n of Object.keys(Tests)){if(runOneTest(n))pass++;else fail++;}
Con.test(`— suite done: ${pass} passed, ${fail} failed —`);
return'';});
Con.cmd('stats','entity census',()=>{
Con.info(`flora=${plants.length}  propagules=${floaters.filter(f=>f.alive).length}  grass=${grasses.length}`);
Con.info(`fauna=${creatures.filter(c=>!c.dead).length}  fish=${fishes.filter(f=>!f.dead).length}  detritus=${detritus.length}  kills=${worldKills}`);
Con.info(`species → flora=${(window._floraSpecies||[]).length}  fauna=${creatureSpecies.length}  fish=${fishSpecies.length}`);
return'';});
Con.cmd('biomes','biome distribution',()=>{
const fc={surface:0,reef:0,abyss:0};
for(const c of creatures)if(!c.dead)fc[getBiomeAt(c.y)]++;
Con.info(`fauna  ☀ surface=${fc.surface}  🌿 reef=${fc.reef}  🌋 abyss=${fc.abyss}`);
const pc={surface:0,reef:0,abyss:0};
for(const p of plants)pc[getBiomeAt(p.y)]++;
Con.info(`flora  ☀ surface=${pc.surface}  🌿 reef=${pc.reef}  🌋 abyss=${pc.abyss}`);
return'';});
Con.cmd('species','species/archetype breakdown',()=>{
Con.info('— flora archetypes —');
const fa={};for(const p of plants){const k=p.archetype?p.archetype.id:'?';fa[k]=(fa[k]||0)+1;}
for(const k in fa)Con.info('  '+k.padEnd(20)+fa[k]);
Con.info('— fauna plans —');
const ca={};for(const c of creatures){if(c.dead)continue;ca[c.g.plan]=(ca[c.g.plan]||0)+1;}
for(const k in ca)Con.info('  '+k.padEnd(20)+ca[k]);
Con.info('— fish archetypes —');
const fi={};for(const f of fishes){if(f.dead)continue;fi[f.genome.archetype]=(fi[f.genome.archetype]||0)+1;}
for(const k in fi)Con.info('  '+k.padEnd(20)+fi[k]);
return'';});
Con.cmd('perf','performance report',()=>{
Con.info(`fps=${Perf.fps.toFixed(0)}  avg=${Perf.avg.toFixed(0)}  min=${Perf.min.toFixed(0)}  worstLogic=${Perf.worstLogic.toFixed(1)}ms`);
function drawFrame(time){
const sx=renderCanvas.width/safeW(),sy=renderCanvas.height/safeH();
ctx.setTransform(sx,0,0,sy,0,0);
ctx.fillStyle='#02080d';
ctx.fillRect(0,0,safeW(),safeH());
drawBackground(time);
ctx.save();
ctx.translate(safeW()/2,safeH()/2);
ctx.scale(camera.zoom,camera.zoom);
ctx.translate(-safeW()/2+camera.x,-safeH()/2+camera.y);
if(terrainCanvas.width>0&&terrainCanvas.height>0)ctx.drawImage(terrainCanvas,0,0);
drawGrasses(time);
for(const f of floaters){if(f.z<.85&&f.alive)drawFloater(f,time);}
for(const plant of plants)drawPlant(plant,time);
const co=creatures.slice().sort((a,b)=>a.g.size-b.g.size);
for(const c of co){if(!c.dead)drawCreature(c);}
for(const f of fishes){if(!f.dead)f.draw();}
drawDetritus();
for(const f of floaters){if(f.z>=.85&&f.alive)drawFloater(f,time);}
ctx.restore();
updateCaustics(time);
ctx.save();ctx.globalCompositeOperation='overlay';
ctx.drawImage(causticCanvas,0,0,safeW(),safeH());
ctx.restore();
displayCtx.setTransform(1,0,0,1,0,0);
displayCtx.imageSmoothingEnabled=false;
displayCtx.clearRect(0,0,DOM.canvas.width,DOM.canvas.height);
displayCtx.drawImage(renderCanvas,0,0,DOM.canvas.width,DOM.canvas.height);}
function updateWorld(dt,time){
if(!currentEnv)return;
updateFloaters(time);
updateDetritus(dt);
rebuildGrid();
updateCreatures(dt*(currentEnv.flow*.5+.5));
for(const f of fishes)f.update(fishes,dt);
fishes=fishes.filter(f=>!f.dead);}
const Tests={
terrain(){
const env=makeTestEnv();const t=generateTerrainData(env);
let bad=0;
for(const h of t.heights)if(!isFinite(h))bad++;
for(const h of t.ceilingHeights)if(!isFinite(h))bad++;
for(const h of t.leftWidths)if(!isFinite(h))bad++;
for(const h of t.rightWidths)if(!isFinite(h))bad++;
return{pass:bad===0,detail:`${t.heights.length} ground + ${t.ceilingHeights.length} ceiling + ${t.leftWidths.length} wall samples, ${bad} non-finite`};},
plants(){
const sTerr=terrain,sEnv=currentEnv;
try{
const env=makeTestEnv();terrain=generateTerrainData(env);currentEnv=env;
let totalSegs=0,maxSegs=0,bad=0;const N=40;
for(let i=0;i<N;i++){
const arch=ARCHETYPES[i%ARCHETYPES.length];
const sp=makeTestSpecies(arch,env);
const p=new Plant(env,4242,i,sp,null);
totalSegs+=p.segments.length;maxSegs=Math.max(maxSegs,p.segments.length);
if(!isFinite(p.x)||!isFinite(p.y))bad++;}
return{pass:bad===0&&maxSegs<=600,detail:`${N} plants, avg ${(totalSegs/N)|0} segs, max ${maxSegs} (cap 600), ${bad} invalid pos`};
}finally{terrain=sTerr;currentEnv=sEnv;}},
grid(){
const g=new SpatialGrid(72);const M=5000;
for(let i=0;i<M;i++)g.insert(Math.random()*2000,Math.random()*2000,{id:i},'x');
let found=0,errs=0;
const R=150,C=72,TOL=(R+C)*Math.SQRT2+0.01;
for(let q=0;q<50;q++){const res=g.query(1000,1000,R);found+=res.length;
for(const r of res){if(Math.hypot(r.x-1000,r.y-1000)>TOL)errs++;}}
return{pass:errs===0,detail:`${M} inserted, avg ${(found/50)|0}/query, ${errs} out-of-range (tolerance=${TOL.toFixed(1)})`};},
fauna(){
const sEnv=currentEnv,sTerr=terrain,sC=creatures,sS=creatureSpecies;
try{
const env=makeTestEnv();terrain=generateTerrainData(env);currentEnv=env;
creatureSpecies=generateCreatureSpecies(env);creatures=[];
const rng=new Rand(99);for(let i=0;i<20;i++)spawnCreature(rng);
for(let s=0;s<60;s++){rebuildGrid();updateCreatures(1/60);}
let bad=0;for(const c of creatures){if(!isFinite(c.x)||!isFinite(c.y)||!isFinite(c.heading))bad++;}
return{pass:bad===0,detail:`${creatures.length} fauna, 60 sim steps, ${bad} invalid`};
}finally{currentEnv=sEnv;terrain=sTerr;creatures=sC;creatureSpecies=sS;}},
fish(){
const sEnv=currentEnv,sTerr=terrain,sF=fishes,sS=fishSpecies;
try{
const env=makeTestEnv();terrain=generateTerrainData(env);currentEnv=env;
fishSpecies=generateFishSpecies(env);fishes=[];
const rng=new Rand(7);for(let i=0;i<12;i++)spawnFish(rng,fishSpecies[i%fishSpecies.length]);
for(let s=0;s<60;s++){rebuildGrid();for(const f of fishes)f.update(fishes,1/60);}
let bad=0;for(const f of fishes){if(!isFinite(f.head.x)||!isFinite(f.head.y))bad++;
for(const seg of f.segments){if(!isFinite(seg.x)||!isFinite(seg.y)){bad++;break;}}}
return{pass:bad===0,detail:`${fishes.length} fish, 60 sim steps, ${bad} invalid segments`};
}finally{currentEnv=sEnv;terrain=sTerr;fishes=sF;fishSpecies=sS;}},
render(){
try{drawFrame(performance.now()*.001);return{pass:true,detail:'1 frame drawn without exception'};}
catch(e){return{pass:false,detail:'draw threw: '+e.message};}}
};
function runOneTest(name){
const fn=Tests[name];
if(!fn){Con.error('No such test: '+name);return false;}
const t0=performance.now();
let pass=false,detail='';
try{const r=fn();pass=r.pass;detail=r.detail;}
catch(e){pass=false;detail='EXCEPTION: '+e.message;}
const ms=(performance.now()-t0).toFixed(1);
Con.log(pass?'test':'error',`${pass?'✔ PASS':'✘ FAIL'}  test.${name}  (${ms}ms)  ${detail}`);
return pass;}
Con.cmd('help','list all commands',()=>{
for(const n in Con.commands)Con.info('  '+n.padEnd(9)+' — '+Con.commands[n].desc);
return'';});
Con.cmd('clear','clear the console',()=>{Con.clear();return'';});
Con.cmd('test','run test suite: test [name]',(args)=>{
const name=args[0];
if(name){if(!Tests[name])return Con.error('No test "'+name+'". Available: '+Object.keys(Tests).join(', '));
runOneTest(name);return'';}
Con.test('— running full suite —');
let pass=0,fail=0;
for(const n of Object.keys(Tests)){if(runOneTest(n))pass++;else fail++;}
Con.test(`— suite done: ${pass} passed, ${fail} failed —`);
return'';});
Con.cmd('stats','entity census',()=>{
Con.info(`flora=${plants.length}  propagules=${floaters.filter(f=>f.alive).length}  grass=${grasses.length}`);
Con.info(`fauna=${creatures.filter(c=>!c.dead).length}  fish=${fishes.filter(f=>!f.dead).length}  detritus=${detritus.length}  kills=${worldKills}`);
Con.info(`species → flora=${(window._floraSpecies||[]).length}  fauna=${creatureSpecies.length}  fish=${fishSpecies.length}`);
return'';});
Con.cmd('biomes','biome distribution',()=>{
const fc={surface:0,reef:0,abyss:0};
for(const c of creatures)if(!c.dead)fc[getBiomeAt(c.y)]++;
Con.info(`fauna  ☀ surface=${fc.surface}  🌿 reef=${fc.reef}  🌋 abyss=${fc.abyss}`);
const pc={surface:0,reef:0,abyss:0};
for(const p of plants)pc[getBiomeAt(p.y)]++;
Con.info(`flora  ☀ surface=${pc.surface}  🌿 reef=${pc.reef}  🌋 abyss=${pc.abyss}`);
return'';});
Con.cmd('species','species/archetype breakdown',()=>{
Con.info('— flora archetypes —');
const fa={};for(const p of plants){const k=p.archetype?p.archetype.id:'?';fa[k]=(fa[k]||0)+1;}
for(const k in fa)Con.info('  '+k.padEnd(20)+fa[k]);
Con.info('— fauna plans —');
const ca={};for(const c of creatures){if(c.dead)continue;ca[c.g.plan]=(ca[c.g.plan]||0)+1;}
for(const k in ca)Con.info('  '+k.padEnd(20)+ca[k]);
Con.info('— fish archetypes —');
const fi={};for(const f of fishes){if(f.dead)continue;fi[f.genome.archetype]=(fi[f.genome.archetype]||0)+1;}
for(const k in fi)Con.info('  '+k.padEnd(20)+fi[k]);
return'';});
Con.cmd('perf','performance report',()=>{
Con.info(`fps=${Perf.fps.toFixed(0)}  avg=${Perf.avg.toFixed(0)}  min=${Perf.min.toFixed(0)}  worstLogic=${Perf.worstLogic.toFixed(1)}ms`);
Con.info(`entities=${plants.length+floaters.length+grasses.length+creatures.length+fishes.length+detritus.length}  canvas=${safeW()}×${safeH()}`);
return'';});
Con.cmd('env','current environment',()=>{
if(!currentEnv)return'no env';
const e=currentEnv;
Con.info(`seed=${e.seed}  richness=${e.richness.toFixed(2)} (${e.richnessLabel})`);
Con.info(`light=${e.light.toFixed(2)} flow=${e.flow.toFixed(2)} depth=${e.depth.toFixed(2)} nut=${e.nutrients.toFixed(2)} tox=${e.toxicity.toFixed(2)} alien=${e.alienness.toFixed(2)} mut=${e.mutation.toFixed(2)}`);
return'';});
Con.cmd('regen','regenerate world: regen [seed]',(args)=>{
if(args[0])DOM.seed.value=parseInt(args[0],10)||1;
buildCurrentEnv();regenerate();
return'regenerated (seed='+currentEnv.seed+')';});
Con.cmd('assert','scan + fix invalid entity state',()=>{
let bad=0;
for(const c of creatures){if(!isFinite(c.x)||!isFinite(c.y)||!isFinite(c.heading)||!isFinite(c.energy)){bad++;c.x=safeW()/2;c.y=safeH()/2;c.heading=0;}}
for(const f of fishes){if(!isFinite(f.head.x)||!isFinite(f.head.y)){bad++;f.head.x=safeW()/2;f.head.y=safeH()/2;}}
for(const p of plants){if(!isFinite(p.x)||!isFinite(p.y))bad++;}
if(bad)Con.warn(`found & reset ${bad} invalid entities`);
else Con.test('assert: all entities valid ✓');
return'';});
let lastTime=performance.now();
function animate(timestamp){
try{
const time=(timestamp||0)*.001;
let dt=(timestamp-lastTime)/1000;lastTime=timestamp;
dt=Math.min(.05,Math.max(dt,.0001));
const t0=performance.now();
updateWorld(dt,time);
const logic=performance.now()-t0;
drawFrame(time);
Perf.frame(dt,logic);
animate._errs=0;
DOM.statPlants.textContent=plants.length;
DOM.statFloat.textContent=floaters.filter(f=>f.alive).length;
DOM.statCreat.textContent=creatures.filter(c=>!c.dead).length;
DOM.statFish.textContent=fishes.length;
DOM.statKills.textContent=worldKills;
}catch(err){
if(!animate._errs||animate._errs<3){
Con.error('FRAME ERROR: '+((err&&err.message)||err));
if(err&&err.stack)Con.error('   at '+(err.stack.split('\n')[1]||'').trim());
animate._errs=(animate._errs||0)+1;}
}
requestAnimationFrame(animate);}
const debouncedRegen=debounce(()=>{if(DOM.autoRegen.checked)regenerate();},220);
const RENDER_INPUTS=['flow','light'];
document.querySelectorAll('#ui input, #ui select').forEach(el=>{
el.addEventListener('input',()=>{
syncLabels();
if(el.id==='pixel'){resizeRenderBuffer();}
else if(RENDER_INPUTS.includes(el.id)){updateRenderEnv();}
else{buildCurrentEnv();debouncedRegen();}});
el.addEventListener('change',()=>{
syncLabels();
if(el.id==='pixel'){resizeRenderBuffer();}
else{buildCurrentEnv();debouncedRegen();}});});
DOM.regen.addEventListener('click',()=>{animate._errs=0;buildCurrentEnv();regenerate();});
DOM.randomSeed.addEventListener('click',()=>{DOM.seed.value=Math.floor(Math.random()*999999);syncLabels();animate._errs=0;buildCurrentEnv();regenerate();});
DOM.canvas.addEventListener('mousedown',e=>{isDragging=true;lastMouse={x:e.clientX,y:e.clientY};});
window.addEventListener('mouseup',()=>{isDragging=false;});
window.addEventListener('mousemove',e=>{
if(!isDragging)return;
camera.x+=(e.clientX-lastMouse.x)/camera.zoom;
camera.y+=(e.clientY-lastMouse.y)/camera.zoom;
lastMouse={x:e.clientX,y:e.clientY};});
DOM.canvas.addEventListener('wheel',e=>{e.preventDefault();camera.zoom=clamp(camera.zoom*(e.deltaY>0?.9:1.1),.5,3);},{passive:false});
DOM.canvas.addEventListener('mousemove',e=>{
if(isDragging){DOM.hover.style.display='none';return;}
const rect=DOM.canvas.getBoundingClientRect();
const mx=(e.clientX-rect.left-safeW()/2)/camera.zoom+safeW()/2-camera.x;
const my=(e.clientY-rect.top-safeH()/2)/camera.zoom+safeH()/2-camera.y;
hoveredCreature=null;
for(const c of creatures){if(c.dead)continue;if(Math.hypot(c.x-mx,c.y-my)<c.g.size+10){hoveredCreature={type:'creature',ref:c};break;}}
if(!hoveredCreature){for(const f of fishes){if(f.dead)continue;if(Math.hypot(f.head.x-mx,f.head.y-my)<f.genome.size*15+10){hoveredCreature={type:'fish',ref:f};break;}}}
if(hoveredCreature){
DOM.hover.style.display='block';
DOM.hover.style.left=(e.clientX+15)+'px';
DOM.hover.style.top=(e.clientY+10)+'px';
if(hoveredCreature.type==='creature'){const c=hoveredCreature.ref;DOM.hover.innerHTML=`<span style="color:${DIET_COL[c.diet]}">●</span> ${PLAN_LABEL[c.g.plan]} · ${c.diet}${c.mendel?' · ✦ trait':''}`;}
else{const f=hoveredCreature.ref;DOM.hover.innerHTML=`<span style="color:#ffcc66">●</span> ${FISH_ARCH_LABEL[f.genome.archetype]} · Fish (size ${f.genome.size.toFixed(1)})${f.mendel?' · ✦ trait':''}`;}}
else{DOM.hover.style.display='none';}});
window.addEventListener('resize',debounce(()=>{resizeCanvas();buildCurrentEnv();regenerate();},200));
DOM.toggleUi.addEventListener('click',()=>{const h=DOM.ui.classList.contains('hidden');DOM.ui.classList.toggle('hidden');DOM.toggleUi.textContent=h?'Hide Panel':'Show Panel';});
try{
Con.init();
Con.info('engine booting…');
resizeCanvas();Con.info('canvas '+safeW()+'×'+safeH());
syncLabels();
buildCurrentEnv();Con.info('env ready (seed='+currentEnv.seed+', richness='+currentEnv.richness.toFixed(2)+' '+currentEnv.richnessLabel+')');
regenerate();
requestAnimationFrame(animate);
Con.info('render loop started');
setTimeout(()=>{Con.test('auto-running test suite…');Con.exec('test');Con.info('ready — type "help" for commands');},500);
}catch(err){
Con.error('BOOT FAILED: '+((err&&err.message)||err));
if(err&&err.stack)Con.error('   at '+(err.stack.split('\n')[1]||'').trim());
console.error(err);
}
</script>
</body>
