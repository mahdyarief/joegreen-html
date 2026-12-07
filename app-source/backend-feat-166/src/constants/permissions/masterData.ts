import { PERMISSION } from "../AppConstants";
import { createPermission, PermissionRegistryItem } from "./types";

export const MASTER_DATA_CODE = {
    YARD_CONFIGURATION: {
        READ: "master_data.yard_configuration.read",
        CREATE: "master_data.yard_configuration.create",
        UPDATE: "master_data.yard_configuration.update",
    },
    TRUCK: {
        READ: "master_data.truck.read",
        CREATE: "master_data.truck.create",
        UPDATE: "master_data.truck.update",
        DELETE: "master_data.truck.delete",
    },
    CUSTOMER: {
        READ: "master_data.customer.read",
        READ_PROJECTS: "master_data.customer.read_projects",
        READ_USERS: "master_data.customer.read_users",
        CREATE_USER: "master_data.customer.create_user",
        UPDATE_USER: "master_data.customer.update_user",
        CREATE: "master_data.customer.create",
        UPDATE: "master_data.customer.update",
        DELETE: "master_data.customer.delete",
    },
    PROJECT: {
        READ: "master_data.project.read",
        READ_CUSTOMER_USERS: "master_data.project.read_customer_users",
        CREATE: "master_data.project.create",
        UPDATE: "master_data.project.update",
        DELETE: "master_data.project.delete",
        ASSIGN_ACCOUNT: "master_data.project.assign_account",
        UNASSIGN_ACCOUNT: "master_data.project.unassign_account",
        READ_ALLOWED_PRODUCT: "master_data.project.read_allowed_product",
        MANAGE_ALLOWED_PRODUCT: "master_data.project.manage_allowed_product",
    },
    PRODUCT_MASTER: {
        READ: "master_data.product_master.read",
        CREATE: "master_data.product_master.create",
        UPDATE: "master_data.product_master.update",
        DELETE: "master_data.product_master.delete",
    },
    ACCOUNT: {
        READ: "master_data.account.read",
        CREATE: "master_data.account.create",
        UPDATE: "master_data.account.update",
        DELETE: "master_data.account.delete",
    },
    ROLE: {
        READ: "master_data.role.read",
        CREATE: "master_data.role.create",
        UPDATE: "master_data.role.update",
        DELETE: "master_data.role.delete",
    },
} as const;

export const MASTER_DATA_GROUPS = {
    YARD_CONFIGURATION: [
        createPermission({
            code: MASTER_DATA_CODE.YARD_CONFIGURATION.READ,
            name: "Read Yard Configuration",
            description: "View Yard configurations and Lane capacities.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Yard Configuration"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.YARD_CONFIGURATION.CREATE,
            name: "Create Yard Configuration",
            description: "Configure an available Yard and all eligible Lanes.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Yard Configuration"],
            implies: [MASTER_DATA_CODE.YARD_CONFIGURATION.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.YARD_CONFIGURATION.UPDATE,
            name: "Update Yard Configuration",
            description:
                "Update Yard name, business status and Lane capacities.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Yard Configuration"],
            implies: [MASTER_DATA_CODE.YARD_CONFIGURATION.READ],
        }),
    ],
    TRUCK: [
        createPermission({
            code: MASTER_DATA_CODE.TRUCK.READ,
            name: "Read Truck",
            description:
                "View truck records, including capacity, size, status, and truck image details.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Truck"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.TRUCK.CREATE,
            name: "Create Truck",
            description:
                "Create a new truck record for delivery planning and assignment.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Truck"],
            implies: [MASTER_DATA_CODE.TRUCK.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.TRUCK.UPDATE,
            name: "Update Truck",
            description:
                "Update truck details, including capacity, status, and assigned truck image.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Truck"],
            implies: [MASTER_DATA_CODE.TRUCK.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.TRUCK.DELETE,
            name: "Delete Truck",
            description:
                "Soft-delete truck records so they are hidden from active listings and can be restored later.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Truck"],
            implies: [MASTER_DATA_CODE.TRUCK.READ],
        }),
    ],
    CUSTOMER: [
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.READ,
            name: "Read Customer",
            description:
                "View customer company records, including profile, contact, project count, and account count.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.READ_PROJECTS,
            name: "Read Customer Projects",
            description: "View projects linked to the selected customer.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
            implies: [MASTER_DATA_CODE.CUSTOMER.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.READ_USERS,
            name: "Read Customer Users",
            description:
                "View customer user accounts linked to the selected customer.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
            implies: [MASTER_DATA_CODE.CUSTOMER.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.CREATE_USER,
            name: "Create Customer User",
            description:
                "Create a new customer user account for the selected customer.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
            implies: [MASTER_DATA_CODE.CUSTOMER.READ_USERS],
        }),
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.UPDATE_USER,
            name: "Update Customer User",
            description:
                "Update customer user account details for the selected customer.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
            implies: [MASTER_DATA_CODE.CUSTOMER.READ_USERS],
        }),
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.CREATE,
            name: "Create Customer",
            description:
                "Create a new customer company record with registration details for operations use.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
            implies: [MASTER_DATA_CODE.CUSTOMER.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.UPDATE,
            name: "Update Customer",
            description:
                "Update customer company details such as status, contacts, and address information.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
            implies: [MASTER_DATA_CODE.CUSTOMER.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.CUSTOMER.DELETE,
            name: "Delete Customer",
            description:
                "Soft-delete customer company records so they are hidden from active listings and can be restored later.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Customer"],
            implies: [MASTER_DATA_CODE.CUSTOMER.READ],
        }),
    ],
    PROJECT: [
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.READ,
            name: "Read Project",
            description:
                "View project records, including customer details, assigned accounts, and allowed product counts.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.READ_CUSTOMER_USERS,
            name: "Read Project Customer Users",
            description:
                "View customer user accounts available for assignment in the selected project.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
            implies: [MASTER_DATA_CODE.PROJECT.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.CREATE,
            name: "Create Project",
            description:
                "Create a new project under a selected customer for order operations.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
            implies: [MASTER_DATA_CODE.PROJECT.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.UPDATE,
            name: "Update Project",
            description:
                "Update project details such as name, status, address, and notes.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
            implies: [MASTER_DATA_CODE.PROJECT.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.DELETE,
            name: "Delete Project",
            description:
                "Soft-delete project records so they are hidden from active listings and can be restored later.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
            implies: [MASTER_DATA_CODE.PROJECT.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.ASSIGN_ACCOUNT,
            name: "Assign Project Accounts",
            description:
                "Assign customer user accounts to a project so they can work in that project scope.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
            implies: [
                MASTER_DATA_CODE.PROJECT.READ,
                MASTER_DATA_CODE.PROJECT.READ_CUSTOMER_USERS,
            ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.UNASSIGN_ACCOUNT,
            name: "Unassign Project Accounts",
            description:
                "Remove customer user accounts from a project when access is no longer needed.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
            implies: [
                MASTER_DATA_CODE.PROJECT.READ,
                MASTER_DATA_CODE.PROJECT.READ_CUSTOMER_USERS,
            ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.READ_ALLOWED_PRODUCT,
            name: "Read Allowed Products",
            description:
                "View the published products that are currently allowed for a project.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PROJECT.MANAGE_ALLOWED_PRODUCT,
            name: "Manage Allowed Products",
            description:
                "Add or remove published products from a project’s allowed product list.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Project"],
            implies: [MASTER_DATA_CODE.PROJECT.READ_ALLOWED_PRODUCT],
        }),
    ],
    PRODUCT_MASTER: [
        createPermission({
            code: MASTER_DATA_CODE.PRODUCT_MASTER.READ,
            name: "Read Product Master",
            description:
                "View product master records, including specifications, status, and product image details.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Product Master"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PRODUCT_MASTER.CREATE,
            name: "Create Product Master",
            description:
                "Create a new product master record for panel or accessory ordering.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Product Master"],
            implies: [MASTER_DATA_CODE.PRODUCT_MASTER.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PRODUCT_MASTER.UPDATE,
            name: "Update Product Master",
            description:
                "Update product master details based on product status and publishing rules.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Product Master"],
            implies: [MASTER_DATA_CODE.PRODUCT_MASTER.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.PRODUCT_MASTER.DELETE,
            name: "Delete Product Master",
            description:
                "Soft-delete product master records so they are hidden from active listings and can be restored later.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Product Master"],
            implies: [MASTER_DATA_CODE.PRODUCT_MASTER.READ],
        }),
    ],
    ACCOUNT: [
        createPermission({
            code: MASTER_DATA_CODE.ACCOUNT.READ,
            name: "Read Account",
            description:
                "View internal user accounts (staff), including role assignments and account status (active/inactive).",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "User Management"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.ACCOUNT.CREATE,
            name: "Create Account",
            description:
                "Create a new internal user account (staff) with the required role and account status.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "User Management"],
            implies: [MASTER_DATA_CODE.ACCOUNT.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.ACCOUNT.UPDATE,
            name: "Update Account",
            description:
                "Update internal user account details, role assignment, and account status (active/inactive).",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "User Management"],
            implies: [MASTER_DATA_CODE.ACCOUNT.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.ACCOUNT.DELETE,
            name: "Delete Account",
            description:
                "Soft-delete internal user accounts so they are hidden from active listings and can be restored later.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "User Management"],
            implies: [MASTER_DATA_CODE.ACCOUNT.READ],
        }),
    ],
    ROLE: [
        createPermission({
            code: MASTER_DATA_CODE.ROLE.READ,
            name: "Read Role",
            description:
                "View role definitions, including access type for internal users (staff) or external users (customers) and assigned permissions.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Role Management"],
        }),
        createPermission({
            code: MASTER_DATA_CODE.ROLE.CREATE,
            name: "Create Role",
            description:
                "Create a new role for internal users (staff) or external users (customers) with the required permissions.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Role Management"],
            implies: [MASTER_DATA_CODE.ROLE.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.ROLE.UPDATE,
            name: "Update Role",
            description:
                "Update role name or permission assignments for internal users (staff) or external users (customers).",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Role Management"],
            implies: [MASTER_DATA_CODE.ROLE.READ],
        }),
        createPermission({
            code: MASTER_DATA_CODE.ROLE.DELETE,
            name: "Delete Role",
            description:
                "Delete a role that is no longer used in access management.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Master Data", "Role Management"],
            implies: [MASTER_DATA_CODE.ROLE.READ],
        }),
    ],
} as const;

export const MASTER_DATA_PERMISSIONS: PermissionRegistryItem[] =
    Object.values(MASTER_DATA_GROUPS).flat();
