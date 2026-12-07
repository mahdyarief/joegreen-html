import { type ReactNode, isValidElement, cloneElement } from "react";
import { Permission, usePermission } from "~/lib/permission";

type CanProps = {
  permission: Permission | Permission[];
  mode?: "all" | "any";
  not?: boolean;
  fallback?: ReactNode;
  disabled?: boolean;
  children: ReactNode | ((allowed: boolean) => ReactNode);
};

export function Can({
  permission,
  mode = "all",
  not = false,
  fallback = null,
  disabled = false,
  children,
}: CanProps) {
  const { has, hasAll, hasAny } = usePermission();

  let allowed = false;

  if (Array.isArray(permission)) {
    allowed = mode === "all" ? hasAll(permission) : hasAny(permission);
  } else {
    allowed = has(permission);
  }

  if (not) {
    allowed = !allowed;
  }

  // ✅ Render prop pattern
  if (typeof children === "function") {
    return <>{children(allowed)}</>;
  }

  // ❌ Not allowed
  if (!allowed) {
    if (disabled && isValidElement(children)) {
      return cloneElement(children as any, {
        disabled: true,
        "aria-disabled": true,
      });
    }

    return <>{fallback}</>;
  }

  return <>{children}</>;
}
