import { html } from "../../lib/dom.js";
import { filters,input,select } from "./inventory-ui.js";
export function monitorControls(query,maxPageSize=100){const page=Number(query.get("page")??1),pageSize=Number(query.get("pageSize")??10),status=query.get("status")??"";const validationError=!Number.isInteger(page)||page<1||!Number.isInteger(pageSize)||pageSize<1||pageSize>maxPageSize?"The page settings are not valid. Select Reset filters to continue.":status&&!["NOT_PLANNED","PARTIAL","FULL"].includes(status)?"The Planning Status filter is not valid. Choose another status or select Reset filters.":"";return{page,pageSize,status,validationError};}
export const renderMonitorControls=(query,detail=false)=>filters(html`${input(query,"search",detail?"Search Item Code":"Search Order ID or Customer PO")}${!detail?html`${input(query,"company","Search Company Name")}${input(query,"project","Search Project Name")}`:""}${select(query,"status","All Planning Statuses",[["NOT_PLANNED","Not Planned"],["PARTIAL","Partial"],["FULL","Full"]])}`);
export const monitorLineError = error => error.code === "PRODUCTION_PLANNING_MONITOR_ALLOCATION_LIMIT"
  ? "There is too much planning detail to display. Show fewer rows per page or narrow your filters."
  : error.code === "PRODUCTION_PLANNING_DATA_INCONSISTENT"
    ? "Planning quantities do not match this Sales Order. Contact your administrator for help."
    : "Unable to load panel lines. Select Retry to try again.";
