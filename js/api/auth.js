import { accounts } from "../mock/accounts.js";
import { customers } from "../mock/customers.js";
import { users } from "../mock/users.js";
import { roles } from "../mock/roles.js";
import { permissions } from "../mock/permissions.js";
import { delay, fail } from "./_util.js";

const MOCK_RESET_TOKEN = "valid-token";

export const auth = {
  login({ email, password }) {
    const u = users.find((x) => x.email === email && x.password === password);
    if (!u) return fail("Invalid email or password");
    const { password: _, ...user } = u;
    return delay(user);
  },
  // Mock only: roles in Role Management (mock/roles.js, live edits included), for the login role switcher.
  roles() { return delay(roles.filter((r) => !r.deletedAt).map(({ id, name, roleType }) => ({ id, name, roleType }))); },
  // Mock only: a demo user for a role. Internal roles reuse the admin profile, external ones the customer profile
  // (its projects). Permissions = the role's codes plus what they imply, as the backend grants them.
  async demoUser(roleId) {
    const role = roles.find((r) => r.id === roleId && !r.deletedAt);
    if (!role) return fail("Role not found");
    const base = users.find((u) => u.permissionType === role.roleType) ?? users[0];
    const implied = (id) => [id, ...(permissions.find((p) => p.id === id)?.implies ?? [])];
    const { password: _, ...user } = base;
    return delay({ ...user, roleName: role.name, RoleId: role.id, permissionType: role.roleType, permissions: [...new Set(role.PermissionIds.flatMap(implied))] });
  },
  // Mock only: preview an assigned customer's ordering session.
  async demoAccount(id) {
    const account = accounts.find(row => row.id === id && row.status === "ACTIVE");
    const company = customers.find(row => row.id === account?.CustomerId);
    const role = roles.find(row => row.id === account?.RoleId && row.roleType === "EXTERNAL" && !row.deletedAt);
    if (!account || !company || !role) return fail("Active customer user not found");
    return { ...await auth.demoUser(role.id), id: account.id, fullName: account.fullName, email: account.email,
      company: company.company, CustomerId: company.id, projectIds: account.ProjectIds };
  },
  // Always succeeds: the real endpoint never reveals whether the email exists.
  forgotPassword({ email }) {
    if (!email) return fail("Please enter your email!");
    return delay({ ok: true });
  },
  verifyResetToken(token) {
    return token === MOCK_RESET_TOKEN ? delay({ valid: true }) : fail("Invalid or expired token");
  },
  resetPassword({ token, newPassword }) {
    if (token !== MOCK_RESET_TOKEN) return fail("Invalid or expired token");
    const u = users[0];
    if (u) u.password = newPassword; // mock only: makes the new password work on next login
    return delay({ ok: true });
  },
};
