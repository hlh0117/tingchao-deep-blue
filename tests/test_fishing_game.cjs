const { test } = require('node:test');
const assert = require('node:assert/strict');
const { FishingGame, FISH, MotionInput, decodeFrame } = require('../pc/fishing/model.js');
const {CircleReel}=require('../pc/fishing/orbit.js');
function fighting() { const g = new FishingGame(() => 0);g.cooperative=true; g.cast(); g.phase = 'fight'; return g; }
function tick(g, seconds, input) { for (let i = 0; i < seconds * 100; i++) g.step(.01, input); }
function awaitBite(g) { for (let i = 0; i < 2500 && g.phase !== 'bite'; i++) g.step(.01, {}); assert.equal(g.phase, 'bite'); }
function frame(seq = 1, time = 20, gyro = [0, 0, 360], accel = [0, 0, 1]) {
  return { seq, time, valid: true, calibrated: true, gyro, accel, buttons: 0 };
}
test('six-axis circle estimator recognizes fixed-facing circles, rejects reverse, stops and one-axis shaking',()=>{
 const circle=new CircleReel();circle.begin();
 const sample=(t,direction=1)=>[.2*Math.cos(t*Math.PI*2*direction),.16*Math.sin(t*Math.PI*2*direction),1];
 for(let i=0;i<200;i++)circle.ingest(sample(i*.02),[0,0,0],.02);
 circle.finish();let turns=0;
 for(let i=200;i<400;i++){circle.ingest(sample(i*.02),[0,0,0],.02);turns+=circle.rate*.02;}
 assert.ok(turns>3.4&&turns<4.2,turns);assert.ok(circle.rate>.8&&circle.rate<1.2);
 for(let i=0;i<50;i++)circle.ingest([0,0,1],[0,0,0],.02);assert.equal(circle.rate,0);
 for(let i=0;i<100;i++)circle.ingest(sample(i*.02,-1),[0,0,0],.02);assert.ok(circle.rate<.02);
 circle.ingest(sample(0),[0,0,0],0);assert.equal(circle.rate,0);
 const shake=new CircleReel();shake.begin();for(let i=0;i<200;i++)shake.ingest([.2*Math.sin(i*.02*Math.PI*2),0,1],[0,0,0],.02);
 assert.throws(()=>shake.finish(),/圆周/);
});
test('raising rod gives 1:1 transmission; low rod requires eight input turns', () => {
  const low = fighting(), high = fighting(); high.lift = .8;
  tick(low, 2, { lift: 0, reelRate: 1 }); tick(high, 2, { lift: .8, reelRate: 1 });
  assert.ok(Math.abs(low.spool - .25) < 1e-9); assert.ok(Math.abs(high.spool - 2) < 1e-9);
  assert.ok(high.distance < low.distance);
});
test('direct retrieve is the default and does not require raising the rod',()=>{const g=new FishingGame(()=>0);g.cast();g.phase='fight';tick(g,2,{lift:0,reelRate:1});assert.equal(g.cooperative,false);assert.equal(g.spool,g.turns);assert.ok(g.spool>1.9);});

test('charged casts are bounded and monotonic for float and every lure',()=>{
 const {LURES}=require('../pc/fishing/lures');for(const method of ['float','lure'])for(const lure of LURES){let last=0;for(const power of [-1,0,.25,.5,1,5]){const g=new FishingGame(()=>.5);g.method=method;g.lureId=lure.id;g.cast(power);assert.ok(g.distance>=last);last=g.distance;assert.ok(g.distance>=(method==='float'?14:lure.minCast)&&g.distance<=(method==='float'?36:lure.maxCast));}}
});
test('higher gearing reduces winding effort while preserving actual handle turns and fish payout',()=>{
 for(const id of ['sparus_aurata','dicentrarchus_labrax','caranx_ignobilis']){
  const run=(pace,assist)=>{const g=new FishingGame(()=>.5);g.cast();g.phase='fight';g.fish={...FISH.find(f=>f.id===id),leap:0};g.lineBudget=g.hookBudget=Infinity;g.fightPace=pace;g.retrieveAssist=assist;
   for(let i=0;i<18000&&g.phase==='fight';i++)g.step(.01,{lift:.65,reelRate:g.dragActive?.65:1.2});assert.equal(g.phase,'caught');return g;};
  const old=run(1,1),newer=run(1.5,2);assert.ok(newer.turns<old.turns*.6&&newer.turns>old.turns*.2,{id,old:old.turns,newer:newer.turns});assert.ok(newer.clock>=4.5);if(id!=='sparus_aurata')assert.ok(newer.lineOut>0);
 }
 const a=fighting(),b=fighting();a.retrieveAssist=1;b.retrieveAssist=2;tick(a,.5,{lift:.7,reelRate:1});tick(b,.5,{lift:.7,reelRate:1});assert.equal(a.turns,b.turns);assert.equal(a.spool,b.spool);assert.ok(Math.abs((24-b.distance)/(24-a.distance)-2)<1e-9);assert.equal(a.fishPull,b.fishPull);
});
test('fast conical winding survives 450–650 dps, speed changes, packet jitter and stopping',()=>{
 const c=new CircleReel();c.begin();c.kind='cone';let phase=0;
 for(const [hz,amp]of [[1,90],[3.5,450],[5.5,650],[1,90]]){for(let i=0;i<240;i++){const dt=i%3===0?.024:.018;phase+=dt*Math.PI*2*hz;c.ingest([0,0,1],[amp*Math.cos(phase),amp*.8*Math.sin(phase),3],dt);}assert.ok(Math.abs(c.rate-hz)<.3,{hz,rate:c.rate});}
 for(let i=0;i<60;i++)c.ingest([0,0,1],[0,0,0],.02);assert.equal(c.rate,0);
 for(let i=0;i<120;i++){phase-=.02*Math.PI*4;c.ingest([0,0,1],[300*Math.cos(phase),240*Math.sin(phase),3],.02);}assert.ok(c.rate<.02);
});
test('conical wrist motion learns gyro axes automatically across changing speed and a stop',()=>{const m=new MotionInput();m.reelGesture='cone';let phase=0;for(let i=0;i<250;i++){phase+=.02*Math.PI*2*(i<100?.8:1.3);m.ingest(frame(i,i*20,[100*Math.cos(phase),80*Math.sin(phase),5],[0,0,1]),i*20);}assert.ok(m.reelCalibrated);assert.ok(m.rate>.7&&m.rate<1.7,m.rate);for(let i=250;i<300;i++)m.ingest(frame(i,i*20,[0,0,0],[0,0,1]),i*20);assert.ok(m.rate<.02);});
test('rod lift ignores rolling the wrist around the learned rod axis',()=>{const m=new MotionInput();m.ingest(frame(1,20,[0,0,0],[0,0,1]),20);m.captureRod();m.ingest(frame(2,40,[0,0,0],[.8660254,0,.5]),40);m.captureRod(true);for(let i=3;i<40;i++)m.ingest(frame(i,i*20,[0,0,0],[.5,-.8660254,0]),i*20);assert.ok(Math.abs(m.rawLift-.5)<.01,m.rawLift);assert.ok(Math.abs(m.lift-.5)<.02,m.lift);});
test('cone detection also handles a grip with nearly constant body gyro and rotating gravity',()=>{const m=new MotionInput();m.reelGesture='cone';for(let i=0;i<220;i++){const p=i*.02*Math.PI*2;m.ingest(frame(i,i*20,[90,0,300],[.28*Math.cos(p),.28*Math.sin(p),.96]),i*20);}assert.ok(m.reelCalibrated);assert.ok(m.rate>.75&&m.rate<1.3,m.rate);});
test('fish stays below water after hook-set, then species can shake the hook repeatedly even far out',()=>{
 const g=fighting();g.fish=FISH.find(f=>f.id==='megalops_atlanticus');g.distance=46;g.lineBudget=g.hookBudget=Infinity;
 tick(g,6,{lift:.7,reelRate:0});assert.equal(g.jumpSerial,0);assert.equal(g.jump,0);
 tick(g,17,{lift:.7,reelRate:0});assert.ok(g.distance>=46&&g.jumpSerial>=2);
 const ray=fighting();ray.fish=FISH.find(f=>f.id==='raja_clavata');ray.distance=46;ray.lineBudget=ray.hookBudget=Infinity;
 tick(ray,30,{lift:.7,reelRate:0});assert.equal(ray.jumpSerial,0);
});
test('a prompt partial lift hooks before the display finishes smoothing, with late-strike grace',()=>{const g=new FishingGame(()=>0);g.cast();awaitBite(g);g.phaseTime=g.biteWindow+.25;g.lift=.02;g.lastInputLift=0;g.step(.02,{lift:.3,strikeLift:.3});assert.equal(g.phase,'fight');});
test('timely Abo black-float strikes hook about 70 percent, with no automatic catch or expired strike',()=>{
 for(const type of ['black','slowBlack']){let hooked=0;for(let i=0;i<1000;i++){const g=new FishingGame(()=>(i+.5)/1000);g.phase='bite';g.biteVisual=type;g.biteWindow=2.2;g.phaseTime=2;g.step(.02,{lift:.35,strikeLift:.35});if(g.phase==='fight')hooked++;else assert.equal(g.phase,'lost');}assert.equal(hooked,700);}
 const late=new FishingGame(()=>0);late.phase='bite';late.biteVisual='black';late.biteWindow=2.2;late.phaseTime=3;late.step(.02,{lift:.8});assert.equal(late.phase,'lost');
});
test('lifting alone never winds the reel; reverse turns never wind', () => {
  const g = fighting(); tick(g, 2, { lift: .8, reelRate: -1 });
  assert.equal(g.spool, 0); assert.equal(g.turns, 0);
});
test('full cast, wait, bite, hook, fight and landing are playable', () => {
  const g = new FishingGame(() => 0); assert.ok(g.cast()); assert.equal(g.cast(), false);
  awaitBite(g);
  tick(g, .3, { lift: .8 }); assert.equal(g.phase, 'fight');
  tick(g, 45, { lift: .72, reelRate: 1.2 });
  assert.equal(g.phase, 'caught'); assert.equal(g.caught.length, 1); assert.ok(g.cast());
});
test('missed bite, slack escape, red-zone line break and retry', () => {
  const g = new FishingGame(() => 0); g.cast(); tick(g, 20, {}); assert.equal(g.phase, 'lost'); assert.ok(g.cast());
  const slack = fighting(); tick(slack, 7, {}); assert.equal(slack.phase, 'lost');
  const hard = fighting(); hard.fish = FISH.find(f => f.id === 'caranx_ignobilis'); hard.dragN = 68;
  tick(hard, 22, { lift: 0, reelRate: 3 }); assert.equal(hard.phase, 'lost'); assert.match(hard.reason, /绷断/);
});
test('all 32 species include tarpon, sea bass and GT with independent marine profiles', () => {
  assert.equal(FISH.length, 32); assert.equal(new Set(FISH.map(f => f.id)).size, 32);
  assert.ok(FISH.find(f=>f.id==='megalops_atlanticus').leap>.9);
  assert.ok(FISH.find(f=>f.id==='dicentrarchus_labrax'));
  assert.ok(FISH.find(f=>f.id==='caranx_ignobilis').name.includes('GT'));
  assert.ok(FISH.every(f => f.habitat === 'marine'));
  assert.ok(new Set(FISH.map(f => f.power)).size > 18);
  assert.ok(FISH.find(f => f.id === 'makaira_nigricans').power > FISH[0].power * 2);
  assert.ok(FISH.find(f => f.id === 'istiophorus_platypterus').leap > FISH.find(f => f.id === 'epinephelus_lanceolatus').leap * 10);
});
test('bite patterns and strike-window lengths are randomized every cast', () => {
  let seed = 171; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = new FishingGame(rnd), patterns = new Set(), windows = new Set();
  for (let i = 0; i < 30; i++) { g.phase='ready'; g.cast(); patterns.add(g.bitePlan.map(s => s.type).join(',')); windows.add(g.bitePlan.at(-1).duration.toFixed(2)); }
  assert.ok(patterns.size >= 5); assert.ok(windows.size > 15);
});
test('random exploratory takes and first committed bite start within 4.5 seconds of landing',()=>{
  let seed=818;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const arrivals=[],types=new Set(),bands=new Set(),windows=[];let abandoned=0,direct=0;
  for(let i=0;i<400;i++){
    const g=new FishingGame(random);g.cast();arrivals.push(g.biteAfter);bands.add(g.arrivalBand);
    g.bitePlan.forEach(s=>types.add(s.type));if(!g.committed)abandoned++;
    const first=g.bitePlan.findIndex(s=>s.valid);
    if(first>=0)assert.ok(g.biteAfter+g.bitePlan.slice(0,first).reduce((sum,s)=>sum+s.duration,0)<=4.500001);
    if(g.bitePlan[0].valid)direct++;windows.push(...g.bitePlan.filter(s=>s.valid).map(s=>s.duration));
    let landedAt;
    for(let frame=0;frame<450&&g.phase!=='bite'&&g.phase!=='lost';frame++){
      g.step(.02,{});if(g.phase==='waiting'&&landedAt==null)landedAt=g.clock;
    }
    if(g.phase==='bite')assert.ok(g.clock-landedAt<=5,'Discrete frame timing must also meet the five-second limit');
    tick(g,140,{});assert.equal(g.phase,'lost');
    if(!g.committed)assert.match(g.reason,/没有形成有效吃口/);
  }
  assert.equal(bands.size,3);assert.ok(Math.min(...arrivals)<.3&&Math.max(...arrivals)>3&&Math.max(...arrivals)<=3.4);
  assert.ok(types.has('slowBlack')&&types.has('slowTravel')&&types.has('peck')&&types.has('tapHold'));
  assert.ok(abandoned>10&&direct>10);assert.ok(Math.min(...windows)>=1.6&&Math.max(...windows)>4);
});
test('early strike loses bait, late strike misses and holding rod never auto-hooks', () => {
  const early = new FishingGame(() => 0); early.cast();early.bitePlan[0].duration=2; while(early.phase !== 'nibbling') early.step(.01,{});
  tick(early,.3,{lift:.76}); assert.equal(early.phase,'lost'); assert.match(early.reason,/过早/);
  const late = new FishingGame(() => 0); late.cast(); awaitBite(late); tick(late,late.biteWindow+.7,{});
  assert.equal(late.phase,'lost'); assert.equal(late.hook(),false);
  const held = new FishingGame(() => 0); held.cast(); held.lift=.76;
  tick(held,20,{lift:.76}); assert.equal(held.phase,'lost'); assert.equal(held.caught.length,0);
});
test('fish surges can take line while the player is actively reeling; drag changes payout', () => {
  const loose = fighting(), tight = fighting();
  for(const g of [loose,tight]){g.fish=FISH.find(f=>f.id==='makaira_nigricans');g.phaseTime=1.5;g.lift=.7;}
  loose.dragN=12;tight.dragN=60;const start=loose.distance;
  tick(loose,.6,{lift:.7,reelRate:.7});tick(tight,.6,{lift:.7,reelRate:.7});
  assert.ok(loose.distance>start);assert.ok(loose.lineOut>tight.lineOut);assert.ok(loose.dragTurns>0);
  assert.ok(loose.dashCount>0);assert.ok(loose.dragActive);
});
test('actual fish weight increases pulling force; heavy species choose short, medium and ten-second runs',()=>{
 const force=kg=>{const g=new FishingGame(()=>.5);g.cast();g.fish={...FISH.find(f=>f.id==='caranx_ignobilis'),kg};g.phase='fight';tick(g,1.2,{lift:.65,reelRate:0});return g;};
 const small=force(3),ten=force(10),large=force(25);
 assert.ok(ten.fishPull>small.fishPull*1.7&&large.fishPull>ten.fishPull*1.6);
 assert.ok(large.dragActive&&large.lineOutRate>ten.lineOutRate);
 const sample=(fish,n)=>{let seed=n;const g=new FishingGame(()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;});g.cast();g.phase='fight';g.fish={...fish};g.phaseTime=.8;g.step(.01,{lift:.65});return g;};
 const gt=FISH.find(f=>f.id==='caranx_ignobilis'),smallFish=FISH.find(f=>f.id==='clupea_harengus');let short=0,medium=0,long=0,tens=0,smallLong=0;
 for(let n=1;n<=700;n++){const a=sample(gt,n),b=sample(smallFish,n);const d=a.runPlan.duration;
  assert.ok(d>=1&&d<=10);if(d<=2)short++;if(d>=3&&d<=4)medium++;if(d>=6)long++;if(d===10)tens++;if(b.runPlan.duration>=6)smallLong++;
 }
 assert.ok(short>100&&medium>25&&long>200&&tens>5&&long>smallLong*4,JSON.stringify({short,medium,long,tens,smallLong}));
 const sustained=new FishingGame(()=>.99);sustained.cast();sustained.fish={...gt,kg:25};sustained.phase='fight';sustained.lineBudget=sustained.hookBudget=Infinity;
 let longest=0,current=0;for(let i=0;i<1250;i++){sustained.step(.01,{lift:.65});current=sustained.dragActive?current+.01:0;longest=Math.max(longest,current);}
 assert.ok(longest>9.5,longest);assert.equal(sustained.runPlan?.duration||10,10);assert.ok(sustained.dashCount>=1);assert.equal(sustained.phase,'fight');
});

test('large fish recover and surge repeatedly, with clearly stronger payout and longer endurance',()=>{
 const run=kg=>{let seed=202;const g=new FishingGame(()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;});g.cast();g.phase='fight';g.fish={...FISH.find(f=>f.id==='caranx_ignobilis'),kg,leap:0};g.distance=60;g.lineBudget=g.hookBudget=Infinity;let recovery=false,renewed=false,previous=false,max=0,earlyStamina=0;for(let i=0;i<2400;i++){g.step(.01,{lift:.65,reelRate:1.2});if(previous&&!g.dragActive)recovery=true;if(recovery&&g.dragActive)renewed=true;previous=g.dragActive;max=Math.max(max,g.lineOutRate);if(i===699)earlyStamina=g.stamina;}return {g,recovery,renewed,max,earlyStamina};};
 const small=run(1),big=run(25);
 assert.ok(big.g.dashCount>=3&&big.recovery&&big.renewed,JSON.stringify(big));
 assert.ok(big.g.lineOut>small.g.lineOut*3&&big.max>small.max*2);
 assert.ok(big.earlyStamina>small.earlyStamina+.25);assert.equal(big.g.phase,'fight');
});
test('aerobatic species launch, shake and land; over-lifting plus hard winding can throw hook', () => {
  const g=fighting();g.fish=FISH.find(f=>f.id==='istiophorus_platypterus');g.phaseTime=6.19;g.nextJump=6.2;g.distance=6;g.stamina=.5;g.lift=1;
  tick(g,.5,{lift:1,reelRate:2.2});assert.ok(g.jump>.5);assert.equal(g.jumpCount,1);
  tick(g,1,{lift:1,reelRate:2.2});assert.equal(g.phase,'lost');assert.match(g.reason,/洗鳃/);
  const safe=fighting();safe.fish=g.fish;safe.phaseTime=6.19;safe.nextJump=6.2;safe.distance=6;safe.stamina=.5;safe.lift=.68;
  tick(safe,1.8,{lift:.68,reelRate:1});assert.equal(safe.phase,'fight');assert.equal(safe.jump,0);assert.ok(safe.washRisk<.1);
});
test('pause and invalid delta cannot advance game', () => {
  const g = fighting(); g.paused = true; tick(g, 10, { lift: 1, reelRate: 2 }); assert.equal(g.clock, 0);
  g.paused = false; g.step(NaN); g.step(-10); assert.equal(g.clock, 0);
  g.step(.02, { lift: NaN, reelRate: Infinity }); assert.ok(Number.isFinite(g.distance));
});
test('line and hook losses are probabilistic, and unsafe fighting raises their frequency',()=>{
 let panic=0,patient=0,shakes=0,soft=0;
 for(let n=1;n<=220;n++){
  const make=()=>{let seed=n;const g=new FishingGame(()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;});g.cast();g.phase='fight';g.fish=FISH.find(f=>f.id==='caranx_ignobilis');g.phaseTime=1;g.distance=80;return g;};
  const a=make(),b=make();a.lift=.3;b.lift=.7;tick(a,8,{lift:.3,reelRate:5});tick(b,8,{lift:.7,reelRate:.8});
  if(a.phase==='lost'&&/绷断/.test(a.reason))panic++;if(b.phase==='lost'&&/绷断/.test(b.reason))patient++;
  for(const risky of [true,false]){const g=make();g.fish=FISH.find(f=>f.id==='istiophorus_platypterus');g.phaseTime=6.19;g.nextJump=6.2;g.distance=6;g.stamina=.5;g.lineBudget=Infinity;g.lift=risky?1:.7;
   tick(g,1.65,{lift:g.lift,reelRate:risky?2.5:.8});if(g.phase==='lost'&&/洗鳃/.test(g.reason)){if(risky)shakes++;else soft++;}}
 }
 assert.ok(panic>patient+20&&panic>10&&panic<220,{panic,patient});
 assert.ok(shakes>soft+20&&shakes<220,{shakes,soft});
});
test('stronger line tolerates ordinary winding but sustained extreme load and repeated hard jerks can break it',()=>{
 const results={normal:0,normalPump:0,locked:0,jerk:0};
 for(const kind of Object.keys(results))for(let n=1;n<=160;n++){
  let seed=n*1291;const g=new FishingGame(()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;});g.cast();g.phase='fight';g.fish={...FISH.find(f=>f.id==='caranx_ignobilis'),kg:22,leap:0};g.distance=80;g.lift=.65;g.lastInputLift=.65;if(kind==='locked')g.dragN=68;
  assert.equal(g.lineStrength,96);
  for(let i=0;i<1600&&g.phase==='fight';i++)g.step(.01,{lift:kind==='jerk'?(i%50<25?.95:.1):kind==='normalPump'?(i%200<100?.95:.1):.65,reelRate:kind==='locked'?5.5:kind==='jerk'?.8:1.4});
  if(g.phase==='lost'&&/绷断/.test(g.reason))results[kind]++;
 }
 assert.ok(results.normal>0&&results.normal<50&&results.normalPump<50,JSON.stringify(results));assert.ok(results.locked>results.normal+35&&results.locked<160,JSON.stringify(results));assert.ok(results.jerk>results.normal+35,JSON.stringify(results));
 const hook=new FishingGame(()=>0);hook.cast();awaitBite(hook);hook.step(.02,{lift:1,strikeLift:1});assert.equal(hook.phase,'fight');assert.equal(hook.lineJerkLoad,0,'A normal initial hook-set must not be treated as repeated hard pumping');
});
test('a big fish pays out under hard winding and a high rod: one 70% check per run',()=>{
 const start=()=>{
  const g=new FishingGame(()=>.5);g.cast();
  Object.assign(g,{phase:'fight',phaseTime:1,fish:{...FISH.find(f=>f.id==='caranx_ignobilis'),kg:22,leap:0},
   runPlan:{start:.8,end:6,strength:1,recovery:2},lift:.9,lastInputLift:.9,lineBudget:Infinity,hookBudget:Infinity});
  return g;
 };
 let cuts=0;
 for(let n=0;n<100;n++){
  const g=start();let rolls=0;
  g.random=()=>{rolls++;return (n+.5)/100;};
  tick(g,2.2,{lift:.9,reelRate:2.5});
  assert.equal(rolls,1);
  if(g.phase==='lost'){assert.match(g.reason,/高扬竿硬收/);cuts++;}
 }
 assert.equal(cuts,70);
 for(const input of [{lift:.9,reelRate:0},{lift:.55,reelRate:2.5},{lift:.9,reelRate:1.4}]){
  const g=start();tick(g,2,input);assert.equal(g.forcedRunChecked,false);
 }
 const g=start();tick(g,.7,{lift:.9,reelRate:2.5});tick(g,.2,{lift:.9,reelRate:0});tick(g,.7,{lift:.9,reelRate:2.5});
 assert.equal(g.forcedRunChecked,false);
});
test('about two seconds of repeated jerks on a taut line triggers one 80% check',()=>{
 let cuts=0;
 for(let seed=0;seed<100;seed++){
  const g=new FishingGame(()=>.5);g.cast();
  Object.assign(g,{phase:'fight',phaseTime:1,fish:{...FISH.find(f=>f.id==='caranx_ignobilis'),kg:22,leap:0},
   runPlan:{start:.8,end:7,strength:1,recovery:2},distance:46,lineBudget:Infinity,hookBudget:Infinity});
  let rolls=0;
  g.random=()=>{rolls++;return(seed+.5)/100;};
  for(let i=0;i<150;i++)g.step(.01,{lift:i%50<25?.9:.1,reelRate:.8});
  assert.equal(rolls,0);
  for(let i=150;i<350;i++)g.step(.01,{lift:i%50<25?.9:.1,reelRate:.8});
  assert.equal(rolls,1);
  if(g.phase==='lost'){assert.match(g.reason,/连续猛烈抽竿/);cuts++;}
 }
 assert.equal(cuts,80);
});
test('five lure profiles support empty casts and retrieve strikes, rather than automatic bites on every cast',()=>{
 const {LURES}=require('../pc/fishing/lures.js');assert.equal(LURES.length,5);
 for(const lure of LURES){let hits=0,empty=0;
  for(let n=1;n<=140;n++){
   let seed=n*411;const g=new FishingGame(()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;});
   g.method='lure';g.lureId=lure.id;g.cast();assert.ok(g.castDistance>=35);
   for(let i=0;i<2600&&g.phase!=='fight'&&g.phase!=='lost';i++)g.step(.05,{lift:i%20<4?.8:.18,reelRate:1.5});
   if(g.phase==='fight'){hits++;assert.ok(g.strikeShock>0);}else{empty++;assert.match(g.reason,/没有中鱼/);}
  }
  assert.ok(hits>55&&hits<110&&empty>0,{id:lure.id,hits,empty});
 }
});
test('binary packet respects signed axes, flags, timestamp and sequence', () => {
  const b = new ArrayBuffer(20), v = new DataView(b); v.setUint8(0, 1); v.setUint8(1, 3);
  v.setUint16(4, 65535, true); v.setInt16(8, -4096, true); v.setInt16(18, -5760, true);
  const f = decodeFrame(v); assert.equal(f.accel[0], -1); assert.equal(f.gyro[2], -360); assert.ok(f.calibrated);
  assert.throws(() => decodeFrame(new ArrayBuffer(19))); v.setUint8(0, 2); assert.throws(() => decodeFrame(v));
});
test('motion ignores duplicate and reordered frames and safely unwraps sequence', () => {
  const m = new MotionInput(); assert.ok(m.ingest(frame(65535, 65520), 0));
  assert.ok(m.ingest(frame(0, 4), 20)); assert.equal(m.rate, 1);
  assert.equal(m.ingest(frame(0, 4), 21), false); assert.equal(m.ingest(frame(65535, 65520), 22), false);
  assert.ok(m.fresh(349)); assert.ok(!m.fresh(400));
});
test('dropouts cannot invent rotation; invalid IMU or bias flag disables input', () => {
  const m = new MotionInput(); m.ingest(frame(), 0); m.ingest(frame(2, 40), 20);
  const before = m.angles[2]; m.ingest(frame(3, 1040), 1020);
  assert.equal(m.rate, 0); assert.equal(m.angles[2], before);
  m.ingest({ ...frame(4, 1060), valid: false }, 1040); assert.equal(m.fresh(1041), false);
  assert.equal(m.rate, 0); assert.equal(m.ingest({ ...frame(5), gyro: [NaN, 1, 2] }, 1060), false);
});
test('one complete turn identifies axis and direction, suppresses reverse winding', () => {
  const m = new MotionInput(); m.ingest(frame(0, 0, [0, -360, 0]), 0); m.beginReelCalibration();
  for (let i = 1; i <= 50; i++) m.ingest(frame(i, i * 20, [0, -360, 0]), i * 20);
  m.finishReelCalibration(); assert.equal(m.axis, 1); assert.equal(m.sign, -1);
  m.ingest(frame(51, 1020, [0, -360, 0]), 1020); assert.equal(m.rate, 1);
  m.ingest(frame(52, 1040, [0, 360, 0]), 1040); assert.equal(m.rate, 0);
});
test('rod calibration supports both mounting directions and requires useful span', () => {
  for (const sign of [1, -1]) {
    const m = new MotionInput(); m.ingest(frame(0, 0), 0); m.captureRod(false);
    assert.throws(() => m.captureRod(true), /20/);
    const accel = [sign * Math.sin(Math.PI / 3), 0, Math.cos(Math.PI / 3)];
    m.ingest(frame(1, 20, [0, 0, 0], accel), 20); m.captureRod(true);
    for (let i = 2; i < 50; i++) m.ingest(frame(i, i * 20, [0, 0, 0], accel), i * 20);
    assert.ok(m.lift > .99); assert.ok(m.rodCalibrated);
  }
});
test('premature circle confirmation keeps capturing and can succeed after more motion and a stop',()=>{
 const m=new MotionInput();m.beginReelCalibration('cone');
 for(let i=0;i<20;i++)m.ingest(frame(i,i*20,[0,0,0]),i*20);
 assert.throws(()=>m.finishReelCalibration());assert.equal(m.orbit.capturing,true);assert.equal(m.orbitFallback.capturing,true);
 for(let i=20;i<220;i++){const p=i*.02*Math.PI*2;m.ingest(frame(i,i*20,[100*Math.cos(p),80*Math.sin(p),0]),i*20);}
 assert.ok(m.reelCalibrated);for(let i=220;i<320;i++)m.ingest(frame(i,i*20,[0,0,0]),i*20);
 m.finishReelCalibration();assert.equal(m.reelCalibrated,true);assert.equal(m.orbit.capturing,false);assert.equal(m.orbitFallback.capturing,false);
});
test('rod re-calibration averages a stable hold and failed endpoint preserves the previous valid grip',()=>{
 const m=new MotionInput();m.ingest(frame(0,0,[0,0,0],[0,0,1]),0);m.captureRod();m.ingest(frame(1,20,[0,0,0],[.8660254,0,.5]),20);m.captureRod(true);
 const before={neutral:m.neutral.slice(),tangent:m.rodTangent.slice(),span:m.rodSpan};
 for(let i=2;i<32;i++)m.ingest(frame(i,i*20,[0,0,0],[0,.1,Math.sqrt(.99)]),i*20);m.captureRod(false,true);
 assert.ok(m.rodCalibrated);assert.deepEqual(m.neutral,before.neutral);assert.throws(()=>m.captureRod(true,true),/当前两姿势/);assert.deepEqual(m.rodTangent,before.tangent);assert.equal(m.rodSpan,before.span);
 for(let i=32;i<62;i++)m.ingest(frame(i,i*20,[0,0,0],[.8660254,.05,.4974937]),i*20);m.captureRod(true,true);assert.ok(m.rodCalibrated);assert.equal(m.pendingRodNeutral,null);assert.ok(m.rodSpan>.8);
 for(let i=62;i<80;i++)m.ingest(frame(i,i*20,[70,0,0],[.8660254,.05,.4974937]),i*20);assert.throws(()=>m.captureRod(false,true),/拿稳/);
});
test('rod pumping velocity uses sensor timestamps, and a notification gap cannot invent a hard jerk',()=>{
 const m=new MotionInput();let seq=0,time=0;const feed=(lift,dt=24)=>{time+=dt;const a=lift*Math.PI/3;m.ingest(frame(++seq,time,[0,0,0],[Math.sin(a),0,Math.cos(a)]),time);};
 feed(0);m.captureRod();feed(1);m.captureRod(true);for(let i=0;i<40;i++)feed(0);
 for(let i=1;i<=15;i++)feed(i*.048);assert.ok(m.liftVelocity>1.6&&m.liftVelocity<2.4,m.liftVelocity);
 feed(.2,1000);assert.equal(m.liftVelocity,0);
 for(let i=0;i<30;i++)feed(.1);for(let i=1;i<=5;i++)feed(.1+i*.15);assert.ok(m.liftVelocity>4,m.liftVelocity);
});
test('rod calibration learns the gravity plane for arbitrary sensor mounting', () => {
  const m = new MotionInput(); m.ingest(frame(0, 0, [0, 0, 0], [1, 0, 0]), 0); m.captureRod(false);
  const raised = [.5, Math.sqrt(.75), 0];
  m.ingest(frame(1, 20, [0, 0, 0], raised), 20); m.captureRod(true);
  for (let i = 2; i < 50; i++) m.ingest(frame(i, i * 20, [0, 0, 0], raised), i * 20);
  assert.ok(m.lift > .99);
});
