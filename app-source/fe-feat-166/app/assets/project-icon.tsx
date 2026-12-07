import { type SVGProps } from "react";
import { cn } from "~/lib/utils";

const ProjectIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
      className={cn("size-6", props.className)}
    >
      <path
        d="M16.193 3.361c.11.174-.078.376-.278.33a4.474 4.474 0 0 0-1.267-.175h-2.75a.417.417 0 0 1-.333-.166l-.959-1.276c-.117-.166-.006-.408.197-.408h2.295c1.3 0 2.447.676 3.095 1.695Z"
        fill="currentColor"
      />
      <path
        d="M16.785 5.45a3.483 3.483 0 0 0-1.209-.559 3.44 3.44 0 0 0-.925-.125h-3.1c-.483 0-.516-.042-.775-.383L9.61 2.833c-.542-.725-.967-1.167-2.325-1.167H5.35a3.685 3.685 0 0 0-3.683 3.683v9.3a3.685 3.685 0 0 0 3.683 3.684h9.3a3.685 3.685 0 0 0 3.684-3.684v-6.2a3.659 3.659 0 0 0-1.55-3Zm-4.792 8.166H8.001a.573.573 0 0 1-.575-.583c0-.317.25-.584.575-.584h3.992c.325 0 .583.267.583.584a.58.58 0 0 1-.583.583Z"
        fill="currentColor"
      />
    </svg>
  );
};

export default ProjectIcon;
