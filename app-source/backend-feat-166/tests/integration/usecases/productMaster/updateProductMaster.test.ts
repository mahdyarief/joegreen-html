/**
 * UpdateProductMaster Integration Tests
 * Tests for update rules: category immutable, dimension locking, INACTIVE read-only
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { createProductMasterUseCase, updateProductMasterUseCase, getProductMasterUseCase } from '../../../../src/usecases/productMaster'
import { ITEM } from '../../../../src/constants/AppConstants'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestPendingUploadWithFile } from '../../../fixtures'

describe('UpdateProductMaster', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_product_master', 'tb_sequence', 'tb_upload')
    })

    // Helper to create a DRAFT panel for testing
    const createDraftPanel = async () => {
        const { v7: uuidv7 } = await import('uuid')
        const suffix = uuidv7()
        const upload = await createTestPendingUploadWithFile('test-account-id', {
            objectKey: `temp/products/image/panel-${suffix}.jpg`,
            contentType: 'image/jpeg',
            isPublic: true,
        })
        const result = await createProductMasterUseCase.execute({
            category: 'PANEL',
            name: 'Test Panel',
            panelType: 'XS',
            thicknessMm: 100,
            diameterMm: 64,
            hollowCount: 7,
            widthMm: 600,
            wireType: 'NON_WIRE',
            wiredCode: '00',
            dryWeightPerM2: 10,
            lengthStepMm: 50,
            minLengthMm: 500,
            maxLengthMm: 3000,
            unitOfMeasure: 'PC',
            ImageUploadId: upload.id,
        })
        return { ...result, ImageUploadId: upload.id }
    }

    const createDraftAccessory = async () => {
        const { v7: uuidv7 } = await import('uuid')
        const suffix = uuidv7()
        const upload = await createTestPendingUploadWithFile('test-account-id', {
            objectKey: `temp/products/image/accessory-${suffix}.jpg`,
            contentType: 'image/jpeg',
            isPublic: true,
        })
        const result = await createProductMasterUseCase.execute({
            category: 'ACCESSORY',
            name: 'Test Accessory',
            displaySpecification: 'Original Spec',
            unitOfMeasure: 'PCS',
            unitWeightKg: 0.5,
            ImageUploadId: upload.id,
        })
        return { ...result, ImageUploadId: upload.id }
    }

    const markProductAsBcLinked = async (id: string, externalKey: string) => {
        const { ProductMaster } = (global as any).DB_PRIMARY
        await ProductMaster.update(
            { externalKey },
            { where: { id } }
        )
    }

    // ============================================
    // BASIC UPDATE
    // ============================================
    describe('Basic Update', () => {
        // Mirrors the create-side guard: the length range must stay inside what the
        // item code can encode, otherwise an admin could widen it after the fact.
        it('should reject a max length above the item code ceiling', async () => {
            const panel = await createDraftPanel()

            await expect(
                updateProductMasterUseCase.execute(panel.id, {
                    maxLengthMm: ITEM.MAX_PANEL_LENGTH_MM + 1,
                })
            ).rejects.toThrow()
        })

        it('should update name for PANEL', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                name: 'Updated Panel Name',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.name).toBe('Updated Panel Name')
            expect(updated.ImageUploadId).toBe(panel.ImageUploadId)
        })

        it('should update name for ACCESSORY', async () => {
            const accessory = await createDraftAccessory()

            await updateProductMasterUseCase.execute(accessory.id, {
                name: 'Updated Accessory Name',
            })

            const updated = await getProductMasterUseCase.execute(accessory.id)
            expect(updated.name).toBe('Updated Accessory Name')
            expect(updated.ImageUploadId).toBe(accessory.ImageUploadId)
        })

        it('should update notes', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                notes: 'New notes here',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.notes).toBe('New notes here')
        })

        it('should update description for PANEL', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                description: 'Updated panel description',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.description).toBe('Updated panel description')
        })

        it('should update description for ACCESSORY', async () => {
            const accessory = await createDraftAccessory()

            await updateProductMasterUseCase.execute(accessory.id, {
                description: 'Updated accessory description',
            })

            const updated = await getProductMasterUseCase.execute(accessory.id)
            expect(updated.description).toBe('Updated accessory description')
        })

        it('should keep existing image when ImageUploadId is omitted', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                name: 'Updated Without Image Field',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.name).toBe('Updated Without Image Field')
            expect(updated.ImageUploadId).toBe(panel.ImageUploadId)
        })

        it('should keep existing image when ImageUploadId is unchanged', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                ImageUploadId: panel.ImageUploadId,
                notes: 'No image change',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.notes).toBe('No image change')
            expect(updated.ImageUploadId).toBe(panel.ImageUploadId)
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                updateProductMasterUseCase.execute('non-existent-id', { name: 'Test' })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // STATUS CHANGES
    // ============================================
    describe('Status Changes', () => {
        it('should update status from DRAFT to PUBLISHED', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                status: 'PUBLISHED',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.status).toBe('PUBLISHED')
            expect(updated.everPublished).toBe(true)
        })

        it('should set everPublished=true on first publish', async () => {
            const panel = await createDraftPanel()

            const before = await getProductMasterUseCase.execute(panel.id)
            expect(before.everPublished).toBe(false)

            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            const after = await getProductMasterUseCase.execute(panel.id)
            expect(after.everPublished).toBe(true)
        })

        it('should keep everPublished=true after unpublish and republish', async () => {
            const panel = await createDraftPanel()

            // First publish
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            // Change to INACTIVE
            await updateProductMasterUseCase.execute(panel.id, { status: 'INACTIVE' })
            const inactive = await getProductMasterUseCase.execute(panel.id)
            expect(inactive.status).toBe('INACTIVE')
            expect(inactive.everPublished).toBe(true) // Still true
        })
    })

    // ============================================
    // DIMENSION FIELDS LOCKING (PANEL)
    // ============================================
    describe('Dimension Fields Locking', () => {
        it('should allow dimension update when DRAFT and never published', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                thicknessMm: 150,
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.thicknessMm).toBe(150)
            expect(updated.ImageUploadId).toBe(panel.ImageUploadId)
        })

        it('should regenerate code when dimension changes', async () => {
            const panel = await createDraftPanel()
            const originalCode = panel.code

            await updateProductMasterUseCase.execute(panel.id, {
                thicknessMm: 200,
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.code).not.toBe(originalCode)
            expect(updated.code).toContain('200') // New thickness in code
        })

        it('should regenerate code when draft panel changes to a special panel type', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                panelType: 'XS_L_SHAPE',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.panelType).toBe('XS_L_SHAPE')
            expect(updated.code).toBe('PL1006407600XXXXN00')
        })

        it('should regenerate displaySpecification when dimension changes', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                thicknessMm: 200,
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.displaySpecification).toContain('200')
        })

        it('should reject dimension update after publish (everPublished=true)', async () => {
            const panel = await createDraftPanel()

            // Publish first
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            // Try to update dimension - should fail
            await expect(
                updateProductMasterUseCase.execute(panel.id, { thicknessMm: 200 })
            ).rejects.toThrow()
        })

        it('should allow dimension fields after publish only when values are unchanged', async () => {
            const panel = await createDraftPanel()
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            const sameDimensionPayload = {
                panelType: 'XS',
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE',
                wiredCode: '00',
            }

            await updateProductMasterUseCase.execute(panel.id, sameDimensionPayload)

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.panelType).toBe('XS')
            expect(updated.thicknessMm).toBe(100)
            expect(updated.diameterMm).toBe(64)
            expect(updated.hollowCount).toBe(7)
            expect(updated.widthMm).toBe(600)
            expect(updated.wireType).toBe('NON_WIRE')
            expect(updated.wiredCode).toBe('00')
        })

        it('should reject dimension changes after publish', async () => {
            const panel = await createDraftPanel()
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            const dimensionUpdates = [
                { panelType: 'X1' },
                { thicknessMm: 200 },
                { diameterMm: 80 },
                { hollowCount: 10 },
                { widthMm: 800 },
                { wireType: 'WIRED' },
                { wiredCode: '30' },
            ]

            for (const update of dimensionUpdates) {
                await expect(
                    updateProductMasterUseCase.execute(panel.id, update)
                ).rejects.toThrow()
            }
        })

        it('should allow non-dimension updates after publish', async () => {
            const panel = await createDraftPanel()
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            // Name and notes should still be editable
            await updateProductMasterUseCase.execute(panel.id, {
                name: 'Updated After Publish',
                notes: 'Can still update notes',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.name).toBe('Updated After Publish')
            expect(updated.notes).toBe('Can still update notes')
        })

        it('should allow description update after publish (not a dimension field)', async () => {
            const panel = await createDraftPanel()
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            // Description should still be editable after publish
            await updateProductMasterUseCase.execute(panel.id, {
                description: 'Updated description after publish',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.description).toBe('Updated description after publish')
        })
    })

    // ============================================
    // INACTIVE READ-ONLY
    // ============================================
    describe('INACTIVE Read-Only', () => {
        it('should only allow status update when INACTIVE', async () => {
            const panel = await createDraftPanel()

            // Publish then inactivate
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })
            await updateProductMasterUseCase.execute(panel.id, { status: 'INACTIVE' })

            // Reactivate should work
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.status).toBe('PUBLISHED')
        })

        it('should reject name update when INACTIVE', async () => {
            const panel = await createDraftPanel()
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })
            await updateProductMasterUseCase.execute(panel.id, { status: 'INACTIVE' })

            await expect(
                updateProductMasterUseCase.execute(panel.id, { name: 'New Name' })
            ).rejects.toThrow()
        })

        it('should reject notes update when INACTIVE', async () => {
            const panel = await createDraftPanel()
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })
            await updateProductMasterUseCase.execute(panel.id, { status: 'INACTIVE' })

            await expect(
                updateProductMasterUseCase.execute(panel.id, { notes: 'New Notes' })
            ).rejects.toThrow()
        })

        it('should reject description update when INACTIVE', async () => {
            const panel = await createDraftPanel()
            await updateProductMasterUseCase.execute(panel.id, { status: 'PUBLISHED' })
            await updateProductMasterUseCase.execute(panel.id, { status: 'INACTIVE' })

            await expect(
                updateProductMasterUseCase.execute(panel.id, { description: 'New Description' })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // ACCESSORY UPDATE
    // ============================================
    describe('ACCESSORY Update', () => {
        it('should update displaySpecification', async () => {
            const accessory = await createDraftAccessory()

            await updateProductMasterUseCase.execute(accessory.id, {
                displaySpecification: 'Updated Spec',
            })

            const updated = await getProductMasterUseCase.execute(accessory.id)
            expect(updated.displaySpecification).toBe('Updated Spec')
            expect(updated.ImageUploadId).toBe(accessory.ImageUploadId)
        })

        it('should update unitWeightKg', async () => {
            const accessory = await createDraftAccessory()

            await updateProductMasterUseCase.execute(accessory.id, {
                unitWeightKg: 1.25,
            })

            const updated = await getProductMasterUseCase.execute(accessory.id)
            expect(Number(updated.unitWeightKg)).toBe(1.25)
        })

        it('should remove image when ImageUploadId is null', async () => {
            const accessory = await createDraftAccessory()

            await updateProductMasterUseCase.execute(accessory.id, {
                ImageUploadId: null,
            })

            const updated = await getProductMasterUseCase.execute(accessory.id)
            const { Upload } = (global as any).DB_PRIMARY
            const oldUpload = await Upload.findByPk(accessory.ImageUploadId)

            expect(updated.ImageUploadId).toBeNull()
            expect(updated.ImageUpload).toBeNull()
            expect(oldUpload.status).toBe('DELETED')
        })

        it('should replace image when ImageUploadId is changed', async () => {
            const accessory = await createDraftAccessory()
            const replacementUpload = await createTestPendingUploadWithFile('test-account-id', {
                objectKey: 'temp/products/image/accessory-replacement.jpg',
                contentType: 'image/jpeg',
                isPublic: true,
            })

            await updateProductMasterUseCase.execute(accessory.id, {
                ImageUploadId: replacementUpload.id,
            })

            const updated = await getProductMasterUseCase.execute(accessory.id)
            const { Upload } = (global as any).DB_PRIMARY
            const oldUpload = await Upload.findByPk(accessory.ImageUploadId)
            const newUpload = await Upload.findByPk(replacementUpload.id)

            expect(updated.ImageUploadId).toBe(replacementUpload.id)
            expect(updated.ImageUpload?.id).toBe(replacementUpload.id)
            expect(oldUpload.status).toBe('DELETED')
            expect(newUpload.status).toBe('CONFIRMED')
        })
    })

    // ============================================
    // BC-LINKED PRODUCT MASTER UPDATE
    // ============================================
    describe('BC-linked Product Master Update', () => {
        it('should allow local-owned fields for BC-linked PANEL', async () => {
            const panel = await createDraftPanel()
            await markProductAsBcLinked(panel.id, 'BC:PRODUCT:PX1006407600XXXXN00')

            await updateProductMasterUseCase.execute(panel.id, {
                status: 'PUBLISHED',
                notes: 'Local admin note',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.status).toBe('PUBLISHED')
            expect(updated.notes).toBe('Local admin note')
        })

        it('should reject BC-owned field change for BC-linked PANEL', async () => {
            const panel = await createDraftPanel()
            await markProductAsBcLinked(panel.id, 'BC:PRODUCT:PX1006407600XXXXN00')

            await expect(
                updateProductMasterUseCase.execute(panel.id, {
                    name: 'Changed BC-owned panel name',
                })
            ).rejects.toThrow(/Business Central/i)
        })

        it('should allow unchanged locked field values for BC-linked PANEL full payloads', async () => {
            const panel = await createDraftPanel()
            await markProductAsBcLinked(panel.id, 'BC:PRODUCT:PX1006407600XXXXN00')

            await updateProductMasterUseCase.execute(panel.id, {
                name: 'Test Panel',
                panelType: 'XS',
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE',
                wiredCode: '00',
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                notes: 'Allowed alongside unchanged locked values',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.notes).toBe('Allowed alongside unchanged locked values')
        })

        it('should allow local-owned fields and UOM/weight for BC-linked ACCESSORY', async () => {
            const accessory = await createDraftAccessory()
            await markProductAsBcLinked(accessory.id, 'BC:PRODUCT:10000012')

            await updateProductMasterUseCase.execute(accessory.id, {
                status: 'PUBLISHED',
                notes: 'Accessory correction',
                unitOfMeasure: 'PC',
                unitWeightKg: 4.55,
            })

            const updated = await getProductMasterUseCase.execute(accessory.id)
            expect(updated.status).toBe('PUBLISHED')
            expect(updated.notes).toBe('Accessory correction')
            expect(updated.unitOfMeasure).toBe('PC')
            expect(Number(updated.unitWeightKg)).toBe(4.55)
        })

        it('should reject BC-owned field change for BC-linked ACCESSORY', async () => {
            const accessory = await createDraftAccessory()
            await markProductAsBcLinked(accessory.id, 'BC:PRODUCT:10000012')

            await expect(
                updateProductMasterUseCase.execute(accessory.id, {
                    displaySpecification: 'Changed BC-owned accessory display',
                })
            ).rejects.toThrow(/Business Central/i)
        })
    })

    // ============================================
    // WIRED CODE VALIDATION
    // ============================================
    describe('Wired Code Validation', () => {
        it('should default wiredCode to 00 when non-wired and wiredCode omitted', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                wireType: 'NON_WIRE_V',
                wiredCode: null,
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.wireType).toBe('NON_WIRE_V')
            expect(updated.wiredCode).toBe('00')
            expect(updated.displaySpecification).toContain('(NV)')
        })

        it('should reject wireType=WIRED with wiredCode=00', async () => {
            const panel = await createDraftPanel()

            await expect(
                updateProductMasterUseCase.execute(panel.id, {
                    wireType: 'WIRED',
                    wiredCode: '00',
                })
            ).rejects.toThrow()
        })

        it('should reject wireType=NON_WIRE with wiredCode=30', async () => {
            const panel = await createDraftPanel()

            await expect(
                updateProductMasterUseCase.execute(panel.id, {
                    wireType: 'NON_WIRE',
                    wiredCode: '30',
                })
            ).rejects.toThrow()
        })

        it('should allow valid wireType=WIRED with wiredCode=30', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                wireType: 'WIRED',
                wiredCode: '30',
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.wireType).toBe('WIRED')
            expect(updated.wiredCode).toBe('30')
            expect(updated.ImageUploadId).toBe(panel.ImageUploadId)
        })

        it.each([
            ['V_SHAPE', '54', '(V54)'],
            ['TWELVE', '45', '(T45)'],
            ['REAR', '60', '(F60)'],
        ] as const)('should allow valid pattern wireType=%s with wiredCode=%s', async (wireType, wiredCode, expectedSuffix) => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                wireType,
                wiredCode,
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.wireType).toBe(wireType)
            expect(updated.wiredCode).toBe(wiredCode)
            expect(updated.displaySpecification).toContain(expectedSuffix)
        })

        it('should default wiredCode to 00 for NON_WIRE_V_GROOVE when omitted', async () => {
            const panel = await createDraftPanel()

            await updateProductMasterUseCase.execute(panel.id, {
                wireType: 'NON_WIRE_V_GROOVE',
                wiredCode: null,
            })

            const updated = await getProductMasterUseCase.execute(panel.id)
            expect(updated.wireType).toBe('NON_WIRE_V_GROOVE')
            expect(updated.wiredCode).toBe('00')
            expect(updated.displaySpecification).toContain('(N0V)')
        })

        it('should reject pattern wireType with wiredCode=00', async () => {
            const panel = await createDraftPanel()

            await expect(
                updateProductMasterUseCase.execute(panel.id, {
                    wireType: 'V_SHAPE',
                    wiredCode: '00',
                })
            ).rejects.toThrow()
        })

        it('should reject fixed non-wire V-Groove with thickness wiredCode', async () => {
            const panel = await createDraftPanel()

            await expect(
                updateProductMasterUseCase.execute(panel.id, {
                    wireType: 'NON_WIRE_V_GROOVE',
                    wiredCode: '54',
                })
            ).rejects.toThrow()
        })
    })
})
