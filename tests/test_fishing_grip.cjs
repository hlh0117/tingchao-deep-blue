/* Verify real mount contact and front/rear hand depth over all high-lift poses. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const html=path.resolve('build/lakeside-pc/Lakeside.html');await p.goto(pathToFileURL(html).href);await p.click('#start');await p.evaluate(()=>Lakeside.scene.hands.ready);const cases=[];
for(const [width,height]of [[1440,900],[1920,1080],[2560,1440],[3840,2160],[900,650]]){await p.setViewportSize({width,height});await p.waitForFunction(()=>Math.abs(Lakeside.scene.camera.aspect-innerWidth/innerHeight)<1e-6);
 for(const lift of [.65,.75,.85,.95,1])for(const phase of ['ready','fight']){
 const r=await p.evaluate(({lift,phase})=>{const s=Lakeside.scene,g=Lakeside.game;Object.assign(g,{paused:true,phase,lift,phaseTime:3,tension:.65,surge:.95,dragActive:phase==='fight',lineOutRate:4,distance:24,fish:{...Tide.FISH.find(f=>f.id==='caranx_ignobilis'),kg:25}});s.render(g,0,16);s.handle.updateMatrixWorld(true);
 const foot=s.reelFoot,pos=s.handle.worldToLocal(foot.getWorldPosition(new THREE.Vector3()));
 const projected=s.hands.project(s.handle.localToWorld(new THREE.Vector3(0,-.11,0))),anchor=s.hands.anchors.right;
 // The hand canvas sits in front of the world, with no later tackle pass.
 const gl=s.renderer.getContext(),clearAlpha=s.renderer.getClearAlpha();
 return{lift,phase,width:innerWidth,height:innerHeight,mountGap:Math.max(0,Math.hypot(pos.x,pos.z)-.055),anchorError:Math.hypot(projected.x-anchor.x,projected.y-anchor.y),alphaEnabled:gl.getContextAttributes().alpha,layerRestored:s.camera.layers.mask===1,clearAlpha,gripDegrees:s.rodMetrics.gripDegrees,forearmCropped:Object.values(s.hands.cropEdges).flat().every(p=>p.x<0||p.x>innerWidth||p.y<0||p.y>innerHeight)};},{lift,phase});
 assert.ok(r.mountGap<.005&&r.anchorError<.1&&r.alphaEnabled&&r.layerRestored&&r.forearmCropped,JSON.stringify(r));assert.ok(Math.abs(r.gripDegrees-(25+55*lift))<1e-6);cases.push(r);
 }}
await p.setViewportSize({width:1440,height:900});await p.waitForFunction(()=>Math.abs(Lakeside.scene.camera.aspect-1.6)<1e-6);
const depth=await p.evaluate(()=>{
 const s=Lakeside.scene,g=Lakeside.game;g.lift=.85;s.render(g,0,16);
 const geo=document.createElement('canvas'),w=geo.width=s.hands.canvas.width,h=geo.height=s.hands.canvas.height;
 const ctx=geo.getContext('2d');ctx.drawImage(s.canvas,0,0,w,h);
 const world=ctx.getImageData(0,0,w,h).data;
 ctx.drawImage(s.hands.canvas,0,0);const final=ctx.getImageData(0,0,w,h).data;
 const hand=s.hands.ctx.getImageData(0,0,w,h).data;
 let skin=0,sky=0,error=0;
 for(let i=0;i<hand.length;i+=16){
  const alpha=hand[i+3]/255;
  if(alpha>.96)skin++;else if(alpha===0)sky++;else continue;
  for(let k=0;k<3;k++){
   const expected=world[i+k]*(1-alpha)+hand[i+k]*alpha;
   error=Math.max(error,Math.abs(final[i+k]-expected));
  }
 }
 return {skinSamples:skin,uncoveredSamples:sky,maxChannelError:error};
});
assert.ok(depth.skinSamples>500&&depth.uncoveredSamples>1000&&depth.maxChannelError<=6,JSON.stringify(depth));
const palm=await p.evaluate(()=>{
 const s=Lakeside.scene,g=Lakeside.game,h=s.hands,ratio=h.canvas.width/innerWidth;
 return [0,.5,1].map(lift=>{
  g.lift=lift;s.render(g,0,16);
  const {front,butt}=h.gripContact;
  const start=h.project(s.rodCurve.getPoint(0));
  const rodAhead=h.project(s.rodCurve.getPoint(.1));
  const dx=rodAhead.x-start.x,dy=rodAhead.y-start.y;
  const cross=(x,y)=>Math.abs(dx*(y-start.y)-dy*(x-start.x))/Math.hypot(dx,dy);
  let covered=0;
  for(let i=1;i<20;i++){
   const t=i/20,x=front.x+(butt.x-front.x)*t,y=front.y+(butt.y-front.y)*t;
   if(h.ctx.getImageData(Math.floor(x*ratio),Math.floor(y*ratio),1,1).data[3]>230)covered++;
  }
  return {lift,covered,frontAxisError:cross(front.x,front.y),buttAxisError:cross(butt.x,butt.y),seamGap:Math.hypot(start.x-front.x,start.y-front.y)};
 });
});
for(const r of palm)assert.ok(r.covered>=18&&r.frontAxisError<1&&r.buttAxisError<1&&r.seamGap<6,JSON.stringify(r));
await p.evaluate(()=>{Lakeside.game.lift=1;Lakeside.scene.render(Lakeside.game,0,16)});await p.screenshot({path:'build/fishing-high-grip.png'});assert.deepEqual(errors,[]);fs.writeFileSync('build/fishing-grip.json',JSON.stringify({htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),cases,depth,palm,errors},null,2));console.log('Mount contact, high-lift grip and pixel depth composition PASS:',cases.length,depth,palm);
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
