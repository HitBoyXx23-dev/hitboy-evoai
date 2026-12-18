// Compare only measured results from identical evaluation protocols.
export function benchmarkGate(candidate, baselines, {minCases=100}={}) {
 if (!Number.isSafeInteger(minCases)||minCases<1||!Array.isArray(baselines)||!baselines.length) throw Error('Invalid gate configuration');
 const valid=r=>r?.status==='measured'&&typeof r.protocol==='string'&&r.protocol.length>0&&/^[a-f0-9]{64}$/.test(r.datasetSha256)&&Number.isSafeInteger(r.cases)&&r.cases>=minCases&&Number.isSafeInteger(r.correct)&&r.correct>=0&&r.correct<=r.cases&&r.errors===0;
 return baselines.map(b=>({model:b.model,status:!valid(candidate)||!valid(b)||candidate.protocol!==b.protocol||candidate.datasetSha256!==b.datasetSha256||candidate.cases!==b.cases?'unverified':candidate.correct>b.correct?'higher observed score':candidate.correct===b.correct?'tied':'lower observed score'}));
}
