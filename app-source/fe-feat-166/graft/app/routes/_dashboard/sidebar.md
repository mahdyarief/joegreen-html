# app/routes/_dashboard/sidebar.tsx

- MenuItem · type · L36-L36 — type MenuItem = Required<MenuProps>["items"][number];
- AppMenuItem · type · L38-L41 — type AppMenuItem = MenuItem & { permission?: Permission; children?: AppMenuItem[]; };
- getItem · function · L43-L58 — function getItem( label: React.ReactNode, key: string, permission?: Permission, icon?: React.ReactNode, children?: AppMenuItem[], ): AppMenuItem
- filterMenuByPermission · function · L60-L85 — function filterMenuByPermission( items: AppMenuItem[], has: (p: Permission) => boolean, ): MenuItem[]
- filterMenuByHiddenKeys · function · L88-L107 — function filterMenuByHiddenKeys( items: AppMenuItem[], hiddenKeys: Set<string>, ): AppMenuItem[]
- getMenuKeys · function · L307-L351 — getMenuKeys = ( menus: MenuItem[], pathname: string, ): { selectedKeys: string[]; openKeys: string[] }
- extractKeys · function · L314-L339 — extractKeys = (items: MenuItem[], parentKey?: string)
- useMenus · function · L353-L370 — function useMenus()
- Sidebar · function · L372-L422 — Sidebar = ({ collapsed }: { collapsed: boolean })
