import test from 'node:test';
import assert from 'node:assert/strict';
import {localTranslate,parseTranslationRequest,translationProfiles} from '../src-nodejs/local-translate.js';

test('translation only accepts the supported directions and bounded text',()=>{
 assert.deepEqual(parseTranslationRequest('en-es Hello there.'),{direction:'en-es',text:'Hello there.'});
 assert.throws(()=>parseTranslationRequest('fr-en bonjour'),/Use \/translate/);
 assert.throws(()=>parseTranslationRequest('__proto__ hello'),/Use/);
 assert.throws(()=>parseTranslationRequest('es-en '+'a'.repeat(513)),/512/);
});
test('translation selects the pinned local CPU profile, passes text and disposes the model',async()=>{
 const selected=[];let disposed=0;
 const loadRuntime=async()=>({env:{},pipeline:async(task,repo,opts)=>{
  assert.equal(task,'translation');assert.equal(opts.device,'cpu');selected.push({repo,revision:opts.revision});
  const run=async(text,options)=>{assert.match(text,/agua|water/);assert.equal(options.max_new_tokens,160);return [{translation_text:'Synthetic output'}];};
  run.dispose=async()=>{disposed++;};return run;
 }});
 await localTranslate('en-es I need water.',{onProgress:()=>{}},{loadRuntime});
 await localTranslate('en-fr I need water.',{onProgress:()=>{}},{loadRuntime});
 await localTranslate('es-en Necesito agua.',{onProgress:()=>{}},{loadRuntime});
 assert.deepEqual(selected,Object.values(translationProfiles));assert.equal(disposed,3);
 const controller=new AbortController();controller.abort(new Error('cancelled'));
 await assert.rejects(localTranslate('en-es water',{signal:controller.signal},{loadRuntime}),/cancelled/);
 assert.equal(selected.length,3);
});
