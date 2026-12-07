import { type SVGProps } from "react";
import { cn } from "~/lib/utils";

const ProfileIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
      className={cn("size-6", props.className)}
    >
      <path
        d="M17.567 7.15v5.7c0 .933-.5 1.8-1.308 2.274l-4.95 2.859a2.636 2.636 0 0 1-2.625 0l-4.95-2.859a2.625 2.625 0 0 1-1.308-2.275v-5.7c0-.933.5-1.8 1.308-2.275l4.95-2.858a2.636 2.636 0 0 1 2.625 0l4.95 2.858a2.635 2.635 0 0 1 1.308 2.275Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 9.167a1.942 1.942 0 1 0 0-3.884 1.942 1.942 0 0 0 0 3.884ZM13.335 13.883c0-1.5-1.492-2.717-3.334-2.717-1.841 0-3.333 1.217-3.333 2.717"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default ProfileIcon;
