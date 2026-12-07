import { master } from "./staging-data.js";

// Source: staging tb_yard_configuration, tb_yard_candidate and tb_bc_resources.
export const { yards } = master;
export const yardCandidates = master.candidates.filter(candidate => !yards.some(yard => yard.YardCandidateId === candidate.id));
export const bcResourceGroups = master.candidates;
