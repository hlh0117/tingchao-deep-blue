/* Equal-distance projected fish size, including the former fixed-size catch view. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
(async()=>{const browser=await chromium.launch({channel:'msedge'});try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const html=path.resolve('build/lakeside-pc/Lakeside.html');await page.goto(pathToFileURL(html).href);await page.click('#start');
 const cases=await page.evaluate(async()=>{const s=Lakeside.scene,g=Lakeside.game;g.paused=true;g.fish={...Tide.FISH.find(f=>f.id==='caranx_ignobilis')};s.loadPhotoFish(g.fish);await s.modelReady;const out=[];
  for(const state of ['underwater','jump','caught'])for(const kg of [1,5,25]){Object.assign(g,{fish:{...g.fish,kg},phase:state==='caught'?'caught':'fight',distance:6,phaseTime:6,lift:.65,tension:.5,surge:.5,jump:state==='jump'?.85:0,jumpTime:state==='jump'?.7:-1});s.render(g,0,16);s.fishRoot.updateMatrixWorld(true);
   const box=new THREE.Box3().setFromObject(s.fishRoot),points=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(s.hands.project(new THREE.Vector3(x,y,z)));const width=Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x)),height=Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y));out.push({state,kg,scale:s.fishRoot.scale.x,width,height,area:width*height});
  }return out;});
 for(const state of ['underwater','jump','caught']){const rows=cases.filter(r=>r.state===state);assert.ok(rows[2].scale/rows[0].scale>2.9);assert.ok(rows[1].area>rows[0].area*2&&rows[2].area>rows[1].area*2,JSON.stringify(rows));}
 await page.screenshot({path:'build/fishing-large-catch.png'});assert.deepEqual(errors,[]);const report={htmlSha256:crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex'),cases,errors};fs.writeFileSync('build/fishing-fish-size.json',JSON.stringify(report,null,2));console.log('Mass-dependent fish size: underwater, jumping and catch display PASS');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
