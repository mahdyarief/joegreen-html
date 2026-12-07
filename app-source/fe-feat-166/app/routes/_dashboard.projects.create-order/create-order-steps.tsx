import type { ReactNode } from "react";
import ArrowRightIcon from "~/assets/arrow-right-icon";
import { cn } from "~/lib/utils";

const CreateOrderSteps = ({
  currentIndex,
  items,
}: {
  currentIndex: number;
  items: {
    key: string;
    title: string;
    description: string;
    icon: ReactNode;
  }[];
}) => {
  return (
    <div className="rounded-xl px-6 py-5 bg-white border">
      <div className="flex justify-between gap-10">
        {items.map((step, index) => {
          const isLastStep = index === items.length - 1;
          const isFinish = currentIndex >= index;
          return (
            <div key={step.key} className="flex-1">
              <div className="flex items-center">
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      "shrink-0 size-10 bg-neutral-10 border-2 border-neutral-20 rounded-full flex items-center justify-center text-neutral-50",
                      isFinish && "bg-green-500 border-green-100 text-white"
                    )}
                  >
                    {step.icon}
                  </div>
                  <div>
                    <h3
                      className={cn(
                        "text-subtitle-2 text-neutral-60 font-black uppercase",
                        isFinish && "text-neutral-90"
                      )}
                    >
                      {step.title}
                    </h3>
                    <p className="text-body-2 text-neutral-50 font-medium">
                      {step.description}
                    </p>
                  </div>
                </div>
                {!isLastStep && (
                  <div className="flex-1 flex justify-center">
                    <div
                      className={cn(
                        "size-5 bg-neutral-10 rounded-full flex items-center justify-center",
                        currentIndex > index && "bg-green-50 text-green-500"
                      )}
                    >
                      <ArrowRightIcon className="size-2.5" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CreateOrderSteps;
