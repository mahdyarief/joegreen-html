import { useMutation } from "@tanstack/react-query";
import { App, Button, Form, Input } from "antd";
import { href, Link, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import ArrowRightIcon from "~/assets/arrow-right-icon";
import Meta from "~/components/meta";
import type { V1AuthLoginPostRequest } from "~/sdk";

interface FormValues {
  email: string;
}
const ForgotPasswordPage = () => {
  const { notification } = App.useApp();
  const navigate = useNavigate();

  const forgotPasswordMutation = useMutation({
    mutationFn: async (payload: { email: string }) => {
      const response = await apiClient.auth.v1AuthForgotPasswordPost({
        v1AuthForgotPasswordPostRequest: {
          email: payload.email,
        },
      });
      return response.data;
    },
  });
  return (
    <>
      <Meta title="Forgot Password" />
      <div className="space-y-14">
        <div className="space-y-6">
          <h1 className="text-heading-1 font-black tracking-tighter">
            Forgot your password?
          </h1>
          <p className="text-heading-6 text-[#87868B] font-medium">
            Enter the email address associated with your account and we will
            send you a link to reset your password.
          </p>
        </div>
        <Form<FormValues>
          layout="vertical"
          requiredMark={false}
          onFinish={(values) => {
            forgotPasswordMutation.mutate(
              {
                email: values.email,
              },
              {
                onSuccess: () => {
                  notification.success({
                    message: "If the email exists, a reset link has been sent",
                  });
                },
                onError: (error) => {
                  notification.error({
                    message:
                      error.response?.data.message ??
                      error.message ??
                      "Unable to send reset link",
                  });
                },
              },
            );
          }}
        >
          <Form.Item<FormValues>
            label="Email"
            name="email"
            rules={[
              { required: true, message: "Please enter your email!" },
              {
                type: "email",
                message: "Please enter a valid email!",
              },
            ]}
            style={{ marginBottom: 0 }}
          >
            <Input size="large" placeholder="Enter your email" />
          </Form.Item>
          <div className="grid gap-6">
            <Button
              htmlType="submit"
              block
              className="mt-14"
              variant="solid"
              color="default"
              loading={forgotPasswordMutation.isPending}
            >
              SEND LINK
            </Button>
            <Button
              htmlType="button"
              block
              color="default"
              onClick={() => {
                navigate(href("/auth/login"), { replace: true });
              }}
            >
              BACK TO LOGIN
            </Button>
          </div>
        </Form>
      </div>
    </>
  );
};

export default ForgotPasswordPage;
