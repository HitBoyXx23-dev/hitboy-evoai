import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { verifyMediaModels } from '../src-nodejs/model-verification.js';

test('model verification counts returned outputs once per model repo; no 1.0 certification', async () => {
  const calls = [];
  const madeFile = fileURLToPath(import.meta.url);
  const result = await verifyMediaModels({
    '3d': { protocol: 'comfyui', models: { a: {sourceRepo:'local/ownerA'}, aCopy:{sourceRepo:'LOCAL/OWNERA'},
      b: {sourceRepo:'local/ownerB'}, c:{sourceRepo:'local/ownerC'}, d: {} } }
  }, { '3d': { a:'image.png', aCopy:'image.png', b:'image.png', d:'image.png' } }, {
    build: (area) => async (input, {model}) => {
      calls.push([area,input,model]);
      if (model === 'b') throw new Error('fixture failure');
      return madeFile;
    }
  });
  const row = result.report.find(row => row.area === '3d');
  assert.equal(row.profiles, 5); assert.equal(row.outputs, 1); assert.equal(row.required, 21);
  assert.equal(result.ready, false); assert.equal(row.outputTargetReached, false);
  assert.deepEqual(row.results.map(r=>r.status), ['output returned','unverified','failed','unverified','unverified']);
  assert.deepEqual(calls.map(c=>c[2]), ['a','b']);
  assert.match(result.report.find(row=>row.area==='text').note,/No live verifier/);
});
