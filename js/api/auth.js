import { accounts } from "../mock/accounts.js";
import { customers } from "../mock/customers.js";
import { profileFor, users } from "../mock/users.js";
import { roles } from "../mock/roles.js";
import { permissions } from "../mock/permissions.js";
import { delay, fail } from "./_util.js";

const MOCK_RESET_TOKEN = "valid-token";

// Current permissions of a role in Role Management, implied ones included. Null when the role no longer exists.
export function rolePermissions(roleId) {
  const profile = profileFor(roles.find((r) => r.id === roleId && !r.deletedAt));
  const implied = (id) => [id, ...(permissions.find((p) => p.id === id)?.implies ?? [])];
  return profile && [...new Set(profile.permissions.flatMap(implied))];
}

export const auth = {
  login({ email, password }) {
    const u = users.find((x) => x.email === email && x.password === password);
    if (!u) return fail("Invalid email or password");
    const { password: _, ...user } = u;
    return delay(user);
  },
  // Mock only: roles in Role Management (mock/roles.js, live edits included), for the login role switcher.
  roles() { return delay(roles.filter((r) => !r.deletedAt).map(({ id, name, roleType }) => ({ id, name, roleType }))); },
  // Mock only: choose a staging account or open the customer preview for the staged order's project.
  async demoUser(roleId) {
    const role = roles.find((r) => r.id === roleId && !r.deletedAt);
    const profile = profileFor(role);
    if (!profile) return fail("Role not found");
    return delay({ ...profile, email: users.find(user => user.RoleId === roleId)?.email,
      permissions: rolePermissions(roleId) });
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
