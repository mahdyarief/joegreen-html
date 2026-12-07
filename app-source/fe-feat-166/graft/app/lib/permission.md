# app/lib/permission.tsx

- Permission · type · L120-L120 — type Permission = (typeof Permission)[keyof typeof Permission];
- usePermission · function · L122-L143 — function usePermission()
- has · function · L130-L132 — function has(permission: Permission)
- hasAll · function · L134-L136 — function hasAll(permissions: Permission[])
- hasAny · function · L138-L140 — function hasAny(permissions: Permission[])
- withPermission · function · L145-L165 — function withPermission<T extends object>( Component: React.ComponentType<T>, ...permissions: Permission[] )
- WrappedComponent · function · L149-L162 — WrappedComponent = (props: T)
