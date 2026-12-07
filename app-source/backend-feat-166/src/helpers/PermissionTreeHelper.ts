interface TreePermissionItem {
    id?: string
    code: string
    label: string
    description?: string | null
    implies?: string[]
}

interface PermissionInput {
    id?: string
    code: string
    name: string
    description?: string | null
    path: string[]
    implies?: string[]
}

interface TreeNode {
    key: string
    label: string
    children: TreeNode[]
    permissions: TreePermissionItem[]
}

/**
 * Create an empty tree node.
 *
 * @param label Node label.
 * @returns Empty tree node.
 */
const createNode = (key: string, label: string): TreeNode => ({
    key,
    label,
    children: [],
    permissions: [],
})

/**
 * Normalize label into a stable node key segment.
 *
 * @param value Raw label/path segment.
 * @returns Lowercase snake-like key segment.
 */
const toKeySegment = (value: string): string =>
    value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'node'

/**
 * Find existing child node by label, or create one if missing.
 *
 * @param parent Parent node.
 * @param label Child label.
 * @returns Existing or newly created child node.
 */
const getOrCreateChild = (parent: TreeNode, label: string): TreeNode => {
    const childKey = `${parent.key}.${toKeySegment(label)}`
    const existing = parent.children.find((c) => c.key === childKey)
    if (existing) return existing
    const node = createNode(childKey, label)
    parent.children.push(node)
    return node
}

/**
 * Recursively map internal node structure into API response shape.
 *
 * @param node Internal tree node.
 * @returns Serializable tree node for API response.
 */
const mapNode = (node: TreeNode): any => ({
    key: node.key,
    label: node.label,
    ...(node.children.length > 0 ? { children: node.children.map(mapNode) } : {}),
    ...(node.permissions.length > 0 ? { permissions: node.permissions } : {}),
})

/**
 * Build hierarchical permission tree from flat permission records.
 *
 * Input assumptions:
 * - `path` defines hierarchy levels (e.g., ['Master Data', 'Truck'])
 * - empty/invalid path will be grouped under `Ungrouped`
 *
 * @param permissions Flat permission records from DB/registry.
 * @param includeDescription Whether to include description in leaf permission nodes.
 * @param includeImplies Whether to include implied permission codes in leaf nodes.
 * @returns Tree structure consumable by FE for menu/checklist rendering.
 */
export const buildPermissionTree = (
    permissions: PermissionInput[],
    includeDescription: boolean = true,
    includeImplies: boolean = true
) => {
    const roots: TreeNode[] = []

    const getOrCreateRoot = (label: string): TreeNode => {
        const rootKey = toKeySegment(label)
        const existing = roots.find((r) => r.key === rootKey)
        if (existing) return existing
        const root = createNode(rootKey, label)
        roots.push(root)
        return root
    }

    for (const permission of permissions) {
        const path = Array.isArray(permission.path) && permission.path.length > 0
            ? permission.path
            : ['Ungrouped']

        let cursor = getOrCreateRoot(path[0])

        for (let i = 1; i < path.length; i++) {
            cursor = getOrCreateChild(cursor, path[i])
        }

        const item: TreePermissionItem = {
            ...(permission.id ? { id: permission.id } : {}),
            code: permission.code,
            label: permission.name,
            ...(includeDescription ? { description: permission.description ?? null } : {}),
            ...(includeImplies ? { implies: permission.implies || [] } : {}),
        }
        cursor.permissions.push(item)
    }

    return roots.map(mapNode)
}
