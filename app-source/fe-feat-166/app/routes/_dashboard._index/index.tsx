import type { SubMenuType } from "antd/es/menu/interface";
import { href, Navigate } from "react-router";
import { useMenus } from "~/routes/_dashboard/sidebar";

const Index = () => {
  const menus = useMenus();
  if (!menus || menus.length === 0) {
    return <Navigate to={href("/403")} replace />;
  }

  const firstMenu = menus[0] as SubMenuType;
  const firstChildKey = firstMenu?.children?.[0]?.key as string | undefined;

  if (!firstChildKey) {
    return <Navigate to={href("/403")} replace />;
  }

  return <Navigate to={firstChildKey} replace />;
};

export default Index;
