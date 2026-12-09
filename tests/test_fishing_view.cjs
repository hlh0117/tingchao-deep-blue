/* Verify the whole reel stays visible and the grip follows its physical knob. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs'),crypto=require('node:crypto');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../build/lakeside-pc/Lakeside.html')).href);
  await page.click('#start');await page.evaluate(()=>Lakeside.scene.hands.ready);
  const results=[];
  for(const [width,height] of [[1440,900],[1920,1080],[1280,720]]){
   await page.setViewportSize({width,height});
   await page.waitForFunction(()=>Lakeside.scene.hands.canvas.width===Math.round(innerWidth*Math.min(devicePixelRatio||1,1.5))&&Lakeside.scene.hands.canvas.height===Math.round(innerHeight*Math.min(devicePixelRatio||1,1.5)));
   for(const lift of [0,.5,.76,1])for(const turns of [0,.25,.5,.75]){
    const result=await page.evaluate(({lift,turns})=>{
     const s=Lakeside.scene,g=Lakeside.game;g.paused=true;g.lift=lift;g.turns=turns;s.render(g,0,16);
     const project=o=>s.hands.project(o.getWorldPosition(new THREE.Vector3()));
     function coverage(object){
      const box=new THREE.Box3().setFromObject(object),points=[];
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(s.hands.project(new THREE.Vector3(x,y,z)));
      const b={x0:Math.min(...points.map(p=>p.x)),x1:Math.max(...points.map(p=>p.x)),y0:Math.min(...points.map(p=>p.y)),y1:Math.max(...points.map(p=>p.y))};
      const dpr=s.hands.canvas.width/innerWidth;let clear=0,total=0;const ray=new THREE.Raycaster();
      for(let i=0;i<7;i++)for(let j=0;j<7;j++){
       const x=(b.x0+(b.x1-b.x0)*(.2+i*.1))*dpr,y=(b.y0+(b.y1-b.y0)*(.2+j*.1))*dpr;
       ray.setFromCamera(new THREE.Vector2(x/dpr/innerWidth*2-1,1-y/dpr/innerHeight*2),s.camera);
       if(!ray.intersectObject(object,true).length)continue;
       total++;if(s.hands.ctx.getImageData(Math.round(x),Math.round(y),1,1).data[3]<64)clear++;
      }
      if(!total)throw Error('No reel surface sampled');return{...b,clear:clear/total};
     }
     const knob=project(s.crankKnob),dpr=s.hands.canvas.width/innerWidth;
     const ray=new THREE.Raycaster();
     const contact=[-1,1].map(sign=>{
      let foam=0,skin;
      for(let offset=0;offset<32;offset++){
       const y=knob.y+offset*sign;
       ray.setFromCamera(new THREE.Vector2(knob.x/innerWidth*2-1,1-y/innerHeight*2),s.camera);
       if(ray.intersectObject(s.crankKnob).length)foam=offset;
       if(skin===undefined&&s.hands.ctx.getImageData(Math.round(knob.x*dpr),Math.round(y*dpr),1,1).data[3]>180)skin=offset;
      }
      return skin===undefined?32:skin-foam;
     });
     const rod=Array.from({length:17},(_,i)=>s.hands.project(s.rodCurve.getPoint(i/16)));
     return{fov:s.camera.fov,rod,spool:coverage(s.spoolRoot),body:coverage(s.reelBody),knob,contact,hand:s.hands.anchors.left,cropEdges:s.hands.cropEdges};
    },{lift,turns});
    assert.equal(result.fov,96);
    assert.ok(result.rod.every(p=>p.x>=0&&p.y>=0&&p.x<=width&&p.y<=height),JSON.stringify({width,height,lift,rod:result.rod}));
    for(const name of ['spool','body']){const b=result[name];assert.ok(b.x0>0&&b.x1<width&&b.y0>0&&b.y1<height,JSON.stringify({width,height,lift,turns,name,b}));}
    assert.ok(result.spool.clear>=.35,JSON.stringify({width,height,lift,turns,spool:result.spool}));
    assert.ok(result.body.clear>=.65,JSON.stringify({width,height,lift,turns,body:result.body}));
    assert.ok(Math.hypot(result.knob.x-result.hand.x,result.knob.y-result.hand.y)<.1);
    for(const [side,points]of Object.entries(result.cropEdges))assert.ok(points.every(p=>p.x<0||p.x>width||p.y<0||p.y>height),'Forearm crop must be outside the camera: '+JSON.stringify({width,height,lift,turns,side,points}));
    results.push({width,height,lift,turns,contact:result.contact,spoolClear:result.spool.clear,bodyClear:result.body.clear});
   }
  }
  assert.deepEqual(errors,[]);
  // Skin overlap scales with the hand sprite. Keep the gap tolerance in
  // screen pixels and apply the overlap budget at a 900 px reference height.
  const misses=results.filter(r=>r.contact.some(gap=>gap>2||gap< -Math.ceil(6*r.height/900)));
  assert.deepEqual(misses,[]);
  await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>{Lakeside.game.phase='ready';Lakeside.game.paused=false;});
  await page.keyboard.down('Space');await page.waitForTimeout(700);await page.screenshot({path:path.resolve(__dirname,'../build/female-reel-raised.png')});
  await page.keyboard.up('Space');await page.waitForTimeout(700);await page.screenshot({path:path.resolve(__dirname,'../build/female-reel-closeup.png')});
  const html=path.resolve(__dirname,'../build/lakeside-pc/Lakeside.html');
  fs.writeFileSync(path.resolve(__dirname,'../build/fishing-view.json'),JSON.stringify({htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),results},null,2));
  console.log('Wide camera, reel framing/hand occlusion and crank alignment: PASS ('+results.length+' poses)');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
