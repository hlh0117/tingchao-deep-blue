const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
 const browser = await chromium.launch({ channel: 'msedge' });
 try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const html=path.resolve('build/lakeside-pc/Lakeside.html');
  await page.goto(pathToFileURL(html).href);
  await page.click('#start');
  await page.evaluate(() => Promise.all([Lakeside.scene.scenery.ready, Lakeside.scene.hands.ready]));
  const scenes = [], poses = [], flights=[], waveContacts=[];
  for (const site of ['shore', 'harbor', 'offshore']) {
   const sceneInfo = await page.evaluate(async site => {
    const { scene } = Lakeside;
    scene.scenery.selectNow(site);
    const loaded = await scene.environmentReady;
    return { site, loaded, sky: scene.activeSky, wave: scene.waterUniforms.waveScale.value };
   }, site);
   assert.ok(sceneInfo.loaded && sceneInfo.sky === site, JSON.stringify(sceneInfo));
   scenes.push(sceneInfo);
   const splash=await page.evaluate(()=>{
    const {scene:s,game:g}=Lakeside;const location=s.scenery.current;
    g.paused=true;s.nextWaveSpray=0;
    const defaultRipple=s.waterUniforms.impact.value;
    let droplets=0;
    for(let i=0;i<180;i++){
     s.time=i*.15;s.scenery.update(s.time);
     for(const point of s.particleData)point.life=0;
     s.updateWaveSpray(.15);
     droplets+=s.particleData.filter(point=>point.life>0).length;
    }
    return {location,droplets,preservedCastRipple:s.waterUniforms.impact.value===defaultRipple};
   });
   assert.equal(splash.preservedCastRipple,true);
   assert.ok(site==='harbor'?splash.droplets===0:splash.droplets>0,JSON.stringify(splash));
   waveContacts.push(splash);
   for (const [width, height] of [[1440,900],[1920,1080],[900,650]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => Math.abs(Lakeside.scene.camera.aspect-innerWidth/innerHeight)<1e-6);
    poses.push(...await page.evaluate(() => {
     const { scene: s, game: g } = Lakeside, cases = [];
     const dimensions = { width: innerWidth, height: innerHeight, location: s.scenery.current };
     const alpha = (x,y) => s.hands.ctx.getImageData(Math.round(x*s.hands.mask.width/innerWidth),
                                                    Math.round(y*s.hands.mask.height/innerHeight),1,1).data[3];
     for (const lift of [0,.45,.75,1]) for (const distance of [14,24,36]) for (const drift of [-.4,.7]) {
      Object.assign(g,{paused:true,phase:'waiting',method:'float',lift,distance,floatDepth:0,
       floatTilt:drift*.35,floatSide:drift,handTurns:.22});
      s.time=3.6;s.tideTime=120;s.render(g,0,16);
      const top = s.hands.project(s.float.localToWorld(new THREE.Vector3(0,.055,0)));
      const tip = s.hands.project(s.rodTip.clone());
      const covered = [-4,0,4].some(x=>[-2,0,3].some(y=>alpha(top.x+x,top.y+y)>70));
      cases.push({...dimensions,lift,distance,drift,covered,top,tip});
     }
     return cases;
    }));
    flights.push(...await page.evaluate(()=>{
     const {scene:s,game:g}=Lakeside;
     return [.18,.38,.68,.96].map(progress=>{
      Object.assign(g,{paused:true,phase:'casting',phaseTime:1.2*progress,castPower:.95,floatDepth:0,floatSide:0,distance:28});
      s.render(g,0,16);
      const p=s.hands.project(s.float.position.clone());
      const ratio=s.hands.mask.width/innerWidth;
      return {location:s.scenery.current,progress,x:p.x,y:p.y,width:innerWidth,height:innerHeight,
       covered:s.hands.ctx.getImageData(Math.round(p.x*ratio),Math.round(p.y*ratio),1,1).data[3]>70};
     });
    }));
   }
   await page.setViewportSize({ width:1440,height:900 });
   await page.evaluate(() => {
    const { scene:s,game:g } = Lakeside;
    Object.assign(g,{paused:true,phase:'waiting',method:'float',distance:24,lift:.22,floatSide:0,handTurns:0});
    s.time=4;s.render(g,0,16);
   });
   await page.screenshot({path:`build/fishing-sea60-${site}.png`});
  }
  for (const pose of poses) {
   const visible=point=>point.x>6&&point.x<pose.width-6&&point.y>6&&point.y<pose.height-6;
   assert.ok(!pose.covered&&visible(pose.top)&&visible(pose.tip),JSON.stringify(pose));
  }
  for(const row of flights)assert.ok(!row.covered&&row.x>0&&row.x<row.width&&row.y>0&&row.y<row.height,JSON.stringify(row));
  assert.ok(scenes[2].wave>scenes[0].wave*2 && scenes[0].wave>scenes[1].wave);
  await page.evaluate(async()=>{
   const {scene:s,game:g}=Lakeside;s.scenery.selectNow('shore');await s.environmentReady;g.lift=1;s.render(g,0,16);
  });
  await page.screenshot({path:'build/fishing-high-lift-float60.png'});
  assert.deepEqual(errors,[]);
  const htmlSha256=crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex');
  fs.writeFileSync('build/fishing-framing-sea60.json',JSON.stringify({htmlSha256,scenes,poses,flights,waveContacts,errors},null,2));
  console.log(`${poses.length} waiting poses, ${flights.length} cast poses, three photographic skies: PASS`);
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
