import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Form, Input } from "antd";
import { href, useNavigate, useSearchParams } from "react-router";
import { apiClient } from "~/api/client";
import AlertIcon from "~/assets/alert-icon";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import type { V1AuthResetPasswordPostRequest } from "~/sdk";

interface FormValues {
  newPassword: string;
  confirmPassword: string;
}
const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const navigate = useNavigate();
  const { notification } = App.useApp();
  const verifyTokenQuery = useQuery({
    queryKey: ["verify-token", token],
    queryFn: async () => {
      const response = await apiClient.auth.v1AuthResetPasswordVerifyGet({
        token,
      });
      return response.data.data;
    },
    enabled: !!token,
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (payload: V1AuthResetPasswordPostRequest) => {
      const response = await apiClient.auth.v1AuthResetPasswordPost({
        v1AuthResetPasswordPostRequest: payload,
      });
      return response.data;
    },
  });

  return (
    <>
      <Meta title="Reset Password" />
      {(!token || verifyTokenQuery.isError) && (
        <div>
          <div className="bg-red-100 px-6 py-4 flex items-center gap-4 rounded-lg border ">
            <AlertIcon className="text-destructive size-6 shrink-0" />
            <p className="text-subtitle-2 font-medium text-neutral-80 tracking-tight">
              This password reset link is invalid or has expired. Please request
              a new reset link to continue.
            </p>
          </div>
          <Button
            block
            className="mt-14"
            variant="solid"
            color="default"
            onClick={() => {
              navigate(href("/auth/forgot-password"), { replace: true });
            }}
          >
            REQUEST NEW LINK
          </Button>
          <Button
            block
            className="mt-6"
            color="default"
            onClick={() => {
              navigate(href("/auth/login"), { replace: true });
            }}
          >
            BACK TO LOGIN
          </Button>
        </div>
      )}
      {token && (
        <>
          {verifyTokenQuery.isPending && (
            <div className="grid place-items-center">
              <Loading />
              <p className="text-heading-6 text-[#87868B] font-medium">
                Please wait while we verify your password reset link.
              </p>
            </div>
          )}
          {verifyTokenQuery.isSuccess && (
            <div className="space-y-14">
              <div className="space-y-6">
                <h1 className="text-heading-1 font-black tracking-tighter">
                  Reset your password
                </h1>
                <p className="text-heading-6 text-[#87868B] font-medium">
                  Enter your new password to reset your account!
                </p>
              </div>
              <Form<FormValues>
                layout="vertical"
                requiredMark={false}
                onFinish={(values) => {
                  resetPasswordMutation.mutate(
                    {
                      confirmPassword: values.confirmPassword,
                      newPassword: values.newPassword,
                      token,
                    },
                    {
                      onSuccess: () => {
                        notification.success({
                          message:
                            "Your password has been reset successfully. Please sign in using your new password.",
                        });
                        navigate(href("/auth/login"), { replace: true });
                      },
                      onError: (error) => {
                        notification.error({
                          message:
                            error.response?.data.message ??
                            error.message ??
                            "This reset link is invalid or has expired. Please request a new password reset.",
                        });
                      },
                    },
                  );
                }}
              >
                <Form.Item<FormValues>
                  label="New Password"
                  name="newPassword"
                  rules={[
                    {
                      required: true,
                      message: "Please enter your new password!",
                    },
                    {
                      min: 8,
                      message: "Password must be at least 8 characters",
                    },
                    {
                      pattern:
                        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/,
                      message:
                        "Password must include uppercase, lowercase, number, and special character",
                    },
                  ]}
                >
                  <Input.Password
                    size="large"
                    placeholder="Enter your new password"
                  />
                </Form.Item>
                <Form.Item<FormValues>
                  label="Confirm New Password"
                  name="confirmPassword"
                  dependencies={["newPassword"]}
                  rules={[
                    {
                      required: true,
                      message: "Please confirm your password!",
                    },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (!value || getFieldValue("newPassword") === value) {
                          return Promise.resolve();
                        }
                        return Promise.reject(
                          new Error("The two passwords do not match"),
                        );
                      },
                    }),
                  ]}
                >
                  <Input.Password
                    size="large"
                    placeholder="Confirm your new password"
                  />
                </Form.Item>
                <Button
                  htmlType="submit"
                  block
                  className="mt-14"
                  variant="solid"
                  color="default"
                  loading={resetPasswordMutation.isPending}
                  disabled={resetPasswordMutation.isSuccess}
                >
                  RESET PASSWORD
                </Button>
              </Form>
            </div>
          )}
        </>
      )}
    </>
  );
};

export default ResetPasswordPage;
