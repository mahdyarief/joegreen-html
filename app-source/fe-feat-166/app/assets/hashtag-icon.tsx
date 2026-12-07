import { type SVGProps } from "react";

const HashtagIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      className="size-6"
      {...props}
    >
      <path
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        d="M10 3 8 21M16 3l-2 18M3.5 9h18M2.5 15h18"
      />
    </svg>
  );
};

export default HashtagIcon;
