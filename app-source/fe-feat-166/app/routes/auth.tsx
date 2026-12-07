import { href, Link, Outlet, redirect } from "react-router";
import { getUser } from "~/providers/auth-provider";

export async function clientLoader() {
  const user = getUser();
  if (user) {
    if (user?.permissionType === "INTERNAL") {
      throw redirect(href("/orders/order-list-and-tracking"));
    } else {
      throw redirect(href("/projects/order-history"));
    }
  }
}

const AuthLayout = () => {
  return (
    <div className="bg-neutral-100">
      <div className="grid grid-cols-2 gap-4 max-w-desktop mx-auto bg-white h-svh p-3">
        <div className="space-y-24 mx-auto px-16 py-10">
          <Link to={href("/auth")} className="inline-block">
            <img src="/logo.png" alt="logo" className="h-16 w-auto" />
          </Link>
          <Outlet />
        </div>
        <div className="rounded-xl overflow-hidden">
          <img
            src="/auth.jpeg"
            alt="Auth Illustration"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
