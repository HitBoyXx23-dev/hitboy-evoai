// Resolve the input field in an explicitly configured ComfyUI API workflow.
export function workflowInput(area,profile,graph){
 const mode=profile.inputMode??'text';
 if(mode!=='text'&&(mode!=='image'||area!=='3d'))throw Error('Invalid workflow input mode');
 const node=mode==='image'?profile.imageNode:profile.promptNode;
 const field=mode==='image'?(profile.imageField??'image'):(profile.promptField??'text');
 if(!graph||Array.isArray(graph)||typeof graph!=='object'||typeof node!=='string'||!node.length||typeof field!=='string'||!field.length)throw Error('Invalid workflow input configuration');
 const inputs=Object.hasOwn(graph,node)?graph[node]?.inputs:null;
 if(!inputs||!Object.hasOwn(inputs,field)||typeof inputs[field]!=='string'||typeof profile.outputNode!=='string'||!Object.hasOwn(graph,profile.outputNode)||!graph[profile.outputNode])throw Error('Workflow input/output node missing');
 return {mode,inputs,field};
}
export function setWorkflowInput(area,profile,graph,value){
 const {mode,inputs,field}=workflowInput(area,profile,graph);
 if(typeof value!=='string'||!value.trim())throw Error('Workflow input required');
 if(mode==='image'&&!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,180}\.(?:png|jpg|jpeg|webp)$/i.test(value))throw Error('Use a PNG, JPEG or WebP filename already in ComfyUI input; paths and URLs are not accepted');
 inputs[field]=value;
}
export function parse3DRequest(args){
 let model;
 if(args[0]==='--model'){
  model=args[1];
  if(!model||!/^[A-Za-z0-9][A-Za-z0-9_.\/-]{0,150}$/.test(model))throw Error('Use --model followed by a configured model ID');
  args=args.slice(2);
 }
 const input=args.join(' ').trim();
 if(!input)throw Error('Usage: /3d [--model ID] <image filename or text supported by your workflow>');
 return {model,input};
}
