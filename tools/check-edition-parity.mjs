import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const [openRoot, privateRoot] = process.argv.slice(2);
if (!openRoot || !privateRoot) {
  console.error('Usage: node tools/check-edition-parity.mjs <HitBoy folder> <Navuryx folder>');
  process.exit(2);
}
const trees = ['src-nodejs', 'tests', 'tools'];
async function files(root, parent) {
  const result = [];
  for (const entry of await readdir(join(root, parent), { withFileTypes: true })) {
    const file = parent + '/' + entry.name;
    if (entry.isDirectory()) result.push(...await files(root, file));
    else if (entry.isFile()) result.push(file);
    else throw new Error('Non-regular runtime or test file: ' + file);
  }
  return result.sort();
}
const read = (root, file) => readFile(join(root, file), 'utf8');
const brandFiles = new Set(['run.bat','src-nodejs/identity.js','src-nodejs/index.js','src-nodejs/sight.html']);
function normalize(file, text, brand) {
  if (!brandFiles.has(file)) return text;
  let next = text.replaceAll(brand, '{brand}');
  if (file === 'src-nodejs/sight.html') {
    const palette = brand === 'HitBoy' ? ['#4169E1','#7851A9'] : ['#7851A9','#4169E1'];
    assert.ok(next.includes('button{background:'+palette[0]+';color:white;border:1px solid '+palette[1]), 'Unexpected NeuralSight button palette for '+brand);
    next = next.replace('button{background:'+palette[0]+';color:white;border:1px solid '+palette[1],
      'button{background:{accent};color:white;border:1px solid {border}')
      .replace('video{display:block;width:min(100%,1100px);border:1px solid '+palette[1],
        'video{display:block;width:min(100%,1100px);border:1px solid {border}');
  }
  return next;
}
function packageProtocol(raw) {
  const {name,version,license,private:isPrivate,...protocol} = raw;
  return protocol;
}
try {
  const openPkg = JSON.parse(await read(openRoot,'package.json'));
  const privatePkg = JSON.parse(await read(privateRoot,'package.json'));
  assert.equal(openPkg.name,'hitboy-evoai');
  assert.equal(openPkg.license,'LicenseRef-HBL-1.0-020');
  assert.notEqual(openPkg.private,true);
  assert.equal(privatePkg.name,'navuryx-evoai');
  assert.equal(openPkg.version,privatePkg.version,'Preview versions differ');
  assert.equal(privatePkg.private,true);
  assert.equal(privatePkg.license,'UNLICENSED');
  assert.deepEqual(packageProtocol(openPkg),packageProtocol(privatePkg),'Package scripts or runtime dependencies differ');
  for (const dir of trees) assert.deepEqual(await files(openRoot,dir),await files(privateRoot,dir),'Different files in '+dir);
  const paths = ['run.bat','media-backends.comfy.example.json','media-backends.3d.example.json', ...(await Promise.all(trees.map(dir=>files(openRoot,dir)))).flat()];
  for (const file of paths) {
    const a=normalize(file,await read(openRoot,file),'HitBoy'), b=normalize(file,await read(privateRoot,file),'Navuryx');
    // Do not print either source when a private difference is found.
    if (a!==b) throw new Error('Unexpected shared-feature difference in '+file);
  }
  function lockProtocol(lock,pkg) {
    assert.equal(lock.name,pkg.name);
    assert.equal(lock.version,pkg.version);
    assert.equal(lock.packages[''].name,pkg.name);
    assert.equal(lock.packages[''].version,pkg.version);
    const {name,version,packages,...rest} = lock;
    return {...rest,packages:{...packages,'':packageProtocol(packages[''])}};
  }
  assert.ok(JSON.stringify(lockProtocol(JSON.parse(await read(openRoot,'package-lock.json')),openPkg))===
            JSON.stringify(lockProtocol(JSON.parse(await read(privateRoot,'package-lock.json')),privatePkg)), 'Dependency lock differs');
  console.log('Edition parity passed: '+paths.length+' source, test, runner, and example files, package scripts and dependencies. NeuralSight colors differ by design.');
} catch (error) {
  console.error('Edition parity failed: '+error.message.split('\n')[0]);
  process.exitCode=1;
}
