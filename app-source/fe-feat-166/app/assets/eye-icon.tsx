import { type SVGProps } from "react";
import { cn } from "~/lib/utils";

const EyeIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      viewBox="0 0 17 17"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
      className={cn("size-6", props.className)}
    >
      <path
        d="M14.755 6.355c-1.604-2.52-3.952-3.972-6.424-3.972-1.236 0-2.437.36-3.535 1.035-1.097.68-2.083 1.673-2.888 2.937-.695 1.09-.695 2.861 0 3.951 1.604 2.528 3.95 3.973 6.423 3.973 1.236 0 2.438-.361 3.535-1.035 1.097-.68 2.083-1.674 2.889-2.938.694-1.083.694-2.86 0-3.951ZM8.33 11.14a2.802 2.802 0 0 1-2.805-2.806A2.802 2.802 0 0 1 8.33 5.53a2.802 2.802 0 0 1 2.806 2.805A2.802 2.802 0 0 1 8.33 11.14Z"
        fill="currentColor"
      />
      <path
        d="M8.33 6.348a1.983 1.983 0 0 0 0 3.965c1.091 0 1.987-.889 1.987-1.98 0-1.09-.896-1.985-1.986-1.985Z"
        fill="currentColor"
      />
    </svg>
  );
};

export default EyeIcon;
