import { Outlet } from "react-router";

/** Shared route shell; demo state is owned by the standalone store hook. */
export default function YardDemoLayout() {
  return <Outlet />;
}
