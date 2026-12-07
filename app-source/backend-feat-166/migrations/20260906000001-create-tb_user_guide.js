'use strict'

/**
 * Migration: Create tb_user_guide table
 * Purpose: Store admin user guides with optional PDF and video uploads
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_user_guide', {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: 'Primary key (UUID v7)',
            },
            title: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: 'User guide title',
            },
            description: {
                type: Sequelize.STRING(500),
                allowNull: false,
                comment: 'User guide description',
            },
            PdfUploadId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                references: {
                    model: 'tb_upload',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
                comment: 'Optional FK to the public PDF upload',
            },
            VideoUploadId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                references: {
                    model: 'tb_upload',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
                comment: 'Optional FK to the public MP4 upload',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Record last update timestamp',
            },
        })

        await queryInterface.addIndex('tb_user_guide', ['PdfUploadId'], {
            unique: true,
            name: 'idx_user_guide_pdf_upload_unique',
        })
        await queryInterface.addIndex('tb_user_guide', ['VideoUploadId'], {
            unique: true,
            name: 'idx_user_guide_video_upload_unique',
        })
        await queryInterface.addIndex('tb_user_guide', ['updatedAt', 'id'], {
            name: 'idx_user_guide_updated_id',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_user_guide')
    },
}
