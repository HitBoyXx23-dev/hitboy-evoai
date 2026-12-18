import {candidates} from './research.js';
export function architecture(models){return {targetParameters:3_000_000_000_000,integratedParameters:0,targetGpuMiB:6144,storageBudgetGB:155,rawWeightGB:{oneBit:375,twoBit:750,fourBit:1500},sources:models.map(m=>({repo:m.repo,category:m.category,hiddenSize:m.config?.hidden_size??null,expertCandidates:candidates(m).length,status:m.tensors.length?'sampled headers':'needs tensor inspection',capabilityRank:null,integration:'not integrated'}))};}
export function compatible(a,b){return !!a.hiddenSize&&a.hiddenSize===b.hiddenSize;}
