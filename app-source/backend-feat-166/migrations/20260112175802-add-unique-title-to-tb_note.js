'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        // Add unique index on title column
        await queryInterface.addIndex('tb_note', ['title'], {
            unique: true,
            name: 'idx_note_title_unique'
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.removeIndex('tb_note', 'idx_note_title_unique');
    }
};
