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
