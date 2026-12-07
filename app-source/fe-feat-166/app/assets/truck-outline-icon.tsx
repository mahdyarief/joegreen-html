import { type SVGProps } from "react";
import { cn } from "~/lib/utils";

const TruckOutlineIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      viewBox="0 0 17 17"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
      className={cn("size-6", props.className)}
    >
      <path
        d="M11.25 1.5V9c0 .825-.675 1.5-1.5 1.5H1.5v-6a3 3 0 0 1 3-3h6.75Z"
        stroke="currentColor"
        strokeWidth="1.125"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 10.5v2.25A2.247 2.247 0 0 1 14.25 15h-.75c0-.825-.675-1.5-1.5-1.5s-1.5.675-1.5 1.5h-3c0-.825-.675-1.5-1.5-1.5s-1.5.675-1.5 1.5h-.75a2.247 2.247 0 0 1-2.25-2.25V10.5h8.25c.825 0 1.5-.675 1.5-1.5V3.75h1.38c.54 0 1.035.293 1.305.758l1.282 2.242h-.967a.752.752 0 0 0-.75.75v2.25c0 .412.338.75.75.75h2.25Z"
        stroke="currentColor"
        strokeWidth="1.125"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 16.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM12 16.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16.5 9v1.5h-2.25a.752.752 0 0 1-.75-.75V7.5c0-.412.338-.75.75-.75h.967L16.5 9Z"
        stroke="currentColor"
        strokeWidth="1.125"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default TruckOutlineIcon;
