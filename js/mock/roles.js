import { master } from "./staging-data.js";

// Application role identifiers from backend AppConstants.ts.
export const ROLE_ID = {
  ADMIN: "019bc01c-0bcc-744f-83e0-5643f68d4380",
  WAREHOUSE: "019bc01c-0bd3-734b-954f-ec5eb62c1d44",
  CUSTOMER_CREATOR: "019bc01c-0bd3-734b-954f-f1c82c5b73bf",
  CUSTOMER_APPROVER: "019bc01c-0bd4-744f-8a5f-51ff05f533c3",
};
// Source: staging tb_role, tb_role_permission and tb_permission.
export const { roles } = master;
