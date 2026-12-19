import {validateGlb} from './glb.js';

// A front-facing surface, not back/side reconstruction or calibrated depth.
export function depthReliefGlb({dims,data}={}, aspect=1, source, texture, {solid=false}={}) {
 if(!Array.isArray(dims)||dims.length!==2||dims.some(n=>!Number.isSafeInteger(n)||n<2)||dims[0]*dims[1]>2_000_000
   ||!data||data.length!==dims[0]*dims[1]||!Number.isFinite(aspect)||aspect<=0)throw Error('Invalid relative depth tensor');
 const [height,width]=dims;
 const cols=Math.min(width,Math.max(2,Math.round(64*Math.min(1,aspect))));
 const rows=Math.min(height,Math.max(2,Math.round(64/Math.max(1,aspect))));
 if(texture!==undefined&&(!Buffer.isBuffer(texture)||texture.length<33||texture.length>16*1024*1024
   ||texture.toString('hex',0,8)!=='89504e470d0a1a0a'||texture.toString('ascii',12,16)!=='IHDR'))throw Error('Invalid embedded PNG texture');
 const frontCount=cols*rows,count=frontCount*(solid?2:1), values=[];
 const uv=texture?Buffer.alloc(count*8):null;
 let lo=Infinity,hi=-Infinity;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const i=Math.round(y*(height-1)/(rows-1))*width+Math.round(x*(width-1)/(cols-1));
  const z=data[i];
  if(!Number.isFinite(z))throw Error('Nonfinite depth sample');
  values.push(z);lo=Math.min(lo,z);hi=Math.max(hi,z);
 }
 if(!(hi-lo>1e-9)&&Number.isFinite(hi-lo))throw Error('Depth model returned a flat surface');
 if(!Number.isFinite(hi-lo))throw Error('Unusable depth range');
 const position=Buffer.alloc(count*12), indices=Buffer.alloc((rows-1)*(cols-1)*12*(solid?2:1)+(solid?2*(rows+cols-2)*12:0));
 const xSpan=Math.min(1,aspect),ySpan=Math.min(1,1/aspect);
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const i=y*cols+x, coords=[(x/(cols-1)-0.5)*xSpan,(0.5-y/(rows-1))*ySpan,(values[i]-lo)/(hi-lo)*0.35];
  if(uv){uv.writeFloatLE(x/(cols-1),i*8);uv.writeFloatLE(y/(rows-1),i*8+4);}
  coords.forEach((v,j)=>{const a=Math.fround(v);position.writeFloatLE(a,i*12+j*4);min[j]=Math.min(min[j],a);max[j]=Math.max(max[j],a);});
  if(solid){
   const back=i+frontCount, z=Math.fround(-0.03);
   position.writeFloatLE(coords[0],back*12);position.writeFloatLE(coords[1],back*12+4);position.writeFloatLE(z,back*12+8);
   min[2]=z;
   if(uv){uv.writeFloatLE(x/(cols-1),back*8);uv.writeFloatLE(y/(rows-1),back*8+4);}
  }
 }
 let offset=0;
 const append=(...items)=>{for(const i of items){indices.writeUInt16LE(i,offset);offset+=2;}};
 for(let y=0;y<rows-1;y++)for(let x=0;x<cols-1;x++){
  const a=y*cols+x,b=a+1,c=a+cols,d=c+1;
  append(a,c,b,b,c,d);
  if(solid)append(a+frontCount,b+frontCount,c+frontCount,b+frontCount,d+frontCount,c+frontCount);
 }
 if(solid){
  // Traverse the front perimeter in its existing winding; the side uses the reverse edge.
  const rim=[];
  for(let y=0;y<rows;y++)rim.push(y*cols);
  for(let x=1;x<cols;x++)rim.push((rows-1)*cols+x);
  for(let y=rows-2;y>=0;y--)rim.push(y*cols+cols-1);
  for(let x=cols-2;x>=1;x--)rim.push(x);
  for(let i=0;i<rim.length;i++){
   const u=rim[i],v=rim[(i+1)%rim.length];
   append(v,u,u+frontCount,v,u+frontCount,v+frontCount);
  }
 }
 const doc={
  asset:{version:'2.0',generator:'EvoAI relative-depth relief',...((source||solid)?{extras:{...(source?{depthModel:source.repo,revision:source.revision}:{}),...(solid?{solidDepthRelief:true}:{})}}:{})},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:0},indices:1,mode:4}]}],
  buffers:[{byteLength:position.length+indices.length}],
  bufferViews:[{buffer:0,byteLength:position.length,target:34962},{buffer:0,byteOffset:position.length,byteLength:indices.length,target:34963}],
  accessors:[{bufferView:0,componentType:5126,count,type:'VEC3',min,max},{bufferView:1,componentType:5123,count:indices.length/2,type:'SCALAR',min:[0],max:[count-1]}]
 };
 const chunks=[position,indices];
 let bytes=position.length+indices.length;
 if(texture) {
  const primitive=doc.meshes[0].primitives[0];
  primitive.attributes.TEXCOORD_0=2;
  primitive.material=0;
  doc.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:uv.length,target:34962});
  doc.accessors.push({bufferView:2,componentType:5126,count,type:'VEC2'});
  bytes+=uv.length;
  doc.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:texture.length});
  doc.images=[{bufferView:3,mimeType:'image/png'}];
  doc.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];
  doc.textures=[{source:0,sampler:0}];
  doc.extensionsUsed=['KHR_materials_unlit'];
  doc.materials=[{name:'Photo colors',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1},extensions:{KHR_materials_unlit:{}}}];
  chunks.push(uv,texture);bytes+=texture.length;
 }
 doc.buffers[0].byteLength=bytes;
 const paddedBytes=Math.ceil(bytes/4)*4;
 const json=Buffer.from(JSON.stringify(doc)), jsonLength=Math.ceil(json.length/4)*4;
 const glb=Buffer.alloc(28+jsonLength+paddedBytes);
 glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);glb.writeUInt32LE(jsonLength,12);glb.writeUInt32LE(0x4e4f534a,16);
 glb.fill(0x20,20,20+jsonLength);json.copy(glb,20);
 const bin=20+jsonLength;glb.writeUInt32LE(paddedBytes,bin);glb.writeUInt32LE(0x004e4942,bin+4);
 let cursor=bin+8;for(const bytes of chunks){bytes.copy(glb,cursor);cursor+=bytes.length;}
 validateGlb(glb);
 return glb;
}
