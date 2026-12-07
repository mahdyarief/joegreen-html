import { describe, expect, it } from 'vitest'
import { buildPermissionTree } from '../../../../src/helpers/PermissionTreeHelper'

interface TreeNode {
    key: string
    label: string
    children?: TreeNode[]
    permissions?: Array<{ code: string; description?: string | null; implies?: string[] }>
}

describe('PermissionTreeHelper', () => {
    it('should build hierarchical tree from path and keep permission leaves', () => {
        const result = buildPermissionTree([
            {
                id: 'p1',
                code: 'master.truck.read',
                name: 'Read Truck',
                description: 'Can view truck',
                path: ['Master Data', 'Truck'],
                implies: [],
            },
            {
                id: 'p2',
                code: 'master.truck.update',
                name: 'Update Truck',
                description: 'Can update truck',
                path: ['Master Data', 'Truck'],
                implies: ['master.truck.read'],
            },
            {
                id: 'p3',
                code: 'reports.volume.read',
                name: 'Read Volume',
                description: 'Can view volume report',
                path: ['Reports', 'Volume', 'Monthly'],
                implies: [],
            },
        ])

        expect(result).toHaveLength(2)

        const tree = result as TreeNode[]
        const masterData = tree.find((r) => r.label === 'Master Data')
        expect(masterData).toBeTruthy()
        expect(masterData?.key).toBe('master_data')
        expect(masterData?.children).toHaveLength(1)
        expect(masterData?.children?.[0].key).toBe('master_data.truck')
        expect(masterData?.children?.[0].label).toBe('Truck')
        expect(masterData?.children?.[0].permissions).toHaveLength(2)
        expect(masterData?.children?.[0].permissions?.[1].implies).toEqual(['master.truck.read'])

        const reports = tree.find((r) => r.label === 'Reports')
        expect(reports?.children?.[0].label).toBe('Volume')
        expect(reports?.children?.[0].children?.[0].label).toBe('Monthly')
        expect(reports?.children?.[0].children?.[0].permissions?.[0].code).toBe('reports.volume.read')
    })

    it('should put empty path permissions under Ungrouped', () => {
        const result = buildPermissionTree([
            {
                id: 'p1',
                code: 'misc.read',
                name: 'Read Misc',
                description: null,
                path: [],
                implies: [],
            },
        ])

        const tree = result as TreeNode[]
        expect(tree).toHaveLength(1)
        expect(tree[0].key).toBe('ungrouped')
        expect(tree[0].label).toBe('Ungrouped')
        expect(tree[0].permissions).toHaveLength(1)
        expect(tree[0].permissions?.[0].code).toBe('misc.read')
    })

    it('should omit description when includeDescription is false', () => {
        const result = buildPermissionTree(
            [
                {
                    id: 'p1',
                    code: 'master.product.read',
                    name: 'Read Product',
                    description: 'Can view product',
                    path: ['Master Data', 'Product'],
                    implies: [],
                },
            ],
            false
        )

        const tree = result as TreeNode[]
        const permission = tree[0].children?.[0].permissions?.[0]
        expect(permission).toBeTruthy()
        if (!permission) return
        expect(permission.code).toBe('master.product.read')
        expect('description' in permission).toBe(false)
        expect(permission.implies).toEqual([])
    })
})
