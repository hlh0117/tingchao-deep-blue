/* Browser asset, steady-frame and audio graph checks; no physical controllers. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/i.test(m.text()))errors.push(m.text());});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../build/lakeside-pc/Lakeside.html')).href);
  await page.click('#start');
  // A small target makes this an input/render regression, not a balance lottery.
  await page.evaluate(()=>{Lakeside.game.nextFishId='sparus_aurata';Lakeside.game.random=()=>0;});
  const assets=await page.evaluate(async()=>{
   await Lakeside.scene.hands.ready;await Lakeside.scene.environmentReady;
   const coast=await Lakeside.scene.coastReady;if(coast.shorePixels<100)throw Error('Missing scanned shore/bathymetry');
   const result=[];
   for(const id of Object.keys(LAKESIDE_ASSETS.fish)){
    const model=await Lakeside.scene.library.load(id);
    let vertices=0;model.traverse(m=>{if(m.isMesh){vertices+=m.geometry.attributes.position.count;if(!m.material.map)throw Error('Missing texture '+id);}});
    result.push({id,vertices});
   }
   return result;
  });
  assert.equal(assets.length,32);assert.ok(assets.every(m=>m.vertices>100));
  await page.waitForTimeout(6500);
  const performanceReport=await page.evaluate(()=>({...Lakeside.scene.stats,audio:Lakeside.mixer.context?.state,secureContext:isSecureContext}));
  assert.equal(performanceReport.audio,'running');
  await page.screenshot({path:path.resolve(__dirname,'../build/fishing-marine-final.png')});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>Lakeside.game.phase==='bite',{timeout:25000});
  await page.keyboard.down('Space');await page.keyboard.down('r');
  await page.waitForFunction(()=>Lakeside.game.phase==='fight');
  await page.waitForFunction(()=>['caught','lost'].includes(Lakeside.game.phase),{timeout:90000});
  const outcome=await page.evaluate(()=>({phase:Lakeside.game.phase,reason:Lakeside.game.reason,events:Lakeside.mixer.events.map(e=>e.name)}));
  assert.equal(outcome.phase,'caught',JSON.stringify(outcome));
  assert.ok(outcome.events.length>0);
  await page.keyboard.up('Space');await page.keyboard.up('r');
  await page.waitForTimeout(200);
  await page.screenshot({path:path.resolve(__dirname,'../build/fishing-marine-catch.png')});
  assert.deepEqual(errors,[]);
  const html=path.resolve(__dirname,'../build/lakeside-pc/Lakeside.html');
  const report={htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),viewport:'1440x900',environment:'Headless Microsoft Edge; simulated keyboard, no hardware/radio acceptance',assets,performance:performanceReport,outcome,errors};
  fs.writeFileSync(path.resolve(__dirname,'../build/fishing-marine-browser.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
