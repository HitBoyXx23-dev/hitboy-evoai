// Validate the GLB v2 container and require at least one declared mesh primitive.
export function validateGlb(data){
 const invalid=()=>{throw Error('Invalid GLB model output');};
 if(data.length<20||data.toString('ascii',0,4)!=='glTF'||data.readUInt32LE(4)!==2||data.readUInt32LE(8)!==data.length)invalid();
 let offset=12;
 let doc;
 while(offset<data.length){
  if(data.length-offset<8)invalid();
  const length=data.readUInt32LE(offset),type=data.readUInt32LE(offset+4);
  const start=offset+8,end=start+length;
  if(length%4||end>data.length)invalid();
  if(offset===12){
   if(type!==0x4e4f534a)invalid();
   try{doc=JSON.parse(data.toString('utf8',start,end));}catch{invalid();}
  }
  offset=end;
 }
 if(doc?.asset?.version!=='2.0'||!Array.isArray(doc.meshes)||!doc.meshes.some(mesh=>Array.isArray(mesh?.primitives)&&mesh.primitives.length>0))invalid();
}
