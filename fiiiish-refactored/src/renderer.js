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
