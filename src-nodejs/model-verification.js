import { stat } from 'node:fs/promises';
import { comfyWorkflow } from './comfy-workflow.js';

export const categories = Object.freeze(['text','coding','image','video','vision','music','speech','transcribe','3d']);
const supported = new Set(['image','video','music','speech','3d']);

export async function verifyMediaModels(config, fixtures, {
  build = (area, backend) => comfyWorkflow(area, backend), minimum = 21
} = {}) {
  const report = [];
  for (const area of categories) {
    const backend = config[area];
    const rows = [];
    const outputRepos = new Set();
    const profiles = backend?.models ?? {};
    if (supported.has(area) && backend?.protocol === 'comfyui') {
      for (const [id, profile] of Object.entries(profiles)) {
        const repo = profile?.sourceRepo;
        const input = Object.hasOwn(fixtures[area] ?? {}, id) ? fixtures[area][id] : undefined;
        // Explicit repo provenance is required to count a workflow under a distinct model.
        if (typeof repo !== 'string' || !repo.trim() || typeof input !== 'string' || !input.trim()) {
          rows.push({ id, status: 'unverified', reason: 'Missing model profile sourceRepo or test input' });
          continue;
        }
        if (outputRepos.has(repo.toLowerCase().trim())) {
          rows.push({ id, status: 'unverified', reason: 'Model repository already counted' });
          continue;
        }
        try {
          const result = await build(area, backend)(input, { model: id });
          const file = await stat(result);
          if (!file.isFile() || !file.size) throw new Error('Output file is missing, empty, or not a regular file');
          const bytes = file.size;
          outputRepos.add(repo.toLowerCase().trim());
          rows.push({ id, status: 'output returned', bytes });
        } catch (error) {
          rows.push({ id, status: 'failed', reason: error.message });
        }
      }
    }
    report.push({ area, profiles: Object.keys(profiles).length, outputs: outputRepos.size,
      required: minimum, outputTargetReached: outputRepos.size >= minimum,
      note: supported.has(area) ? 'Outputs do not independently prove the configured weights or model identity.' : 'No live verifier implemented for this category.',
      results: rows });
  }
  return { ready: false, reason: 'Human review of model provenance and all modality verifiers is required for a release.', report };
}
