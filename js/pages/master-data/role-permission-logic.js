const segment = value => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "node";
export function buildPermissionTree(permissions) {
  const roots = [];
  for (const p of permissions) {
    const path = p.path?.length ? p.path : ["Ungrouped"];
    let level = roots, parent = "", cursor;
    for (const label of path) {
      const key = parent ? `${parent}.${segment(label)}` : segment(label);
      cursor = level.find(n => n.key === key);
      if (!cursor) { cursor = { key, label, children: [], permissions: [] }; level.push(cursor); }
      level = cursor.children; parent = key;
    }
    cursor.permissions.push({ id: p.id, code: p.code, label: p.name, description: p.description ?? null, implies: p.implies ?? [] });
  }
  return roots;
}
export const leafIds = node => [...(node.permissions ?? []).map(p => p.id), ...(node.children ?? []).flatMap(leafIds)];
export function nodeState(node, checked) { const ids = leafIds(node), n = ids.filter(id => checked.has(id)).length; return n === 0 ? "unchecked" : n === ids.length ? "checked" : "indeterminate"; }
export function toggle(node, checked, on) { leafIds(node).forEach(id => on ? checked.add(id) : checked.delete(id)); }
export function collectImpliedPermissionCodes(codes, permissions) {
  const result = new Set(codes), byCode = new Map(permissions.map(p => [p.code, p]));
  for (const code of result) for (const implied of byCode.get(code)?.implies ?? []) result.add(implied);
  return [...result];
}
