const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
 const browser=await chromium.launch({channel:'msedge'});
 try {
  const html=path.resolve('build/lakeside-pc/Lakeside.html');
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.goto(pathToFileURL(html).href);
  await page.click('#start');
  const result=await page.evaluate(async()=>{
   const {scene:s,game:g}=Lakeside,T=THREE;
   await Promise.all([s.scenery.ready,s.hands.ready]);
   s.scenery.selectNow('offshore');await s.environmentReady;
   Object.assign(g,{paused:true,phase:'ready',lift:0});
   const hull=s.scenery.groups.offshore;
   const bounds=s.waterUniforms.hullBounds.value;
   const map=s.waterUniforms.hullMap.value.image;
   const inside=(x,z)=>{
    const u=Math.floor((x-bounds.x)/bounds.z*map.width),v=Math.floor((z-bounds.y)/bounds.w*map.height);
    return map.data[4*(v*map.width+u)]<127;
   };
   let previous,angularStep=0,maxRoll=0,rollMin=Infinity,rollMax=-Infinity,peak;
   const samples=[[-.36,3.72],[.36,3.72],[0,3.58]];
   for(let i=0;i<=60*32;i++){
    const time=i/60;
    s.scenery.update(time);
    if(previous)angularStep=Math.max(angularStep,previous.angleTo(hull.quaternion));
    previous=hull.quaternion.clone();
    maxRoll=Math.max(maxRoll,Math.abs(hull.rotation.z));
    rollMin=Math.min(rollMin,hull.rotation.z);rollMax=Math.max(rollMax,hull.rotation.z);
    for(const [x,z] of samples){
     const waterline=hull.localToWorld(new T.Vector3(x,.855,z));
     const overlap=oceanHeight(waterline.x,waterline.z,time)-waterline.y;
     if(!peak||overlap>peak.overlap)peak={time,x,z,overlap};
    }
   }
   s.time=peak.time;s.render(g,0,16);
   const cameraLocal=hull.worldToLocal(s.camera.position.clone());
   const deckPoint=hull.localToWorld(new T.Vector3(peak.x,.855,peak.z));
   const screen=s.hands.project(deckPoint);
   const framebuffer=document.createElement('canvas');framebuffer.width=s.canvas.width;framebuffer.height=s.canvas.height;
   const ctx=framebuffer.getContext('2d',{willReadFrequently:true});
   const grab=()=>{
    ctx.drawImage(s.canvas,0,0);
    const ratio=framebuffer.width/innerWidth;
    const data=ctx.getImageData(Math.round(screen.x*ratio)-2,Math.round(screen.y*ratio)-2,5,5).data;
    const rgb=[0,0,0];
    for(let i=0;i<data.length;i+=4)for(let c=0;c<3;c++)rgb[c]+=data[i+c]/25;
    return rgb;
   };
   // Stress the rendering with a crest high enough to cross the deck even
   // if ordinary sampled swell stayed below it. Keep the boat pose fixed.
   const tide=s.waterUniforms.tideLevel.value;
   const raisedCrest=Math.max(.12,.25-peak.overlap);
   s.waterUniforms.tideLevel.value=tide+raisedCrest;
   s.renderer.render(s.scene,s.camera);
   const deckWithMask=grab();
   s.waterUniforms.boatFoam.value=0;s.renderer.render(s.scene,s.camera);
   const deckWithoutMask=grab();
   s.waterUniforms.boatFoam.value=1;s.waterUniforms.tideLevel.value=tide;s.render(g,0,16);
   return {angularStep,maxRoll,rollMin,rollMax,peak,screen,
    cameraLocal:cameraLocal.toArray(),insideBow:inside(0,3.47),insideDeck:inside(0,6),
    outsideHull:!inside(2,6),aheadOfBow:!inside(0,2.7),raisedCrest,deckWithMask,deckWithoutMask};
  });
  assert.ok(result.angularStep<.008&&result.maxRoll<.101&&result.rollMin<-.02&&result.rollMax>.02,JSON.stringify(result));
  assert.ok(result.cameraLocal.every((v,i)=>Math.abs(v-[0,2.5,7.5][i])<1e-6),JSON.stringify(result));
  assert.ok(result.insideBow&&result.insideDeck&&result.outsideHull&&result.aheadOfBow,JSON.stringify(result));
  assert.ok(result.screen.x>0&&result.screen.x<1440&&result.screen.y>0&&result.screen.y<900,JSON.stringify(result));
  assert.ok(result.peak.overlap+result.raisedCrest>.2,JSON.stringify(result));
  assert.ok(result.deckWithMask.some((channel,i)=>Math.abs(channel-result.deckWithoutMask[i])>16),JSON.stringify(result));
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'build/fishing-crest-hull62.png'});
  fs.writeFileSync('build/fishing-boat62.json',JSON.stringify({htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),...result},null,2));
  console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
