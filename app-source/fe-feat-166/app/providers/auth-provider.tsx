import { useMutation } from "@tanstack/react-query";
import React, { useState } from "react";
import { apiClient } from "~/api/client";
import type {
  V1AuthLoginPost200ResponseDataContext,
  V1AuthLoginPost200ResponseDataUser,
  V1AuthLoginPostRequest,
  V1AuthPermissionsMeGet200ResponseDataRoleTypeEnum,
} from "~/sdk";

type User = V1AuthLoginPost200ResponseDataUser & {
  avatar: string;
  permissions: string[];
  permissionType: V1AuthPermissionsMeGet200ResponseDataRoleTypeEnum;
};
interface SignInData {
  email: string;
  password: string;
}

type CallbackAuth = {
  status: "success" | "error";
  message: string;
  context?: V1AuthLoginPost200ResponseDataContext;
};
interface AuthContextType {
  user: User | null;
  signin: (
    signInData: SignInData,
    callback: (payload: CallbackAuth) => void,
  ) => void;
  signout: (callback: (payload: CallbackAuth) => void) => void;
  isSubmitting: boolean;
  isSignOut: boolean;
}

let AuthContext = React.createContext<AuthContextType>(null!);

export function getUser() {
  const storedUser =
    typeof window !== "undefined" ? localStorage.getItem("auth-user") : null;
  if (storedUser) {
    return JSON.parse(storedUser) as User;
  }
  return null;
}

function AuthProvider({ children }: { children: React.ReactNode }) {
  const loginMutation = useMutation({
    mutationFn: async (payload: V1AuthLoginPostRequest) => {
      const response = await apiClient.auth.v1AuthLoginPost({
        v1AuthLoginPostRequest: {
          email: payload.email,
          password: payload.password,
        },
      });
      return response.data.data;
    },
  });
  const getPermissionsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.auth.v1AuthPermissionsMeGet({
        view: "flat",
      });
      return response.data.data;
    },
  });
  const [isSignOut, setIsSignOut] = useState(false);
  let [user, setUser] = React.useState<User | null>(() => getUser());

  let signin = (
    payload: SignInData,
    callback: (payload: CallbackAuth) => void,
  ) => {
    loginMutation.mutate(payload, {
      onSuccess: async (response) => {
        if (response?.user) {
          const loginUserData = {
            ...response.user,
            avatar: "/default-avatar.png", // todo be: replace with real user avatar,
          };
          if (typeof window !== "undefined") {
            localStorage.setItem("token", response.accessToken ?? "");
            const dataPermissions = await getPermissionsMutation.mutateAsync();
            const loginUserDataWithPermissions = {
              ...loginUserData,
              permissionType: dataPermissions?.roleType ?? "INTERNAL",
              permissions: dataPermissions?.permissionsFlat ?? [],
            };
            setUser(loginUserDataWithPermissions);
            localStorage.setItem(
              "auth-user",
              JSON.stringify(loginUserDataWithPermissions),
            );
          }
          callback({
            status: "success",
            message: "Login successful",
            context: response?.context,
          });
        }
      },
      onError: (error) => {
        callback({
          status: "error",
          message: error.response?.data?.message ?? "Invalid email or password",
        });
      },
    });
  };

  let signout = (callback: (payload: CallbackAuth) => void) => {
    setUser(null);
    setIsSignOut(true);
    if (typeof window !== "undefined") {
      localStorage.removeItem("auth-user");
      localStorage.removeItem("token");
    }
    callback({ status: "success", message: "Logout successful" });
  };

  let value = {
    user,
    signin,
    signout,
    isSubmitting: loginMutation.isPending,
    isSignOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;

export const useAuth = () => React.useContext(AuthContext);
