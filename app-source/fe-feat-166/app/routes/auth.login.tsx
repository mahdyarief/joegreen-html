import { App, Button, Form, Input, Modal } from "antd";
import { useState } from "react";
import { href, Link, useLocation, useNavigate } from "react-router";
import Meta from "~/components/meta";
import ModalSelectProject from "~/components/modal-select-project";
import { useAuth } from "~/providers/auth-provider";

type LoginFields = {
  email: string;
  password: string;
};

const LoginPage = () => {
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [showModalSelectProject, setShowModalSelectProject] = useState(false);

  const auth = useAuth();
  const from = location.state?.from?.pathname || "/";

  function handleSubmit(values: LoginFields) {
    auth.signin(values, ({ message, status, context }) => {
      if (status === "success") {
        if (context?.projectContextRequired) {
          setShowModalSelectProject(true);
        } else {
          navigate(from, { replace: true });
        }
      }
      if (status === "error") {
        notification.error({
          message: "Login failed",
          description: message,
        });
      }
    });
  }

  return (
    <>
      <Meta title="Login" description="Welcome to JOE Green" />
      <div className="space-y-14">
        <div className="space-y-6">
          <h1 className="text-heading-1 font-black text-center tracking-tighter">
            Welcome to JOE Green
          </h1>
          <p className="text-heading-6 text-[#87868B] text-center font-medium">
            Producing sustainable wall panels for a better tomorrow -
            responsibly, efficiently, and without waste.
          </p>
        </div>
        <Form
          layout="vertical"
          requiredMark={false}
          size="large"
          onFinish={handleSubmit}
          disabled={auth.isSubmitting}
        >
          <Form.Item
            label="Email"
            name="email"
            rules={[
              { required: true, message: "Please enter your email!" },
              {
                type: "email",
                message: "Please enter a valid email!",
              },
            ]}
          >
            <Input size="large" placeholder="Enter your email" />
          </Form.Item>
          <Form.Item
            label="Password"
            name="password"
            rules={[{ required: true, message: "Please enter your password!" }]}
          >
            <Input.Password placeholder="Enter your password" />
          </Form.Item>
          <Link
            to={href("/auth/forgot-password")}
            className="text-lg font-bold text-primary"
          >
            Forgot Password?
          </Link>
          <Button
            htmlType="submit"
            block
            className="mt-14"
            variant="solid"
            color="default"
            loading={auth.isSubmitting}
          >
            SIGN IN
          </Button>
        </Form>
      </div>
      <ModalSelectProject
        onCancel={() => setShowModalSelectProject(false)}
        open={showModalSelectProject}
        onSuccess={() => {
          setShowModalSelectProject(false);
          navigate(from, { replace: true });
        }}
      />
    </>
  );
};

export default LoginPage;
