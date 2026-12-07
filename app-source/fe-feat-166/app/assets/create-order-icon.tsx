import { type SVGProps } from "react";
import { cn } from "~/lib/utils";

const CreateOrderIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
      className={cn("size-6", props.className)}
    >
      <path
        d="M19.167 15c0 .624-.175 1.216-.484 1.716-.175.3-.4.567-.658.783a3.254 3.254 0 0 1-2.192.834 3.285 3.285 0 0 1-2.525-1.175c-.016-.025-.041-.042-.058-.067a2.354 2.354 0 0 1-.267-.375 3.268 3.268 0 0 1-.483-1.717c0-1.05.483-1.991 1.25-2.6a3.335 3.335 0 0 1 2.083-.733c.834 0 1.584.3 2.167.808.1.075.192.167.275.259.55.6.892 1.391.892 2.266ZM17.073 14.984H14.59M15.832 13.768v2.491"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeMiterlimit="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.64 6.2 10 10.456l7.308-4.233M10 18.008v-7.559"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.009 7.641v4.717c0 .041 0 .075-.009.116a3.267 3.267 0 0 0-2.166-.808c-.784 0-1.508.275-2.083.733A3.309 3.309 0 0 0 12.5 15c0 .625.175 1.217.483 1.717.075.133.166.258.267.375l-1.525.842c-.95.533-2.5.533-3.45 0l-4.45-2.467c-1.009-.558-1.834-1.958-1.834-3.108V7.64c0-1.15.825-2.55 1.834-3.108l4.45-2.467c.95-.533 2.5-.533 3.45 0l4.45 2.467c1.008.558 1.833 1.958 1.833 3.108Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default CreateOrderIcon;
