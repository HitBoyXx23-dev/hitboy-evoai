import test from 'node:test';
import assert from 'node:assert/strict';
import {cpuAudioInstallEnv} from '../src-nodejs/cpu-audio-env.js';

test('CPU audio skips optional CUDA provisioning without mutating the parent environment',()=>{
 const env={OTHER:'value'};
 assert.deepEqual(cpuAudioInstallEnv(env),{OTHER:'value',ONNXRUNTIME_NODE_INSTALL_CUDA:'skip'});
 assert.deepEqual(env,{OTHER:'value'});
 assert.equal(cpuAudioInstallEnv({ONNXRUNTIME_NODE_INSTALL_CUDA:'12'}).ONNXRUNTIME_NODE_INSTALL_CUDA,'12');
});
