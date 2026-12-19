import { readFile } from 'node:fs/promises';
import { verifyMediaModels } from './model-verification.js';

try {
  const [configPath, inputsPath] = process.argv.slice(2);
  if (!configPath || !inputsPath) throw new Error('Usage: node src-nodejs/model-verification-cli.js <media-backends.json> <test-inputs.json>');
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  const inputs = JSON.parse(await readFile(inputsPath, 'utf8'));
  if (!config || typeof config !== 'object' || Array.isArray(config) || !inputs || typeof inputs !== 'object' || Array.isArray(inputs)) {
    throw new Error('Both configuration and test inputs must be JSON objects.');
  }
  console.log(JSON.stringify(await verifyMediaModels(config, inputs), null, 2));
  process.exitCode = 1;
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
}
