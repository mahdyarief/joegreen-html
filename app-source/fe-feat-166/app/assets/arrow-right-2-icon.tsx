import { type SVGProps } from "react";

const ArrowRight2Icon = (props: SVGProps<SVGSVGElement>) => {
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
        strokeMiterlimit={10}
        strokeWidth="1.5"
        d="M14.43 5.93 20.5 12l-6.07 6.07M3.5 12h16.83"
      />
    </svg>
  );
};

export default ArrowRight2Icon;
