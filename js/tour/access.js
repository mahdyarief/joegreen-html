// Journey 3 · Access: create an Internal role with Stock In permission on Web, then open Mobile Scanner as that role.
import { delivery, setupDelivery } from "./order-to-delivery-setup.js";
import { roles } from "../mock/roles.js";

// Staging tb_role names and IDs, including the two spaces in Marketing Admin.
const plannerId = "019d4247-8568-729e-88de-1d29fed00052";
const inbox = text => [{ route: "/notifications", target: "notification-inbox", text }];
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
  {
    id: "notification-settings", no: "3.3", title: "Choose order alerts by role", persona: "Admin", role: "Admin", app: "Web",
    goal: "Mute admin approval alerts for Production Planning while keeping order permissions.",
    next: "notification-planner", handoff: () => ({ configured: true }),
    steps: [
      { route: "/master-data/role-management", target: "role-notifications", text: "Open Notification Settings to review the preselected alerts.",
        act: ["click"], done: { route: "/master-data/role-management/notifications" } },
      { target: "notify-" + plannerId + "-ORDER_SENT", text: "Clear Admin approval for Production Planning. Marketing Admin and Admin stay subscribed.",
        act: ["check"], done: { input: true } },
      { target: "notification-save", text: "Save the change before the customer submits another order.",
        act: ["click"], done: { event: "notifications:saved" } },
    ],
  },
  {
    id: "notification-planner", no: "3.4", title: "Check the planner inbox", persona: "Planner", role: "Production Planning", app: "Web",
    goal: "See what happens after the customer approves a new order.",
    next: "notification-marketing", handoff: () => ({ orderId: delivery.orderId }),
    async setup(context) {
      // Mock only: standalone start reproduces the choice made in 3.3.
      if (!context.handoff?.configured) roles.find(role => role.id === plannerId).mutedNotifications = ["ORDER_SENT"];
      await setupDelivery("sent")(context);
    },
    steps: inbox("The new approval request is muted for Production Planning. Earlier alerts remain in this inbox."),
  },
  {
    id: "notification-marketing", no: "3.5", title: "Review Marketing alerts", persona: "Marketing Admin", role: "Marketing  Admin", app: "Web",
    goal: "Review the new approval request in the Marketing Admin inbox.",
    next: "notification-admin", handoff: () => ({ orderId: delivery.orderId }),
    setup: setupDelivery("sent"),
    steps: inbox("Marketing Admin still receives the new request. Check the order number at the top before switching to Admin."),
  },
  {
    id: "notification-admin", no: "3.6", title: "Review the Admin inbox", persona: "Admin", role: "Admin", app: "Web",
    goal: "Check the order awaiting admin approval.",
    setup: setupDelivery("sent"),
    steps: inbox("Admin receives a separate copy of the approval request. Each recipient has their own read status."),
  },
  {
    id: "notification-customer", no: "3.7", title: "Review customer approval", persona: "Customer Approver", role: "Customer Approver", app: "Web",
    goal: "See a newly created order for the active project before admin review.",
    setup: setupDelivery("created"),
    steps: inbox("The Customer Creator submitted an order for this project. Customer approval comes before the internal approval request."),
  },
];
