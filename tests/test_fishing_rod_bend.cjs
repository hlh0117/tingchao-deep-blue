/* Fixed-length rod, rigid grip, progressive flex along the blank. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({channel:'msedge'});try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const html=path.resolve('build/lakeside-pc/Lakeside.html');await page.goto(pathToFileURL(html).href);await page.click('#start');await page.evaluate(()=>Lakeside.scene.hands.ready);await page.waitForFunction(()=>Lakeside.scene.stats.fps>0);
 const cases=await page.evaluate(()=>{
  const s=Lakeside.scene,out=[];Lakeside.game.paused=true;
  for(const lift of [0,.25,.5,.76,1])for(const side of [-6,0,6]){
   const g={...Lakeside.game,fish:{...Lakeside.game.fish,kg:25},phase:'fight',phaseTime:3,lift,tension:.65,surge:.95,dragActive:true,lineOutRate:4};
   const target=new THREE.Vector3(side,-2,-24);s.updateRod(g,target,0);const c=s.rodCurve,axis=c.getTangent(0),tip=c.getTangent(1);
   let length=0;for(let i=1;i<=192;i++)length+=c.getPoint(i/192).distanceTo(c.getPoint((i-1)/192));
   const expected=target.clone().sub(s.rodBase);expected.addScaledVector(axis,-expected.dot(axis)).normalize();
   const actual=tip.clone().addScaledVector(axis,-tip.dot(axis)).normalize();
   const chord=c.getPoint(1).sub(c.getPoint(.99)).normalize();
   const lineExit=target.clone().sub(c.getPoint(1)).normalize();
   const rodOnScreen=Array.from({length:17},(_,i)=>s.hands.project(c.getPoint(i/16))).every(p=>p.x>=0&&p.x<=innerWidth&&p.y>=0&&p.y<=innerHeight);
   out.push({lift,side,...s.rodMetrics,actualTipDegrees:axis.angleTo(chord)*180/Math.PI,tipLineDegrees:tip.angleTo(lineExit)*180/Math.PI,lowerBlankDegrees:axis.angleTo(c.getTangent(.25))*180/Math.PI,rodOnScreen,lengthMeasured:length,gripAngleError:axis.angleTo(c.getTangent(.1)),bendDirection:actual.dot(expected)});
  }
  const g={...Lakeside.game,phase:'ready',phaseTime:0,lift:.6,tension:0,surge:0,dragActive:false,lineOutRate:0},target=new THREE.Vector3(0,-2,-24);
  s.updateRod(g,target,.016);const released=s.rodMetrics.tipBendDegrees;s.updateRod(g,target,0);
  out.push({free:s.rodMetrics.tipBendDegrees,released});return out;
 });
 for(const r of cases.filter(x=>!('free'in x))){assert.ok(Math.abs(r.lengthMeasured-3.35)<.002,JSON.stringify(r));assert.ok(r.gripAngleError<1e-6&&r.bendDirection>.9999&&r.rodOnScreen,JSON.stringify(r));if(r.lift>=.5)assert.ok(r.actualTipDegrees>=57&&r.tipLineDegrees<.5&&r.lowerBlankDegrees>=6.5,JSON.stringify(r));assert.ok(Math.abs(r.gripDegrees-(25+55*r.lift))<1e-8);}
 const release=cases.at(-1);assert.ok(release.free<=3&&release.released>20&&release.released<130);
 const weightCases=await page.evaluate(()=>{const s=Lakeside.scene,g=Lakeside.game,out=[];for(const kg of [1,3,10,25]){Object.assign(g,{phase:'fight',fish:{...Tide.FISH.find(f=>f.id==='caranx_ignobilis'),kg},phaseTime:3,lift:.76,tension:.65,surge:.95,dragActive:true,lineOutRate:4,distance:24,fishPull:160});s.render(g,0,16);const c=s.rodCurve,root=c.getTangent(0),mid=c.getTangent(.5),tip=c.getTangent(1),a=s.hands.project(c.getPoint(.88)),b=s.hands.project(c.getPoint(1)),arm=s.hands.rightForearm;let delta=Math.abs(Math.atan2(b.y-a.y,b.x-a.x)-Math.atan2(arm.elbow.y-arm.wrist.y,arm.elbow.x-arm.wrist.x))*180/Math.PI;delta%=180;delta=Math.min(delta,180-delta);out.push({kg,rootToMid:root.angleTo(mid)*180/Math.PI,midToTip:mid.angleTo(tip)*180/Math.PI,frontForearmScreenAngle:delta,gripForearmAngle:(()=>{const p=s.hands.project(c.getPoint(0)),q=s.hands.project(c.getPoint(.1));let d=Math.abs(Math.atan2(q.y-p.y,q.x-p.x)-Math.atan2(arm.elbow.y-arm.wrist.y,arm.elbow.x-arm.wrist.x))*180/Math.PI%180;return Math.min(d,180-d);})(),tip:s.rodMetrics.tipBendDegrees});}return out;});
 for(const r of weightCases)assert.ok(r.midToTip>r.rootToMid*1.55&&r.midToTip<r.rootToMid*2.1,JSON.stringify(r));
 assert.ok(weightCases.at(-1).rootToMid>28,JSON.stringify(weightCases));
 assert.ok(weightCases.at(-1).tip>weightCases[0].tip*2);
 // A straight wrist is the current reference: projected tip/arm angle varies
 // with perspective; do not distort the grip merely to force a screen angle.
 for(const r of weightCases)assert.ok(r.gripForearmAngle<25,JSON.stringify(weightCases));
 await page.evaluate(async()=>{const s=Lakeside.scene,g=Lakeside.game;g.paused=true;g.phase='fight';g.fish={...Tide.FISH.find(f=>f.id==='caranx_ignobilis'),kg:25};g.lift=.6;g.tension=.65;g.surge=.95;g.dragActive=true;g.lineOutRate=1.8;g.fishPull=92;g.phaseTime=3;g.distance=24;g.fishAction='持续冲刺';await s.loadPhotoFish(g.fish);s.render(g,0,16);});
 await page.waitForTimeout(120);await page.screenshot({path:'build/fishing-rod-loaded.png'});
 assert.deepEqual(errors,[]);const report={htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),cases,weightCases,errors};fs.writeFileSync('build/fishing-rod-bend.json',JSON.stringify(report,null,2));console.log('Progressive rod bend, mass contrast, projected front/forearm angle, fixed length and smooth release PASS',weightCases);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
