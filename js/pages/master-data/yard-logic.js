import { statusBadge } from "../../components/status-badge.js";
export const LANE_STATUS_LABELS={CONFIGURED:"Configured",NEW:"New",NEEDS_CONFIGURATION:"Needs Configuration",MISSING_FROM_BC:"Missing from BC"};
export const validCapacity=v=>v!=null&&String(v).trim()!==""&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=9999.999&&Math.abs(Number(v)*1000-Math.round(Number(v)*1000))<1e-7;
export function laneTotals(lanes,capacities){const available=lanes.filter(l=>l.laneStatus!=="MISSING_FROM_BC"),valid=available.filter(l=>validCapacity(capacities[l.BcResourceId]));return{available:available.length,valid:valid.length,total:valid.reduce((sum,l)=>sum+Math.round(Number(capacities[l.BcResourceId])*1000),0)/1000,complete:available.length>0&&valid.length===available.length};}
export const laneBadge=v=>statusBadge(v==="CONFIGURED"?"ACTIVE":v==="MISSING_FROM_BC"?"FAILED":"STALE",{label:LANE_STATUS_LABELS[v]??v});
export const laneNotice=lanes=>[lanes.some(l=>["NEW","NEEDS_CONFIGURATION"].includes(l.laneStatus))?"New and returning lanes require capacity.":"",lanes.some(l=>l.laneStatus==="MISSING_FROM_BC")?"Missing lanes are excluded from Yard Capacity.":""].filter(Boolean).join(" ");
