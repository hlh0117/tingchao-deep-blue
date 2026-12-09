/* Offline page acceptance for scene switching, lure setup and real PCM mixing. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve('build/lakeside-pc/Lakeside.html')).href);
 const inputModes=await page.locator('#setup [data-mode]').evaluateAll(nodes=>nodes.map(node=>node.dataset.mode));
 assert.deepEqual(inputModes,['keyboard','motion']);
 await page.click('#start');
 for(const key of ['KeyQ','KeyM','Digit3'])await page.keyboard.press(key);
 const idle=await page.evaluate(()=>({phase:Lakeside.game.phase,lift:Lakeside.game.lift,reelRate:Lakeside.game.reelRate}));
 assert.equal(idle.phase,'ready');assert.ok(idle.lift<.1);assert.equal(idle.reelRate,0);
 const audio=await page.evaluate(async()=>{const a=Lakeside.mixer;await a.ready;return{errors:a.loadErrors,buffers:Object.entries(a.buffers).map(([id,b])=>({id,seconds:b.duration,channels:b.numberOfChannels}))};});
 assert.deepEqual(audio.errors,[]);assert.equal(audio.buffers.length,6);assert.ok(audio.buffers.every(b=>b.seconds>.5&&b.channels>=1));
 assert.equal(await page.evaluate(()=>Lakeside.mixer.context.state),'running');
 await page.evaluate(async()=>{await Lakeside.scene.scenery.ready;await Lakeside.scene.hands.ready;});
 const marineLocations=['shore','harbor','offshore'];
 await page.click('#scenes');
 const locationIds=await page.locator('[data-scene]').evaluateAll(nodes=>nodes.map(node=>node.dataset.scene));
 assert.deepEqual(locationIds,marineLocations);
 await page.click('#close-locations');
 await page.click('#catalog');
 const fishIds=await page.locator('#catalog-grid [data-fish]').evaluateAll(nodes=>nodes.map(node=>node.dataset.fish));
 const assetIds=await page.evaluate(()=>Object.keys(LAKESIDE_ASSETS.fish).sort());
 assert.deepEqual([...fishIds].sort(),assetIds);
 assert.equal(fishIds.length,32);
 assert.ok(!fishIds.includes('clarias_gariepinus'));
 await page.click('#close-catalog');
 await page.click('#settings');
 const methods=await page.locator('#fishing-method option').evaluateAll(nodes=>nodes.map(node=>node.value));
 assert.deepEqual(methods,['float','lure']);
 await page.click('#start');
 const scenes=[];
 for(const id of marineLocations){
  await page.click('#scenes');await page.click('[data-scene="'+id+'"]');await page.waitForFunction(id=>Lakeside.scene.scenery.current===id,id);await page.waitForTimeout(150);
  const info=await page.evaluate(()=>{const s=Lakeside.scene;return{id:s.scenery.current,visible:Object.entries(s.scenery.groups).filter(([,g])=>g.visible).map(([id])=>id),wave:s.waterUniforms.waveScale.value,phase:Lakeside.game.phase};});
  assert.deepEqual(info.visible,[id]);assert.equal(info.phase,'ready');scenes.push(info);await page.screenshot({path:path.resolve('build/fishing-scene-'+id+'.png')});
 }
 await page.click('#settings');await page.selectOption('#fishing-method','lure');
 const lures=[];
 for(const id of ['metal_jig','sinking_minnow','sinking_pencil','surface_pencil','popper']){
  await page.selectOption('#lure-choice',id);const guide=await page.textContent('#lure-guide');assert.ok(guide.length>15);await page.click('#start');
  await page.evaluate(()=>{Lakeside.game.random=()=>.99;});await page.click('#cast');await page.waitForFunction(()=>Lakeside.game.phase==='retrieving');
  assert.equal(await page.evaluate(()=>Lakeside.scene.float.visible),false);assert.ok(await page.evaluate(()=>Lakeside.scene.lureView.root.visible));
  await page.keyboard.down('r');await page.keyboard.down('Space');await page.waitForTimeout(150);await page.keyboard.up('Space');await page.waitForTimeout(300);await page.keyboard.up('r');
  const state=await page.evaluate(()=>({id:Lakeside.game.lureId,distance:Lakeside.game.distance,castDistance:Lakeside.game.castDistance,jerks:Lakeside.game.jerkSerial,visible:Object.entries(Lakeside.scene.lureView.models).filter(([,m])=>m.visible).map(([id])=>id)}));
  assert.ok(state.distance<state.castDistance&&state.castDistance>=35);assert.deepEqual(state.visible,[id]);lures.push({...state,guide});
  if(id==='metal_jig')await page.screenshot({path:path.resolve('build/fishing-lure-retrieve.png')});
  await page.click('#settings');await page.selectOption('#fishing-method','float');await page.click('#start');await page.click('#settings');await page.selectOption('#fishing-method','lure');
 }
 await page.selectOption('#fishing-method','float');await page.click('#start');
 // Render the actual mixer in an offline context; verify finite non-silent PCM,
 // repeatable mute/stop targets, and export an audition file. Not a listening verdict.
 const pcm=await page.evaluate(async()=>{
  const Native=window.AudioContext;window.AudioContext=function(){return new OfflineAudioContext(2,44100*18,44100);};
  const a=new FishingAudio();a.init();window.AudioContext=Native;await a.ready;
  const g=new Tide.FishingGame(()=>.5);g.fish={...Tide.FISH.find(f=>f.id==='megalops_atlanticus')};g.phase='fight';g.distance=8;
  const cues=[[2,()=>{g.reelRate=1.2;a.update(g,.02);}],[4,()=>{g.dragActive=true;g.lineOutRate=2.2;a.update(g,.02);}],[6,()=>{g.jumpSerial=1;g.jump=.8;a.update(g,.02);}],[7.3,()=>{g.jump=0;a.update(g,.02);}],[9,()=>{g.surge=.9;g.distance=3;a.update(g,.02);}],[14.5,()=>{g.dragActive=false;g.reelRate=0;g.surge=0;a.update(g,.02);}],[16,()=>{g.paused=true;a.update(g,.02);}]];
  const pending=cues.map(([t,fn])=>a.context.suspend(t).then(()=>{fn();a.context.resume();}));
  const b=await a.context.startRendering();await Promise.all(pending);
  let peak=0,sum=0;const data=b.getChannelData(0);for(const x of data){if(!Number.isFinite(x))throw Error('Nonfinite PCM');peak=Math.max(peak,Math.abs(x));sum+=x*x;}
  const wav=new ArrayBuffer(44+b.length*4),v=new DataView(wav);const word=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};word(0,'RIFF');v.setUint32(4,wav.byteLength-8,true);word(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,44100,true);v.setUint32(28,176400,true);v.setUint16(32,4,true);v.setUint16(34,16,true);word(36,'data');v.setUint32(40,b.length*4,true);
  for(let i=0;i<b.length;i++)for(let ch=0;ch<2;ch++)v.setInt16(44+i*4+ch*2,Math.max(-1,Math.min(1,b.getChannelData(ch)[i]))*32767,true);
  let text='';for(let i=0;i<wav.byteLength;i+=16384)text+=String.fromCharCode(...new Uint8Array(wav,i,Math.min(16384,wav.byteLength-i)));
  const drag=a.dragSource.buffer.getChannelData(0),chunk=Math.round(a.context.sampleRate*.1),dragWindows=[];
  for(let i=0;i+chunk<=drag.length;i+=chunk){let sum=0;for(let j=i;j<i+chunk;j++)sum+=drag[j]*drag[j];dragWindows.push(Math.sqrt(sum/chunk));}
  return{peak,rms:Math.sqrt(sum/data.length),reelStopped:a.reelGain.gain.value<.0001,dragStopped:a.dragGain.gain.value<.0001,pausedWater:a.waterBed.gain.value,dragLoop:a.dragSource.loop,dragWindows,events:a.events,wav:btoa(text)};
 });
 assert.ok(pcm.peak>.01&&pcm.peak<1);assert.ok(pcm.rms>.002);assert.ok(pcm.reelStopped&&pcm.dragStopped);assert.ok(pcm.pausedWater>.1);assert.ok(pcm.dragLoop&&pcm.dragWindows.every(rms=>rms>.01));fs.writeFileSync('build/fishing-audio-audition.wav',Buffer.from(pcm.wav,'base64'));delete pcm.wav;
 assert.deepEqual(errors,[]);const report={htmlSha256:crypto.createHash('sha256').update(fs.readFileSync('build/lakeside-pc/Lakeside.html')).digest('hex'),locationIds,fishIds,methods,inputModes,scenes,lures,audio,pcm,errors};fs.writeFileSync('build/fishing-locations-lures-audio.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
