import {yards as rows,yardCandidates,bcResourceGroups} from "../mock/yards.js";
import {delay,paginate} from "./_util.js";
import {laneTotals,validCapacity} from "../pages/master-data/yard-logic.js";
import {emit} from "../tour/events.js";
import {bcPull} from "./bc-pull.js";
const pull = bcPull("RESOURCE", "BC_RESOURCE_PULL_SYNC", ({ omitLaneNo } = {}) => {
 // Mock only: omission lets the guided scenario demonstrate a lane removed in BC.
 const details = [];
 for (const yard of rows) {
  const group = [...bcResourceGroups, ...yardCandidates].find(source => source.id === yard.YardCandidateId);
  if (!group) continue;
  const incoming = group.lanes.filter(lane => lane.no !== omitLaneNo);
  const present = new Set(incoming.map(lane => lane.BcResourceId));
  let changed = false;
  for (const lane of yard.lanes) {
   if (!present.has(lane.BcResourceId) && lane.laneStatus !== "MISSING_FROM_BC") {
    lane.laneStatus = "MISSING_FROM_BC"; changed = true;
    details.push({ externalNo: lane.no, localEntityId: yard.id, status: "SYNCED", message: "Lane missing from BC" });
   }
  }
  for (const resource of incoming) {
   const lane = yard.lanes.find(lane => lane.BcResourceId === resource.BcResourceId);
   if (lane?.laneStatus === "MISSING_FROM_BC") {
    Object.assign(lane, resource, { laneStatus: "NEEDS_CONFIGURATION", capacityMeters: null }); changed = true;
    details.push({ externalNo: lane.no, localEntityId: yard.id, status: "SYNCED", message: "Returning lane needs capacity" });
   } else if (!lane) {
    yard.lanes.push({ ...resource, laneStatus: "NEW", capacityMeters: null }); changed = true;
    details.push({ externalNo: resource.no, localEntityId: yard.id, status: "SYNCED", message: "New lane needs capacity" });
   } else Object.assign(lane, resource);
  }
  if (changed) yard.membershipVersion = crypto.randomUUID();
 }
 return details;
});
const error=(message,status,code)=>Promise.reject(Object.assign(new Error(message),{status,code}));
const view=r=>{const totals=laneTotals(r.lanes,Object.fromEntries(r.lanes.map(l=>[l.BcResourceId,l.capacityMeters])));return{...r,availableLaneCount:totals.available,yardCapacityMeters:totals.complete?totals.total:null};};
function validateLanes(lanes,body){const available=lanes.filter(l=>l.laneStatus!=="MISSING_FROM_BC");if(available.some(l=>!body.lanes.some(p=>p.BcResourceId===l.BcResourceId&&validCapacity(p.capacityMeters)))||body.lanes.some(p=>!available.some(l=>l.BcResourceId===p.BcResourceId)))return false;return true;}
export const yards={
 list(f={}){const filtered=rows.filter(r=>(!f.status||f.status==="ALL"||r.status===f.status)&&(!f.search||`${r.code} ${r.name}`.toLowerCase().includes(f.search.toLowerCase())));const result=paginate(filtered.map(view),f);return delay({count:result.meta.total,records:result.data,page:result.meta.page,pageSize:result.meta.pageSize,pageNum:Math.ceil(result.meta.total/result.meta.pageSize)});},
 get(id){const r=rows.find(r=>r.id===id);return r?delay(view(r)):error("Yard Configuration not found.",404);},
 candidates:({search=""}={})=>delay(yardCandidates.filter(c=>!rows.some(r=>r.YardCandidateId===c.id)&&`${c.code} ${c.suggestedName}`.toLowerCase().includes(search.toLowerCase())).map(({id,code,suggestedName})=>({id,code,suggestedName}))),
 candidateLanes(id){const c=yardCandidates.find(c=>c.id===id);return c?delay({...c,YardCandidateId:c.id}):error("Yard not found",404);},
 create(body){const c=yardCandidates.find(c=>c.id===body.YardCandidateId);if(!c)return error("Yard not found",404);if(c.membershipVersion!==body.membershipVersion||rows.some(r=>r.YardCandidateId===c.id))return error("Yard configuration changed",409);if(!c.lanes.length||!validateLanes(c.lanes,body))return error("Complete all available lane capacities.",400,"INVALID_CAPACITY");const row={id:crypto.randomUUID(),code:c.code,name:body.name,status:body.status,YardCandidateId:c.id,version:1,membershipVersion:c.membershipVersion,lanes:c.lanes.map(l=>({...l,laneStatus:"CONFIGURED",capacityMeters:Number(body.lanes.find(p=>p.BcResourceId===l.BcResourceId).capacityMeters)}))};rows.push(row);emit("yard:saved");return delay({id:row.id});},
 update(id,body){const r=rows.find(r=>r.id===id);if(!r)return error("Yard Configuration not found.",404);if(r.version!==body.version||r.membershipVersion!==body.membershipVersion)return error("Yard configuration changed",409);if(!validateLanes(r.lanes,body)||!r.lanes.some(l=>l.laneStatus!=="MISSING_FROM_BC")&&body.status!=="INACTIVE")return error("Complete all available lane capacities.",400,"INVALID_CAPACITY");Object.assign(r,{name:body.name,status:body.status,version:r.version+1});r.lanes=r.lanes.map(l=>l.laneStatus==="MISSING_FROM_BC"?l:{...l,laneStatus:"CONFIGURED",capacityMeters:Number(body.lanes.find(p=>p.BcResourceId===l.BcResourceId).capacityMeters)});emit("yard:saved");return delay({id});},
 // Mock only: start the guided resource pull before the new seed lane has been received.
 demoBeforeLaneSync(id, no) { const yard = rows.find(row => row.id === id); if (yard) yard.lanes = yard.lanes.filter(lane => lane.no !== no); return delay(null); },
 resourceSyncStatus:pull.status,
 enqueueResourceSync:pull.enqueue,
};
