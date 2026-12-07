import { type SVGProps } from "react";
import { cn } from "~/lib/utils";

const OrderHistoryIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
      className={cn("size-6", props.className)}
    >
      <path
        d="m2.645 6.2 7.358 4.257 7.308-4.233M10 18.008v-7.559"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m8.275 2.066-4.45 2.475c-1.008.558-1.833 1.958-1.833 3.108v4.709c0 1.15.825 2.55 1.834 3.108l4.45 2.475c.95.525 2.508.525 3.458 0l4.45-2.475c1.008-.558 1.833-1.958 1.833-3.108V7.649c0-1.15-.825-2.55-1.833-3.108l-4.45-2.475c-.959-.533-2.508-.533-3.459 0Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.166 11.033v-3.05L6.258 3.416"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default OrderHistoryIcon;
