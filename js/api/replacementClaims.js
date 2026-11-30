import { orders } from "./orders.js";
export const replacementClaims = { list: f => orders.listReplacementClaims(f), get: id => orders.getReplacementClaim(id), create: body => orders.createReplacementClaim(body), review: (id, body) => orders.reviewReplacementClaim(id, body) };
