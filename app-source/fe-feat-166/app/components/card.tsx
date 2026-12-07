import React, { type JSX } from "react";
import { cn } from "~/lib/utils";

const Card = ({
  title,
  icon,
  children,
  className,
  separator,
}: {
  title: string | React.ReactNode;
  icon?: JSX.Element;
  children: React.ReactNode;
  className?: string;
  separator?: boolean;
}) => {
  return (
    <div
      className={cn(
        "bg-white px-6 pt-5 pb-7 rounded-2xl border border-neutral-30 print:px-4 print:py-2",
        className,
      )}
    >
      <div
        className={cn(
          "mb-6 flex items-center gap-4 print:gap-1",
          separator && "border-b pb-4 mb-4 print:mb-1 print:pb-1",
        )}
      >
        {icon && (
          <div className="shrink-0 size-9 rounded-full flex items-center justify-center bg-neutral-10 text-neutral-80 print:-ml-2">
            {icon}
          </div>
        )}
        <h3 className="text-heading-5 font-black text-neutral-90 tracking-tighter flex-1 print:text-heading-6">
          {title}
        </h3>
      </div>
      {children}
    </div>
  );
};

export default Card;
