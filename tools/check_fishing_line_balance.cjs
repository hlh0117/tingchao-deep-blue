/* Controlled, reproducible risk comparison against an explicitly saved model. */
const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict');
const baselinePath=path.resolve(process.argv[2]||'build/model-before51.js');
const context={module:{exports:{}},require:id=>require(path.resolve(__dirname,'../pc/fishing',id))};
vm.runInNewContext(fs.readFileSync(baselinePath,'utf8'),context);
const old=context.module.exports,current=require('../pc/fishing/model');
function run(api,kind,seconds=16){let cuts=0,loss=0;for(let n=1;n<=240;n++){
 let seed=n*1291;const g=new api.FishingGame(()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;});g.cast();g.phase='fight';g.fish={...api.FISH.find(f=>f.id==='caranx_ignobilis'),kg:22,leap:0};g.distance=seconds>16?120:80;g.lift=.65;g.lastInputLift=.65;if(kind==='locked')g.dragN=68;
 for(let i=0;i<seconds*100&&g.phase==='fight';i++)g.step(.01,{lift:kind==='jerk'?(i%50<25?.95:.1):.65,reelRate:kind==='locked'?5.5:kind==='jerk'?.8:kind==='safe'?(g.dragActive?0:1.4):kind==='fast'?3:1.4});
 if(g.phase==='lost'){loss++;if(g.reason.includes('绷断'))cuts++;}
}return{cuts,loss,total:240,seconds};}
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const report={baselineVersion:'0.5.0',baselineSha256:sha(baselinePath),modelSha256:sha(path.resolve(__dirname,'../pc/fishing/model.js')),scope:'22 kg GT without leaps; 240 matched seeds; fixed lift; no artificial feedback forces',oldNormal:run(old,'normal'),newNormal:run(current,'normal'),newLocked:run(current,'locked'),newHardJerk:run(current,'jerk'),oldNormalLong:run(old,'normal',42),newNormalLong:run(current,'normal',42),newSafeLong:run(current,'safe',42),newFastLong:run(current,'fast',42)};
assert.ok(report.newNormal.cuts<report.oldNormal.cuts*.65);
assert.ok(report.newNormalLong.cuts<report.oldNormalLong.cuts*.65);
assert.ok(report.newNormalLong.cuts>0&&report.newNormalLong.cuts<90);
assert.ok(report.newLocked.cuts>report.newNormal.cuts+35&&report.newHardJerk.cuts>report.newNormal.cuts+35);
assert.ok(report.newSafeLong.cuts<report.newFastLong.cuts);
fs.writeFileSync(path.resolve(__dirname,'../build/fishing-line-balance.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
