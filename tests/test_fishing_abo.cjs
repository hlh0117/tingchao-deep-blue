/* Check visible pecks versus a fully submerged black float, then render model QA. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900}});
  await p.goto(pathToFileURL(path.resolve(__dirname,'../build/lakeside-pc/Lakeside.html')).href);
  await p.click('#start');
  await p.evaluate(async()=>{await Lakeside.scene.environmentReady;await Lakeside.scene.coastReady;await Lakeside.scene.hands.ready;});
  const levels=await p.evaluate(()=>{
   const s=Lakeside.scene,g=Lakeside.game;g.paused=true;g.phase='waiting';g.distance=18;
   const tops=[];for(const depth of [0,.045,.62]){g.floatDepth=depth;s.render(g,0,16);s.float.updateMatrixWorld(true);tops.push(new THREE.Box3().setFromObject(s.float).max.y-oceanHeight(s.float.position.x,s.float.position.z,s.time));}
   return tops;
  });
  assert.ok(levels[0]>0&&levels[1]>0,'Light pecks should leave an orange tip visible');
  assert.ok(levels[2]<0,'A full black float must submerge the whole short body');
  const width=await p.evaluate(()=>{const s=Lakeside.scene,g=Lakeside.game;g.floatDepth=0;s.render(g,0,16);const center=s.float.position.clone(),a=center.clone().add(new THREE.Vector3(-.043*s.float.scale.x,0,0)).project(s.camera),b=center.clone().add(new THREE.Vector3(.043*s.float.scale.x,0,0)).project(s.camera);return(b.x-a.x)*innerWidth/2;});
  assert.ok(width>=9&&width<=12,'Abo must remain readable without becoming an oversized marker: '+width);
  await p.screenshot({path:path.resolve(__dirname,'../build/fishing-abo-visible.png')});
  await p.evaluate(()=>{
   const T=THREE,s=Lakeside.scene,canvas=document.createElement('canvas');canvas.id='abo-model-preview';canvas.style.cssText='position:fixed;inset:0;z-index:99999';document.body.appendChild(canvas);
   const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});r.setSize(512,512);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;
   const scene=new T.Scene();scene.background=new T.Color('#d5e3e3');scene.environment=s.scene.environment;
   scene.add(new T.HemisphereLight('#eaf4ff','#647371',2));const light=new T.DirectionalLight('#fff1de',3);light.position.set(-2,3,4);scene.add(light);
   const model=s.float.clone(true);model.position.set(0,0,0);model.scale.setScalar(1);model.rotation.set(0,.25,0);scene.add(model);
   const camera=new T.PerspectiveCamera(33,1,.001,5);camera.position.set(.14,.1,.29);camera.lookAt(0,0,0);r.render(scene,camera);
  });
  await p.locator('#abo-model-preview').screenshot({path:path.resolve(__dirname,'../build/abo-model-preview.png')});
  console.log('Abo peck/black-float waterline and model preview: PASS');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
