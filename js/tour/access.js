// Journey 3 · Access: create an Internal role with Stock In permission on Web, then open Mobile Scanner as that role.
const ROLE_NAME = "Stock In Scanner";
const STOCK_IN_PERM = "inventory.stock_movement.stock_in";

export const accessJourney = [
  {
    id: "role-access", no: "3.1", title: "Give a role scanner access", persona: "Admin", role: "Admin", app: "Web",
    goal: "Create an internal role with Stock In permission in Role Management.",
    next: "role-mobile",
    handoff: () => ({ roleName: ROLE_NAME }),
    steps: [
      { route: "/master-data/role-management", target: "role-add", text: "Click Add New Role to configure a custom scanner role.",
        act: ["click"], done: { route: "/master-data/role-management/add" } },
      { target: "role-name", text: `Enter "${ROLE_NAME}" as the role name.`,
        act: ["type", ROLE_NAME], done: { input: ROLE_NAME } },
      { target: "role-type", text: "Select Internal. Scanner permissions are available for internal roles.",
        act: ["type", "INTERNAL"], done: { event: "role:permissions-loaded", match: { roleType: "INTERNAL" } } },
      { target: "role-perm-" + STOCK_IN_PERM, text: "Check Stock In under Inventory → Stock Management to grant mobile Stock In access.",
        act: ["check"], done: { input: true } },
      { target: "role-save", text: "Save the new role.",
        act: ["click"], done: { route: "/master-data/role-management" } },
    ],
  },
  {
    id: "role-mobile", no: "3.2", title: "Open the scanner as that role", persona: "Admin", role: "Admin", app: "Mobile",
    goal: "Sign in to the Mobile Scanner as the new Stock In Scanner role and verify only Stock In is shown.",
    start: () => "/home",
    async setup({ api, handoff, signIn }) {
      const name = handoff?.roleName || ROLE_NAME;
      const roles = await api.auth.roles();
      let target = roles.find(r => r.name.toLowerCase() === name.toLowerCase());
      if (!target) {
        target = await api.roles.create({ name, roleType: "INTERNAL", PermissionIds: [STOCK_IN_PERM] });
      }
      const user = await api.auth.demoUser(target.id);
      signIn?.(user);
    },
    steps: [
      { target: "mobile-stock-in", text: `Signed in as ${ROLE_NAME}. Only Stock In is enabled on Home (Stock Out, Planning, and Adjustment are hidden). Tap Stock In to verify access.`,
        act: ["click"], done: { route: "/stock-in" } },
      { target: "mobile-back", text: "The Stock In scanner opens for this role. Tap Back to return to Home.",
        act: ["click"], done: { route: "/home" } },
      { target: "mobile-tab-profile", text: "Tap Profile to confirm the active scanner account and role permissions.",
        act: ["click"], done: { route: "/profile" } },
    ],
  },
];
