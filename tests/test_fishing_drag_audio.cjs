/* Compare actual rendered PCM: foreground drag must dominate normal waves. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({channel:'msedge'});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const html=path.resolve('build/lakeside-pc/Lakeside.html');await page.goto(pathToFileURL(html).href);await page.click('#start');await page.evaluate(()=>Lakeside.mixer.ready);
 const results=await page.evaluate(async()=>{
  const Native=window.AudioContext;
  async function render(dragging,volume){
   window.AudioContext=function(){return new OfflineAudioContext(2,48000*13,48000);};
   const a=new FishingAudio();a.init();window.AudioContext=Native;await a.ready;a.setVolume(volume);
   const g=new Tide.FishingGame(()=>.5);g.dragActive=dragging;g.lineOutRate=1.8;a.update(g,.02);
   const done=a.context.suspend(10).then(()=>{g.dragActive=false;a.update(g,.02);a.context.resume();});
   const audio=await a.context.startRendering();await done;const data=audio.getChannelData(0);let sum=0,peak=0,n=0;
   const windows=[];for(let t=1;t<10;t+=.25){let ss=0;for(let i=Math.round(t*audio.sampleRate);i<Math.round((t+.25)*audio.sampleRate);i++){const x=data[i];if(!Number.isFinite(x))throw Error('Invalid PCM');ss+=x*x;peak=Math.max(peak,Math.abs(x));sum+=x*x;n++;}windows.push(Math.sqrt(ss/(audio.sampleRate*.25)));}
   return{dragging,volume,rms:Math.sqrt(sum/n),peak,windows,stopped:a.dragGain.gain.value<.001};
  }
  return{background:await render(false,.42),drag:await render(true,.42),maxVolume:await render(true,.85)};
 });
 const ratio=results.drag.rms/results.background.rms;assert.ok(ratio>=7&&results.drag.rms>=.08,JSON.stringify({ratio,results}));
 for(const r of Object.values(results)){assert.ok(r.peak<1&&r.stopped,JSON.stringify(r));}
 assert.ok(results.drag.windows.every(r=>r>results.background.rms*1.5));assert.deepEqual(errors,[]);
 const report={htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),ratio,decibels:20*Math.log10(ratio),...results,errors};fs.writeFileSync('build/fishing-drag-audio.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
