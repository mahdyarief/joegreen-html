export const users = [
  {
    id: 1, email: "admin@joegreen.test", password: "password", fullName: "Admin Joe Green",
    roleName: "Super Admin", permissionType: "INTERNAL", avatar: "assets/default-avatar.png",
    company: "JOE Green", phone: "6221 5550 100", address: "Jl. Industri Hijau No. 8, Jakarta", postalCode: "13920", landmark: "Gate 2",
    permissions: ["*"],
  },
  {
    id: 2, email: "customer@joegreen.test", password: "password", fullName: "Budi Santoso",
    roleName: "Customer Admin", permissionType: "EXTERNAL", avatar: "assets/default-avatar.png",
    company: "PT Bangun Hijau", phone: "0812 3456 7890", address: "Jl. Sudirman Kav. 21, Jakarta", postalCode: "10220", landmark: "Tower B, Lt. 12",
    permissions: [
      "order.order.read_active_project", "order.order.create", "order.order.update_own", "order.order.approve_customer",
      "order.order.print_detail", "order.replacement_claim.read_active_project", "order.replacement_claim.create",
      "settings.user_guide.read",
    ],
    projectIds: [1, 2],
  },
];
