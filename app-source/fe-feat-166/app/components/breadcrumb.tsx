import { Breadcrumb as AntdBreadcrumb } from "antd";
import type {
  BreadcrumbItemType,
  BreadcrumbProps,
  BreadcrumbSeparatorType,
} from "antd/es/breadcrumb/Breadcrumb";
import { Link } from "react-router";
import ArrowRightIcon from "~/assets/arrow-right-icon";

const renderBreadcrumbItem = (
  last: boolean,
  route: Partial<BreadcrumbItemType & BreadcrumbSeparatorType>
) =>
  last || !route.href ? (
    <span className="font-medium">{route.title}</span>
  ) : (
    <Link to={route.href} className="font-medium">
      {route.title}
    </Link>
  );

const Breadcrumb = (props: BreadcrumbProps) => {
  return (
    <div className="section py-3 border-b bg-white">
      <AntdBreadcrumb
        separator={
          <div className="p-1 bg-filled rounded-sm flex items-center justify-center">
            <ArrowRightIcon className="size-3 text-neutral-90" />
          </div>
        }
        itemRender={(route, _, items) => {
          const last = items.indexOf(route) === items.length - 1;
          return renderBreadcrumbItem(last, route);
        }}
        {...props}
      />
    </div>
  );
};

export default Breadcrumb;
