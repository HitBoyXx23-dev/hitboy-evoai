// One source of truth for the research catalog. These are candidates only;
// runtime compatibility and actual inference must be verified by each backend.
import modelOptions from './model-options.json' with {type:'json'};

export const areas = Object.freeze(Object.fromEntries(
  Object.entries(modelOptions)
    .filter(([area]) => area !== 'uncensored')
    .map(([area, models]) => [area, Object.freeze(models.map(model => model.id))])
));

export const categoryCounts = Object.freeze(Object.fromEntries(
  Object.entries(areas).map(([area, models]) => [area, models.length])
));

export function capabilityRows(area) {
  return Object.entries(areas)
    .filter(([key]) => !area || key === area)
    .flatMap(([key, repos]) => repos.map(repo => ({
      area: key,
      repo,
      status: 'research candidate; compatibility and inference unverified'
    })));
}
