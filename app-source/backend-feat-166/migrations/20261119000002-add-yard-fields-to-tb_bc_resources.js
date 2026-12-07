"use strict";

// Yard foundation: tb_bc_resources. Migration execution remains owner-controlled.
module.exports = {
    /** Add optional Yard membership and a version for Resource availability changes. */
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("tb_bc_resources", "YardCandidateId", {
            type: Sequelize.CHAR(36),
            allowNull: true,
            defaultValue: null,
            references: {
                model: "tb_yard_candidate",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "RESTRICT",
            comment: "FK to Yard candidate; null for non-Yard Resources",
        });
        await queryInterface.addColumn(
            "tb_bc_resources",
            "availabilityVersion",
            {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
                comment: "Source availability transition version",
            },
        );
    },

    /** Remove the availability version and the candidate reference from Resources. */
    async down(queryInterface) {
        await queryInterface.removeColumn("tb_bc_resources", "YardCandidateId");
        await queryInterface.removeColumn(
            "tb_bc_resources",
            "availabilityVersion",
        );
    },
};
