import { Button, Tooltip } from "antd";
import React from "react";
import { useNavigate, type To } from "react-router";
import ArrowRightIcon from "~/assets/arrow-right-icon";

const PageTitle = ({
  title,
  description,
  action,
  backUrl,
  backLabel,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  backUrl?: To | -1;
  backLabel?: string;
}) => {
  const navigate = useNavigate();
  return (
    <div className="section py-3 border-b bg-white flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-10">
      <div>
        <div className="flex items-center gap-5">
          {backUrl && (
            <Tooltip title={backLabel}>
              <Button
                aria-label={backLabel ?? "Back"}
                icon={<ArrowRightIcon className="size-5 rotate-180" />}
                variant="filled"
                color="default"
                onClick={() => {
                  if (backUrl === -1) {
                    navigate(-1);
                  } else {
                    navigate(backUrl);
                  }
                }}
                style={{
                  width: 40,
                  height: 40,
                }}
              />
            </Tooltip>
          )}
          <div>
            <h2 className="text-heading-4 font-bold text-[#1B1C22]">{title}</h2>
            {description && (
              <p className="text-body-1 text-[#909090]">{description}</p>
            )}
          </div>
        </div>
      </div>
      {action}
    </div>
  );
};

export default PageTitle;
