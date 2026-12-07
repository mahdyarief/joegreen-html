import { Button, Result } from "antd";
import { href, useNavigate } from "react-router";

const ForbiddenPage = () => {
  const navigate = useNavigate();
  return (
    <div className="grid place-items-center h-svh">
      <Result
        status="403"
        title="403"
        subTitle="Sorry, you are not authorized to access this page."
        extra={
          <Button
            type="primary"
            onClick={() => navigate(href("/"), { replace: true })}
          >
            Back Home
          </Button>
        }
      />
    </div>
  );
};

export default ForbiddenPage;
