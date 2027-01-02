import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const options=JSON.parse(await readFile(resolve(root,'src-nodejs/model-options.json'),'utf8'));
const {areas,categoryCounts}=await import('../src-nodejs/capabilities.js');
const selectableCategories=['text','coding','reasoning','math','image','vision','video','music','speech','audio','transcribe','3d'];

test('every selectable model category exposes exactly 21 unique candidates',()=>{
 for(const category of selectableCategories){
  assert.ok(Array.isArray(options[category]),category+' category missing');
  assert.equal(options[category].length,21,category+' candidate count must stay balanced');
  const ids=options[category].map(model=>model.id);
  assert.ok(ids.every(id=>typeof id==='string'&&id.length>0),category+' has invalid model ID');
  assert.equal(new Set(ids).size,ids.length,category+' contains duplicate model IDs');
 }
});

test('uncensored is a cross-category opt-in mode, not a task category',()=>{
 assert.ok(Array.isArray(options.uncensored));
 assert.ok(options.uncensored.length>0);
 assert.equal(selectableCategories.includes('uncensored'),false);
});

test('research capability catalog uses the same balanced source of truth',()=>{
 for(const category of selectableCategories){
  assert.deepEqual(areas[category],options[category].map(model=>model.id));
  assert.equal(categoryCounts[category],21);
 }
 assert.equal(Object.keys(areas).length,selectableCategories.length);
});
