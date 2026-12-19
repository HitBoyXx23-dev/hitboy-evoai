import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [chatArg, codeArg] = process.argv.slice(2);
if (!chatArg || !codeArg) {
  console.error('Usage: node tools/verify-cpu-inference.mjs <chat.gguf> <coder.gguf>');
  process.exit(2);
}

async function smoke() {
  const [chat, code] = await Promise.all([realpath(chatArg), realpath(codeArg)]);
  assert.notEqual(chat, code, 'Supply distinct local chat and coding models');
  const cwd = await mkdtemp(join(tmpdir(), 'evo-cpu-check-'));
  try {
    await writeFile(join(cwd, 'local-models.json'), JSON.stringify([
      { id:'local-smoke-chat', repo:'user-supplied-chat', parametersB:0.5, path:chat, tasks:['general'] },
      { id:'local-smoke-coder', repo:'user-supplied-coder', parametersB:0.5, path:code, tasks:['coding'] }
    ]));
    const commands = ['/use local-smoke-chat','What is the capital city of France? Answer only with its name.',
      '/code Write a JavaScript function double(n) that returns n multiplied by 2. Output only the function.',
      '/status','/exit'];
    const cli = fileURLToPath(new URL('../src-nodejs/index.js', import.meta.url));
    const result = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [cli], {
        cwd, env:{ ...process.env, NAVURYX_DEVICE:'cpu', GPU_LAYERS:'0', CONTEXT_SIZE:'1024', MAX_TOKENS:'48', NO_COLOR:'1' },
        stdio:['pipe','pipe','pipe']
      });
      let out='', errors='', cursor=0, next=0, timedOut=false;
      const timer = setTimeout(() => { timedOut=true; child.kill('SIGKILL'); }, 120_000);
      child.stdin.on('error', () => {});
      child.stdout.setEncoding('utf8').on('data', chunk => {
        out += chunk;
        let at;
        while ((at = out.indexOf('You > ', cursor)) !== -1) {
          cursor=at+6;
          if (next < commands.length) child.stdin.write(commands[next++]+'\n');
        }
      });
      child.stderr.setEncoding('utf8').on('data', chunk => { errors+=chunk; });
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('close', status => { clearTimeout(timer); resolve({status,timedOut,out,errors,next}); });
    });
    if(result.timedOut || result.status!==0 || result.next!==commands.length) {
      throw new Error('CLI did not complete: '+result.errors.trim().slice(-700));
    }
    assert.doesNotMatch(result.out, /Preparing language weights:/);
    const replies = result.out.split('You > ');
    assert.match(replies[1] ?? '', /Selected local-smoke-chat/);
    assert.match(replies[2] ?? '', /\bParis\b/i);
    assert.match(replies[3] ?? '', /return\s+(?:n\s*\*\s*2|2\s*\*\s*n)\b/);
    assert.match(replies[4] ?? '', /preparedLanguageModels: \[ 'local-smoke-chat', 'local-smoke-coder' \]/);
    console.log('CPU smoke passed: one local chat model and one local coding model via the interactive CLI.');
  } finally {
    await rm(cwd, { recursive:true, force:true });
  }
}

try { await smoke(); }
catch (error) { console.error('CPU smoke failed: '+error.message); process.exitCode=1; }
