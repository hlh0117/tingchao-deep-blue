/* Build-only: NODE_PATH must provide meshoptimizer 0.22.0. Images stay unchanged. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {MeshoptSimplifier}=require('meshoptimizer');
const asset=process.argv[2]||'coast_rocks_05';
if(!/^coast_(?:land_)?rocks_\d{2}$/.test(asset))throw Error('Expected a Poly Haven coastal rock asset name');
const root=path.resolve(__dirname,'..'),cache=path.join(root,'build',asset==='coast_rocks_05'?'coast-source':asset+'-source');
async function download(url,target,md5){
 if(!fs.existsSync(target)||(md5&&crypto.createHash('md5').update(fs.readFileSync(target)).digest('hex')!==md5)){
  const response=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error(url+' '+response.status);
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,Buffer.from(await response.arrayBuffer()));
 }
 const data=fs.readFileSync(target);if(md5&&crypto.createHash('md5').update(data).digest('hex')!==md5)throw Error('Source hash mismatch');return data;
}
(async()=>{
 const api=JSON.parse(await download('https://api.polyhaven.com/files/'+asset,path.join(cache,'files.json')));
 const entry=api.gltf['2k'].gltf;
 const gltf=JSON.parse(await download(entry.url,path.join(cache,asset+'.gltf'),entry.md5));
 for(const [name,item] of Object.entries(entry.include))await download(item.url,path.join(cache,name),item.md5);
 const source=fs.readFileSync(path.join(cache,gltf.buffers[0].uri));
 function array(index){const a=gltf.accessors[index],v=gltf.bufferViews[a.bufferView],size={VEC3:3,VEC2:2,SCALAR:1}[a.type];
  const bytes=source.subarray((v.byteOffset||0)+(a.byteOffset||0),(v.byteOffset||0)+(a.byteOffset||0)+a.count*size*4);
  const aligned=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);return a.componentType===5126?new Float32Array(aligned):new Uint32Array(aligned);}
 const primitive=gltf.meshes[0].primitives[0],positions=array(primitive.attributes.POSITION),indices=array(primitive.indices);
 await MeshoptSimplifier.ready;
 const [reduced,error]=MeshoptSimplifier.simplify(indices,positions,3,120000,.003,['LockBorder']);
 const remap=new Map(),kept=[];const compact=new Uint32Array(reduced.length);
 for(let i=0;i<reduced.length;i++){const old=reduced[i];if(!remap.has(old)){remap.set(old,kept.length);kept.push(old);}compact[i]=remap.get(old);}
 const chunks=[],views=[],accessors=[];let offset=0;
 function add(data){const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength);const index=views.length;views.push({buffer:0,byteOffset:offset,byteLength:b.length});chunks.push(b);offset+=b.length;const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}return index;}
 const attrs={};
 for(const [key,index] of Object.entries(primitive.attributes)){
  const old=gltf.accessors[index],size={VEC2:2,VEC3:3}[old.type],src=array(index),dst=new Float32Array(kept.length*size);
  kept.forEach((v,i)=>dst.set(src.subarray(v*size,v*size+size),i*size));
  attrs[key]=accessors.length;accessors.push({...old,bufferView:add(dst),byteOffset:0,count:kept.length});
 }
 const indexAccessor=accessors.length;accessors.push({bufferView:add(compact),componentType:5125,count:compact.length,type:'SCALAR'});
 const images=gltf.images.map(image=>{const bytes=fs.readFileSync(path.join(cache,image.uri));return{mimeType:image.mimeType,name:image.name,bufferView:add(bytes)};});
 const output={asset:{version:'2.0',generator:'Lakeside coast pack; meshoptimizer 0.22.0'},scene:0,scenes:gltf.scenes,nodes:gltf.nodes,
  meshes:[{primitives:[{attributes:attrs,indices:indexAccessor,material:0}]}],materials:gltf.materials,textures:gltf.textures,samplers:gltf.samplers,
  images,accessors,bufferViews:views,buffers:[{byteLength:offset}]};
 let json=Buffer.from(JSON.stringify(output));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
 const bin=Buffer.concat(chunks),header=Buffer.alloc(12),jheader=Buffer.alloc(8),bheader=Buffer.alloc(8);
 header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+bin.length,8);
 jheader.writeUInt32LE(json.length,0);jheader.writeUInt32LE(0x4e4f534a,4);bheader.writeUInt32LE(bin.length,0);bheader.writeUInt32LE(0x004e4942,4);
 const dest=path.join(root,'assets/models/coast');fs.mkdirSync(dest,{recursive:true});
 const model=Buffer.concat([header,jheader,json,bheader,bin]);
 fs.writeFileSync(path.join(dest,asset+'.glb'),model);
 const provenance={source:'https://polyhaven.com/a/'+asset,license:'CC0',sourceGltf:entry,sourceTriangles:indices.length/3,triangles:reduced.length/3,simplificationRelativeError:error,vertices:kept.length,images:'Unmodified original 2K JPG bytes',sha256:crypto.createHash('sha256').update(model).digest('hex')};
 fs.writeFileSync(path.join(dest,asset==='coast_rocks_05'?'source.json':asset+'.source.json'),JSON.stringify(provenance,null,2));console.log(JSON.stringify(provenance));
})().catch(e=>{console.error(e);process.exit(1);});
