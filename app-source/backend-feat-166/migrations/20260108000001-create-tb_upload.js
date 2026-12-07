'use strict';

/**
 * Migration: Create tb_upload table
 * Purpose: Track file uploads with presigned URL pattern
 * Supports GCS and S3 object storage
 * 
 * Notes:
 * - AccountId has no FK constraint for flexibility (can be added later)
 * - objectKey is naturally unique due to UUID7 in path (e.g., permanent/orders/{uuid7}/{uuid7}.pdf)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_upload', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            objectKey: {
                type: Sequelize.STRING(255),
                allowNull: false,
                comment: 'Object path in storage - naturally unique due to UUID7 in path',
            },
            originalName: {
                type: Sequelize.STRING(255),
                allowNull: false,
                comment: 'Original filename from user (for display/download)',
            },
            bucket: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Storage bucket name',
            },
            contentType: {
                type: Sequelize.STRING(127),
                allowNull: false,
                comment: 'MIME type (e.g., application/pdf, image/jpeg)',
            },
            isPublic: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
                comment: 'True = public access, False = signed URL required',
            },
            status: {
                type: Sequelize.ENUM('PENDING', 'CONFIRMED', 'DELETED'),
                allowNull: false,
                defaultValue: 'PENDING',
                comment: 'Upload status: PENDING (uploaded), CONFIRMED (in use), DELETED (soft deleted)',
            },
            AccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: 'Account ID who uploaded (FK to tb_account if needed)',
                // references: {
                //     model: 'tb_account',
                //     key: 'id',
                // },
                // onUpdate: 'CASCADE',
                // onDelete: 'RESTRICT',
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
            deletedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Soft delete timestamp (for cleanup job)',
            },
        });

        // Index for cleanup job (find deleted files)
        await queryInterface.addIndex('tb_upload', ['status', 'deletedAt'], {
            name: 'idx_upload_status_deleted',
        });

        // Index for finding uploads by account
        await queryInterface.addIndex('tb_upload', ['AccountId'], {
            name: 'idx_upload_account_id',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_upload');
    },
};
