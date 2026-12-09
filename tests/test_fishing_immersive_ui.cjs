/* Quiet default HUD, readable optional instruments and real drag audition. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));const html=path.resolve('build/lakeside-pc/Lakeside.html');await p.goto(pathToFileURL(html).href);await p.click('#start');assert.match(await p.title(),/听潮.*深蓝之约/);
 const layouts=[];for(const [width,height]of [[1440,900],[1920,1080],[900,650]]){await p.setViewportSize({width,height});assert.equal(await p.locator('.right').isVisible(),false);assert.equal(await p.locator('.left').isVisible(),false);assert.equal(await p.locator('.instruction').isVisible(),false);assert.equal(await p.locator('#performance').isVisible(),false);assert.equal(await p.locator('#settings').isVisible(),true);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.click('#hud-toggle');assert.ok(await p.locator('.right').isVisible());assert.equal(await p.getAttribute('#hud-toggle','aria-pressed'),'true');await p.click('#hud-toggle');assert.equal(await p.locator('.right').isVisible(),false);layouts.push({width,height,quiet:true,instruments:true});}
 await p.setViewportSize({width:1440,height:900});await p.evaluate(()=>{Lakeside.game.paused=true;});
 const takes=[];for(const phase of ['waiting','nibbling','bite']){await p.evaluate(phase=>{Lakeside.game.phase=phase;},phase);await p.waitForFunction(phase=>document.body.dataset.phase===phase,phase);takes.push(await p.textContent('#status-badge'));}assert.equal(new Set(takes).size,1,'The quieter HUD must not reveal which take is a valid strike');
 await p.evaluate(()=>{Object.assign(Lakeside.game,{phase:'fight',lift:.6,tension:.65,dragActive:true,lineOutRate:1.8,surge:.95,phaseTime:3,distance:24});});await p.waitForFunction(()=>document.body.dataset.phase==='fight');assert.ok(await p.locator('#fight-hud').isVisible());assert.equal(await p.locator('.right').isVisible(),false);await p.screenshot({path:'build/fishing-immersive47.png'});
 await p.evaluate(()=>{Lakeside.game.tension=.98;});await p.waitForFunction(()=>document.body.classList.contains('line-danger'));assert.match(await p.textContent('#status-badge'),/绷紧/);await p.evaluate(()=>{Lakeside.game.tension=.65;});
 await p.click('#settings');const before=await p.evaluate(()=>({phase:Lakeside.game.phase,line:Lakeside.game.lineOut}));await p.click('#drag-test');await p.waitForFunction(()=>Lakeside.mixer.dragGain.gain.value>1);await p.waitForTimeout(4600);assert.ok(await p.evaluate(()=>Lakeside.mixer.dragGain.gain.value<.01));assert.deepEqual(await p.evaluate(()=>({phase:Lakeside.game.phase,line:Lakeside.game.lineOut})),before);assert.deepEqual(errors,[]);
 await p.click('#drag-test');await p.waitForFunction(()=>Lakeside.mixer.dragGain.gain.value>1);await p.click('#close-setup');await p.waitForFunction(()=>Lakeside.mixer.dragPreviewUntil===0);await p.waitForFunction(()=>Lakeside.mixer.dragGain.gain.value<.01);
 const board=p.locator('.catch-board details'),summary=board.locator('summary');
 assert.equal(await p.textContent('#latest-catch'),'暂无鱼获');
 await p.click('#resume');
 await p.evaluate(()=>{Lakeside.game.phase='ready';});
 const catches=[['caranx_ignobilis',8.4],['dicentrarchus_labrax',2.1],['caranx_ignobilis',26.8]];
 for(const [id,kg] of catches){
  await p.evaluate(()=>{Lakeside.game.paused=false;Lakeside.game.cast();Lakeside.game.paused=true;});
  await p.waitForFunction(()=>document.body.dataset.phase==='casting');
  await p.evaluate(([id,kg])=>{
   const g=Lakeside.game;
   Object.assign(g,{fish:{...Tide.FISH.find(f=>f.id===id),kg},phase:'fight',phaseTime:7,distance:.4,stamina:.1,paused:false});
   g.step(.016,{lift:.5,reelRate:1});g.paused=true;
  },[id,kg]);
  await p.waitForFunction(()=>document.body.dataset.phase==='caught');
 }
 assert.equal(await p.textContent('#catch-count'),'3 尾');
 assert.ok(await p.locator('#latest-catch').isVisible());
 assert.match(await p.textContent('#latest-catch'),/26\.8 kg/);
 const catchSummary=[];
 for(const [width,height] of [[1920,1080],[900,650],[1440,900]]){
  await p.setViewportSize({width,height});
  const card=await p.locator('#result').boundingBox();
  assert.ok(card&&Math.abs(card.x+card.width/2-width/2)<1&&card.y>=75&&card.height<65,JSON.stringify(card));
  assert.match(await p.textContent('#result strong'),/26\.8 kg/);
  catchSummary.push({width,height,card});
 }
 await summary.focus();await p.keyboard.press('Enter');assert.ok(await board.evaluate(el=>el.open));
 const catchRows=await p.locator('#fish-log li').evaluateAll(rows=>rows.map(row=>[row.firstElementChild.textContent,row.lastElementChild.textContent]));
 const expected=await p.evaluate(catches=>catches.reverse().map(([id,kg])=>[Tide.FISH.find(f=>f.id===id).name,`${kg.toFixed(1)} kg`]),catches);
 assert.deepEqual(catchRows,expected);
 await p.screenshot({path:'build/fishing-catch-board62.png'});
 await p.keyboard.press('Space');assert.equal(await board.evaluate(el=>el.open),false);
 assert.deepEqual(errors,[]);
 fs.writeFileSync('build/fishing-immersive-ui.json',JSON.stringify({htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),layouts,consistentTakePrompt:true,dragAudition:true,catchRows,catchSummary,errors},null,2));console.log('Immersive HUD, centered catch weight, catch board, bite prompts and drag audition: PASS');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
