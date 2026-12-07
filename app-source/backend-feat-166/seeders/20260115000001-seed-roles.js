'use strict';

// Import from compiled TypeScript (single source of truth)
// Note: Run `yarn build` before `yarn db:seed:all`
// const { ROLE_ID, ROLE_NAME } = require('../dist/constants/AppConstants');

// Keep in sync with src/constants/AppConstants.ts
// kebutuhan testing aja
const ROLE_ID = {
    ADMIN: '019bc01c-0bcc-744f-83e0-5643f68d4380',
    CUSTOMER_CREATOR: '019bc01c-0bd3-734b-954f-f1c82c5b73bf',
    CUSTOMER_APPROVER: '019bc01c-0bd4-744f-8a5f-51ff05f533c3',
};

const ROLE_NAME = {
    ADMIN: 'Admin',
    CUSTOMER_CREATOR: 'Customer Creator',
    CUSTOMER_APPROVER: 'Customer Approver',
};

/**
 * Seeder: Seed default roles
 * Uses fixed UUIDs from src/constants/AppConstants.ts
 */
module.exports = {
    async up(queryInterface) {
        const now = new Date();

        await queryInterface.bulkInsert('tb_role', [
            {
                id: ROLE_ID.ADMIN,
                name: ROLE_NAME.ADMIN,
                roleType: 'INTERNAL',
                createdAt: now,
                updatedAt: null,
            },
            {
                id: ROLE_ID.CUSTOMER_CREATOR,
                name: ROLE_NAME.CUSTOMER_CREATOR,
                roleType: 'EXTERNAL',
                createdAt: now,
                updatedAt: null,
            },
            {
                id: ROLE_ID.CUSTOMER_APPROVER,
                name: ROLE_NAME.CUSTOMER_APPROVER,
                roleType: 'EXTERNAL',
                createdAt: now,
                updatedAt: null,
            },
        ]);
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('tb_role', {
            id: [
                ROLE_ID.ADMIN,
                ROLE_ID.CUSTOMER_CREATOR,
                ROLE_ID.CUSTOMER_APPROVER,
            ],
        });
    },
};
