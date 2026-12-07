// Prototype login aliases use the active staging accounts and the staging order's customer/project.
import { master, orderData } from "./staging-data.js";
import { permissions } from "./permissions.js";

const role = name => master.roles.find(row => row.name === name);
const account = name => master.accounts.find(row => row.RoleId === role(name)?.id && row.status === "ACTIVE");
const companyProject = orderData.orders[0]?.Project;
const customer = companyProject?.Customer;
const internalPermissions = permissions.filter(permission => permission.audience !== "EXTERNAL").map(permission => permission.id);
const externalPermissions = {
  "Customer Creator": ["order.order.create", "order.order.read_active_project", "order.order.update_own", "order.order.update_shipping", "order.order.print_detail", "order.replacement_claim.create", "order.replacement_claim.read_active_project"],
  "Customer Approver": ["order.order.read_active_project", "order.order.approve_customer", "order.order.print_detail", "order.replacement_claim.read_active_project"],
};

export function profileFor(roleData) {
  if (!roleData) return null;
  const actor = account(roleData.name);
  const external = roleData.roleType === "EXTERNAL";
  // The export has no customer accounts. The customer preview uses the actual project and its company.
  const base = external ? customer : actor ?? account("Admin");
  if (!base) return null;
  return {
    id: external ? "preview-" + roleData.id : base.id,
    fullName: external ? base.name || base.company : base.fullName,
    company: external ? base.company : null,
    postalCode: external ? base.postalCode : null,
    avatar: "assets/default-avatar.png", roleName: roleData.name, RoleId: roleData.id, permissionType: roleData.roleType,
    permissions: roleData.name === "Admin" ? internalPermissions
      : external && !roleData.PermissionIds.length ? externalPermissions[roleData.name] ?? [] : roleData.PermissionIds,
    ...(external && { CustomerId: base.id, projectIds: [companyProject.id] }),
  };
}

export const users = [
  ["Admin", "admin@joegreen.test"],
  ["Customer Creator", "customer@joegreen.test"],
  ["Loading Team", "warehouse@joegreen.test"],
].flatMap(([name, email]) => {
  const profile = profileFor(role(name));
  return profile ? [{ ...profile, email, password: "password" }] : [];
});
