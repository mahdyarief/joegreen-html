import { Layout } from "antd";
import { useState } from "react";
import { Outlet } from "react-router";
import RequireAuth from "~/components/require-auth";
import ProjectProvider from "~/providers/project-provider";
import DashboardHeader from "~/routes/_dashboard/header";
import Sidebar from "~/routes/_dashboard/sidebar";

export const SIDEBAR_WIDTH = 275;
const { Content } = Layout;

const DashboardLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <RequireAuth>
      <ProjectProvider>
        <Layout style={{ minHeight: "100svh", background: "#fff" }}>
          <Sidebar collapsed={collapsed} />
          <Layout style={{ paddingLeft: collapsed ? 80 : SIDEBAR_WIDTH + 16 }}>
            <DashboardHeader
              collapsed={collapsed}
              onClickCollapsed={setCollapsed}
            />
            <Content>{<Outlet />}</Content>
          </Layout>
        </Layout>
      </ProjectProvider>
    </RequireAuth>
  );
};

export default DashboardLayout;
