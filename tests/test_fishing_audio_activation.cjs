/* Trusted activation, interrupted AudioContext and pause/mute regression. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({channel:'msedge'});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const html=path.resolve('build/lakeside-pc/Lakeside.html');await page.goto(pathToFileURL(html).href);
 // Remove only the initial modal without giving the page a user activation,
 // so the sound button exercises its first-start path.
 await page.evaluate(()=>document.querySelector('#setup').close());
 await page.click('#sound');await page.waitForFunction(()=>Lakeside.mixer.context?.state==='running');
 await page.evaluate(()=>Lakeside.mixer.ready);assert.equal(await page.evaluate(()=>Lakeside.mixer.enabled),true,'First sound click starts playback');
 await page.evaluate(()=>Lakeside.mixer.context.suspend());await page.click('#sound');
 await page.waitForFunction(()=>Lakeside.mixer.context.state==='running'&&Lakeside.mixer.enabled);
 await page.evaluate(()=>Lakeside.mixer.context.suspend());await page.keyboard.press('a');
 await page.waitForFunction(()=>Lakeside.mixer.context.state==='running');
 await page.evaluate(()=>{Lakeside.game.paused=true;Lakeside.game.reelRate=0;Lakeside.game.dragActive=false;});await page.waitForTimeout(600);
 const paused=await page.evaluate(()=>({water:Lakeside.mixer.waterBed.gain.value,drag:Lakeside.mixer.dragGain.gain.value,reel:Lakeside.mixer.reelGain.gain.value}));
 assert.ok(paused.water>.1&&paused.drag<.001&&paused.reel<.001,JSON.stringify(paused));
 await page.click('#sound');assert.equal(await page.evaluate(()=>Lakeside.mixer.enabled),false);
 await page.waitForFunction(()=>Lakeside.mixer.master.gain.value<.005,null,{timeout:5000});
 await page.click('#sound');await page.waitForFunction(()=>Lakeside.mixer.enabled&&Lakeside.mixer.master.gain.value>.1,null,{timeout:5000});
 assert.deepEqual(errors,[]);fs.writeFileSync('build/fishing-audio-activation.json',JSON.stringify({htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),firstClick:true,resumeClick:true,resumeKey:true,paused,mute:true,unmute:true,errors},null,2));
 console.log('First-click audio, suspended-context recovery, audible paused water and mute/unmute: PASS');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
